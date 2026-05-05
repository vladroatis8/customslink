package ro.customslink.document_service.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import ro.customslink.document_service.model.AiSuggestion;
import ro.customslink.document_service.model.Document;
import ro.customslink.document_service.repository.AiSuggestionRepository;
import ro.customslink.document_service.repository.DocumentRepository;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.*;

/**
 * Serviciu principal — upload documente si analiza AI cu Gemini.
 *
 * Flux:
 *   1. Upload   -> salveaza fisierul pe disc + metadata in DB
 *   2. Analiza  -> trimite fiecare fisier la Gemini, combina rezultatele
 *   3. Briefing -> Gemini genereaza un text-rezumat din datele extrase
 *   4. Salvare  -> rezultatul ramane in DB (poate fi recitit fara reapel)
 */
@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final DocumentRepository documentRepository;
    private final AiSuggestionRepository aiSuggestionRepository;
    private final GeminiService geminiService;
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${document.upload-dir}")
    private String uploadDir;

    public DocumentService(DocumentRepository documentRepository,
                           AiSuggestionRepository aiSuggestionRepository,
                           GeminiService geminiService) {
        this.documentRepository = documentRepository;
        this.aiSuggestionRepository = aiSuggestionRepository;
        this.geminiService = geminiService;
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

        return documentRepository.save(doc);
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
        Map<String, String> perDocResults = new LinkedHashMap<>();

        // Pas 1 — fiecare document e analizat separat de Gemini
        for (Document doc : documents) {
            Path filePath = Paths.get(uploadDir).resolve(doc.getStoragePath());

            if (!Files.exists(filePath)) {
                log.warn("Fisier inexistent pe disc: {}", filePath);
                continue;
            }

            String result = geminiService.analyzeFile(filePath, doc.getDocumentType());
            perDocResults.put(
                    doc.getOriginalFilename() + " (" + doc.getDocumentType() + ")",
                    result
            );
            log.info("Analizat: {}", doc.getOriginalFilename());
        }

        if (perDocResults.isEmpty()) {
            throw new RuntimeException("Nu am putut analiza niciun document din dosarul " + shipmentId);
        }

        // Pas 2 — combinam datele extrase intr-un singur JSON plat
        ObjectNode mergedData = mergeExtractedData(perDocResults);
        String dateExtraseJson;
        try {
            dateExtraseJson = mapper.writeValueAsString(mergedData);
        } catch (Exception e) {
            dateExtraseJson = "{}";
        }

        // Pas 3 — Gemini genereaza briefing-ul text din datele combinate
        String briefing = geminiService.generateBriefing(dateExtraseJson, perDocResults.size());

        // Curatam markdown-ul pe care Gemini il pune uneori (**bold**, *italic*)
        // Frontend-ul afiseaza text simplu, asa ca asteriscurile ar aparea literal
        briefing = stripMarkdown(briefing);

        long duration = System.currentTimeMillis() - startTime;

        // Pas 4 — salvam rezultatul (sau il actualizam daca exista deja)
        String rawJson;
        try { rawJson = mapper.writeValueAsString(perDocResults); }
        catch (Exception e) { rawJson = "{}"; }

        AiSuggestion suggestion = AiSuggestion.builder()
                .shipmentId(shipmentId)
                .briefing(briefing)
                .dateExtrase(dateExtraseJson)
                .rawAiResponse(rawJson)
                .documentsAnalyzed(perDocResults.size())
                .analysisDurationMs(duration)
                .build();

        aiSuggestionRepository.findByShipmentId(shipmentId)
                .ifPresent(existing -> suggestion.setId(existing.getId()));

        AiSuggestion saved = aiSuggestionRepository.save(suggestion);
        log.info("Dosar {} analizat: {} documente in {} sec",
                shipmentId, perDocResults.size(), duration / 1000);

        return saved;
    }

    /**
     * Combina rezultatele JSON per document intr-un singur obiect plat.
     * Strategia: "primul castiga" — daca doua documente au aceeasi cheie,
     * pastram valoarea din primul document analizat.
     */
    private ObjectNode mergeExtractedData(Map<String, String> perDocResults) {
        ObjectNode merged = mapper.createObjectNode();

        for (Map.Entry<String, String> entry : perDocResults.entrySet()) {
            String jsonStr = entry.getValue();
            if (jsonStr == null || jsonStr.isBlank()) continue;

            try {
                JsonNode docData = mapper.readTree(jsonStr);
                if (!docData.isObject()) continue;

                ObjectNode flat = mapper.createObjectNode();
                flatten("", docData, flat);

                for (var field : flat.properties()) {
                    if (!merged.has(field.getKey())) {
                        merged.set(field.getKey(), field.getValue());
                    }
                }
            } catch (Exception e) {
                log.warn("Nu am putut parsa JSON-ul de la {}: {}", entry.getKey(), e.getMessage());
            }
        }
        return merged;
    }

    /**
     * Aplatizeaza obiectele JSON imbricate in chei separate prin "_".
     * Exemplu: {"expeditor": {"nume": "X"}} devine {"expeditor_nume": "X"}.
     * Asa evitam afisarea de "[object Object]" in UI cand un camp e obiect.
     */
    private void flatten(String prefix, JsonNode node, ObjectNode target) {
        if (node.isObject()) {
            for (var field : ((ObjectNode) node).properties()) {
                String newKey = prefix.isEmpty() ? field.getKey() : prefix + "_" + field.getKey();
                flatten(newKey, field.getValue(), target);
            }
        } else if (node.isArray()) {
            // Array de valori simple sau obiecte: le concatenam ca text
            List<String> items = new ArrayList<>();
            for (JsonNode item : node) {
                if (item.isValueNode()) {
                    items.add(item.asText());
                } else if (item.isObject() && item.has("nume")) {
                    items.add(item.get("nume").asText());
                } else if (item.isObject() && item.has("descriere")) {
                    items.add(item.get("descriere").asText());
                }
            }
            if (!items.isEmpty() && !prefix.isEmpty()) {
                target.put(prefix, String.join("; ", items));
            }
        } else if (node.isValueNode() && !node.isNull()) {
            String value = node.asText();
            if (value == null || value.isBlank()
                    || value.equalsIgnoreCase("N/A")
                    || value.equalsIgnoreCase("null")) return;
            if (!prefix.isEmpty()) target.put(prefix, value);
        }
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

    // ==================== QUERY-URI ====================

    public List<Document> getDocumentsByShipmentId(Long shipmentId) {
        return documentRepository.findByShipmentId(shipmentId);
    }

    public Optional<AiSuggestion> getLatestAnalysis(Long shipmentId) {
        return aiSuggestionRepository.findByShipmentId(shipmentId);
    }
}