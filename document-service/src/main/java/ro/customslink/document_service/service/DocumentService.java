package ro.customslink.document_service.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import ro.customslink.document_service.model.AiSuggestion;
import ro.customslink.document_service.model.Document;
import ro.customslink.document_service.repository.AiSuggestionRepository;
import ro.customslink.document_service.repository.DocumentRepository;
import ro.customslink.document_service.event.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.*;


@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final DocumentRepository documentRepository;
    private final AiSuggestionRepository aiSuggestionRepository;
    private final GeminiService geminiService;
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${document.upload-dir}")
    private String uploadDir;

    private final NotificationPublisher notificationPublisher;   // <-- adauga campul

    public DocumentService(DocumentRepository documentRepository,
                           AiSuggestionRepository aiSuggestionRepository,
                           GeminiService geminiService,
                           NotificationPublisher notificationPublisher) {   // <-- adauga parametrul
        this.documentRepository = documentRepository;
        this.aiSuggestionRepository = aiSuggestionRepository;
        this.geminiService = geminiService;
        this.notificationPublisher = notificationPublisher;                 // <-- adauga
    }

    // ==================== UPLOAD ====================

    public Document uploadDocument(Long shipmentId,
                                   String documentType,
                                   String shipmentType,
                                   boolean isFinal,
                                   MultipartFile file) throws IOException {

        if (shipmentType == null ||
                (!shipmentType.equalsIgnoreCase("IMPORT") && !shipmentType.equalsIgnoreCase("EXPORT"))) {
            throw new IllegalArgumentException(
                    "shipmentType trebuie sa fie IMPORT sau EXPORT, primit: " + shipmentType);
        }

        // Calea: incarcate/{import|export}/{shipmentId}/  sau  finale/{import|export}/{shipmentId}/
        String categorie = isFinal ? "finale" : "incarcate";
        String tipOp = shipmentType.toLowerCase();

        Path uploadPath = Paths.get(uploadDir, categorie, tipOp, shipmentId.toString());
        Files.createDirectories(uploadPath);

        // Nume unic pentru a evita coliziuni
        String storedFilename = UUID.randomUUID() + "_" + file.getOriginalFilename();
        Path filePath = uploadPath.resolve(storedFilename);
        Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

        log.info("Document salvat in: {}", filePath.toAbsolutePath());

        // Path-ul relativ se salveaza in DB pentru a regasi fisierul la download/analiza
        String relativePath = categorie + "/" + tipOp + "/" + shipmentId + "/" + storedFilename;

        Document doc = Document.builder()
                .shipmentId(shipmentId)
                .originalFilename(file.getOriginalFilename())
                .storedFilename(storedFilename)
                .storagePath(relativePath)
                .documentType(documentType.toUpperCase())
                .contentType(file.getContentType())
                .fileSize(file.getSize())
                .isFinal(isFinal)
                .build();

                Document saved = documentRepository.save(doc);

        if (isFinal) {
            notificationPublisher.publishFinalized(
                DocumentFinalizedEvent.builder()
                    .shipmentId(shipmentId)
                    .shipmentType(shipmentType)
                    .documentType(documentType)
                    .originalFilename(file.getOriginalFilename())
                    .build()
            );
        }

        return saved;
    }

    public Document getDocumentById(Long id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Document negasit cu ID: " + id));
    }

    // ==================== ANALIZA AI ====================

    public AiSuggestion analyzeShipment(Long shipmentId) {
        List<Document> documents = documentRepository.findByShipmentId(shipmentId);
        if (documents.isEmpty()) {
            throw new RuntimeException("Nu exista documente pentru dosarul " + shipmentId);
        }

        long startTime = System.currentTimeMillis();

        // Adunam caile fisierelor existente pe disc + tipurile lor.
        // Toate merg la Gemini intr-UN SINGUR apel (vezi GeminiService.analyzeShipmentBundle).
        List<Path> files = new ArrayList<>();
        List<String> types = new ArrayList<>();
        for (Document doc : documents) {
            Path filePath = Paths.get(uploadDir).resolve(doc.getStoragePath());
            if (!Files.exists(filePath)) {
                log.warn("Fisier inexistent pe disc: {}", filePath);
                continue;
            }
            files.add(filePath);
            types.add(doc.getDocumentType());
        }
        if (files.isEmpty()) {
            throw new RuntimeException("Nu am putut analiza niciun document din dosarul " + shipmentId);
        }

       // 1. Un singur apel Gemini cu toate fisierele
        String rawJson = geminiService.analyzeShipmentBundle(files, types);

        // 2. Despartim raspunsul in extractedFields + briefingText
        String dateExtraseJson = "{}";
        String briefing = "";
        try {
            com.fasterxml.jackson.databind.JsonNode root = mapper.readTree(rawJson);
            if (root.has("extractedFields")) {
                dateExtraseJson = mapper.writeValueAsString(root.get("extractedFields"));
            }
            if (root.has("briefingText")) {
                briefing = stripMarkdown(root.get("briefingText").asText());
            }
        } catch (Exception e) {
            log.warn("Nu am putut parsa JSON-ul Gemini: {}", e.getMessage());
        }
        long duration = System.currentTimeMillis() - startTime;

        // Salvam rezultatul (sau il actualizam daca exista deja)
        AiSuggestion suggestion = AiSuggestion.builder()
                .shipmentId(shipmentId)
                .briefing(briefing)
                .dateExtrase(dateExtraseJson)
                .rawAiResponse(rawJson)
                .documentsAnalyzed(files.size())
                .analysisDurationMs(duration)
                .build();

        aiSuggestionRepository.findByShipmentId(shipmentId)
                .ifPresent(existing -> suggestion.setId(existing.getId()));

        AiSuggestion saved = aiSuggestionRepository.save(suggestion);
        log.info("Dosar {} analizat (1 apel): {} documente in {} sec",
                shipmentId, files.size(), duration / 1000);

        return saved;
    }

    /**
     * Elimina marcajele markdown din textul Gemini.
     * Gemini returneaza uneori **bold** sau *italic* care apar literal in UI.
     */
    private String stripMarkdown(String text) {
        if (text == null) return "";
        return text
                .replaceAll("\\*\\*(.+?)\\*\\*", "$1")  // **bold** -> bold
                .replaceAll("\\*(.+?)\\*", "$1")          // *italic* -> italic
                .replaceAll("__(.+?)__", "$1")            // __bold__ -> bold
                .replaceAll("`([^`]+)`", "$1");           // `code`   -> code
    }

    // ==================== STERGERE ====================

    public int deleteAllByShipmentId(Long shipmentId) {
        List<Document> documents = documentRepository.findByShipmentId(shipmentId);
        int count = documents.size();

        Set<Path> parentDirs = new HashSet<>();

        for (Document doc : documents) {
            try {
                Path filePath = Paths.get(uploadDir).resolve(doc.getStoragePath());
                Files.deleteIfExists(filePath);
                parentDirs.add(filePath.getParent());
            } catch (Exception e) {
                log.warn("Nu am putut sterge fisierul {}: {}", doc.getStoredFilename(), e.getMessage());
            }
        }

        // Stergem folderele goale (un dosar poate avea documente in incarcate/ si finale/)
        for (Path dir : parentDirs) {
            try {
                if (dir != null && Files.exists(dir) && Files.list(dir).findAny().isEmpty()) {
                    Files.deleteIfExists(dir);
                }
            } catch (Exception e) {
                log.warn("Nu am putut sterge folderul {}: {}", dir, e.getMessage());
            }
        }

        aiSuggestionRepository.findByShipmentId(shipmentId)
                .ifPresent(aiSuggestionRepository::delete);

        documentRepository.deleteAll(documents);

        log.info("Sterse {} documente pentru dosarul {}", count, shipmentId);
        return count;
    }

    public Optional<AiSuggestion> updateExtractedData(Long shipmentId, Map<String, Object> fields) {
    return aiSuggestionRepository.findByShipmentId(shipmentId).map(ai -> {
        try {
            ai.setDateExtrase(mapper.writeValueAsString(fields));
        } catch (Exception e) {
            throw new RuntimeException("JSON invalid: " + e.getMessage(), e);
        }
        return aiSuggestionRepository.save(ai);
    });
    }
    
    public List<Document> getDocumentsByShipmentId(Long shipmentId) {
        return documentRepository.findByShipmentId(shipmentId);
    }

    public Optional<AiSuggestion> getLatestAnalysis(Long shipmentId) {
        return aiSuggestionRepository.findByShipmentId(shipmentId);
    }
}