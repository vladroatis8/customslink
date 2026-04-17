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
 * Serviciu principal — upload documente și analiză AI cu Gemini.
 *
 * Flux:
 * 1. Upload → salvează fișierul pe disc + metadata în DB
 * 2. Analiză → trimite fiecare fișier la Gemini → colectează rezultatele JSON
 * 3. Flatten → sparge obiecte imbricate în chei simple (evită [object Object] în UI)
 * 4. Merge → combină toate JSON-urile într-unul singur ("primul câștigă")
 * 5. Briefing → Gemini generează un sumar (cu fallback programatic dacă Gemini eșuează)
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

    public Document uploadDocument(Long shipmentId, String documentType, MultipartFile file)
            throws IOException {

        Path uploadPath = Paths.get(uploadDir, shipmentId.toString());
        Files.createDirectories(uploadPath);

        String storedFilename = UUID.randomUUID() + "_" + file.getOriginalFilename();
        Path filePath = uploadPath.resolve(storedFilename);
        Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

        Document doc = Document.builder()
                .shipmentId(shipmentId)
                .originalFilename(file.getOriginalFilename())
                .storedFilename(storedFilename)
                .documentType(documentType.toUpperCase())
                .contentType(file.getContentType())
                .fileSize(file.getSize())
                .build();

        Document saved = documentRepository.save(doc);
        log.info("Upload: {} ({}) — {} KB", file.getOriginalFilename(),
                documentType, file.getSize() / 1024);
        return saved;
    }

    public Document getDocumentById(Long id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Document negăsit cu ID: " + id));
    }

    // ==================== ANALIZĂ ====================

    public AiSuggestion analyzeShipment(Long shipmentId) {
        List<Document> documents = documentRepository.findByShipmentId(shipmentId);
        if (documents.isEmpty()) {
            throw new RuntimeException("Nu există documente pentru dosarul " + shipmentId);
        }

        long startTime = System.currentTimeMillis();

        // Pasul 1: Analizăm fiecare document separat
        Map<String, String> perDocResults = new LinkedHashMap<>();

        for (Document doc : documents) {
            try {
                Path filePath = Paths.get(uploadDir, doc.getShipmentId().toString(),
                        doc.getStoredFilename());

                String result;
                if (Files.exists(filePath)) {
                    result = geminiService.analyzeFile(filePath, doc.getDocumentType());
                } else {
                    log.warn("Fișier inexistent: {}", filePath);
                    continue;
                }

                perDocResults.put(doc.getOriginalFilename() + " (" + doc.getDocumentType() + ")",
                        result);
                log.info("Analizat: {}", doc.getOriginalFilename());

            } catch (Exception e) {
                log.warn("Eroare la {}: {}", doc.getOriginalFilename(), e.getMessage());
                perDocResults.put(doc.getOriginalFilename(), "EROARE: " + e.getMessage());
            }
        }

        if (perDocResults.isEmpty()) {
            throw new RuntimeException("Nu am putut analiza niciun document din dosarul " + shipmentId);
        }

        // Pasul 2: Flatten + Merge
        ObjectNode mergedData = mergeExtractedData(perDocResults);
        String dateExtraseJson;
        try {
            dateExtraseJson = mapper.writeValueAsString(mergedData);
        } catch (Exception e) {
            log.warn("Nu am putut serializa datele merge-uite: {}", e.getMessage());
            dateExtraseJson = "{}";
        }

        // Pasul 3: Briefing cu fallback programatic
        String briefing = geminiService.generateBriefing(dateExtraseJson, perDocResults.size());
        if (briefing == null || briefing.isBlank()) {
            log.warn("Gemini briefing a eșuat — generez briefing programatic");
            briefing = buildProgrammaticBriefing(mergedData, perDocResults);
        }

        long duration = System.currentTimeMillis() - startTime;

        // Pasul 4: Salvăm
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
        log.info("Dosar {} analizat — {} documente în {} sec, {} câmpuri unice extrase",
                shipmentId, perDocResults.size(), duration / 1000, mergedData.size());

        return saved;
    }

    /**
     * Combină JSON-urile per document cu flatten și strategia "primul câștigă".
     */
    private ObjectNode mergeExtractedData(Map<String, String> perDocResults) {
        ObjectNode merged = mapper.createObjectNode();

        for (Map.Entry<String, String> entry : perDocResults.entrySet()) {
            String docLabel = entry.getKey();
            String jsonStr = entry.getValue();

            if (jsonStr == null || jsonStr.startsWith("EROARE:")) {
                log.warn("Sar peste {} — eroare sau gol", docLabel);
                continue;
            }

            try {
                JsonNode docData = mapper.readTree(jsonStr);
                if (!docData.isObject()) {
                    log.warn("Răspuns non-obiect de la {}, îl sărim", docLabel);
                    continue;
                }

                ObjectNode flat = mapper.createObjectNode();
                flatten("", docData, flat);

                for (var field : flat.properties()) {
                    String key = field.getKey();
                    JsonNode value = field.getValue();
                    if (!merged.has(key)) {
                        merged.set(key, value);
                    }
                }

            } catch (Exception e) {
                log.warn("Nu am putut parsa JSON-ul de la {}: {}", docLabel, e.getMessage());
            }
        }

        return merged;
    }

    /**
     * Flatten recursiv:
     * - Obiect imbricat → chei compuse cu "_"
     *   ex: {"expeditor": {"nume": "X"}} → {"expeditor_nume": "X"}
     * - Array de primitives → string concatenat cu "; "
     * - Array de obiecte → caută câmpuri "nume"/"descriere", fallback JSON stringify
     */
    private void flatten(String prefix, JsonNode node, ObjectNode target) {
        if (node.isObject()) {
            for (var field : ((ObjectNode) node).properties()) {
                String newKey = prefix.isEmpty() ? field.getKey() : prefix + "_" + field.getKey();
                flatten(newKey, field.getValue(), target);
            }
        } else if (node.isArray()) {
            List<String> items = new ArrayList<>();
            for (JsonNode item : node) {
                if (item.isTextual()) {
                    items.add(item.asText());
                } else if (item.isNumber()) {
                    items.add(item.asText());
                } else if (item.isObject()) {
                    items.add(extractArrayItemSummary(item));
                }
            }
            if (!items.isEmpty() && !prefix.isEmpty()) {
                target.put(prefix, String.join("; ", items));
            }
        } else if (node.isValueNode()) {
            if (node.isNull()) return;
            String textValue = node.asText();
            if (textValue == null || textValue.isBlank()
                    || textValue.equalsIgnoreCase("N/A")
                    || textValue.equalsIgnoreCase("null")) return;
            if (!prefix.isEmpty()) {
                target.put(prefix, textValue);
            }
        }
    }

    /**
     * Extrage un rezumat dintr-un obiect din array — preferabil "nume" sau "descriere".
     */
    private String extractArrayItemSummary(JsonNode obj) {
        String[] preferredKeys = {"nume", "descriere", "name", "description",
                                  "denumire", "marfa", "produs"};
        for (String key : preferredKeys) {
            if (obj.has(key) && obj.get(key).isTextual()) {
                String value = obj.get(key).asText();
                for (String qtyKey : new String[]{"cantitate", "greutate", "quantity", "weight"}) {
                    if (obj.has(qtyKey)) {
                        return value + " (" + obj.get(qtyKey).asText() + ")";
                    }
                }
                return value;
            }
        }
        try {
            return mapper.writeValueAsString(obj);
        } catch (Exception e) {
            return obj.toString();
        }
    }

    /**
     * Briefing de fallback — generat programatic când Gemini eșuează (503, rate limit, etc).
     */
    private String buildProgrammaticBriefing(ObjectNode data, Map<String, String> perDocResults) {
        StringBuilder sb = new StringBuilder();
        sb.append("BRIEFING DOSAR (generat automat — serviciul AI temporar indisponibil)\n\n");

        sb.append("PĂRȚI IMPLICATE:\n");
        appendIfExists(sb, data, "Expeditor: ", "expeditor_nume", "expeditor");
        appendIfExists(sb, data, "  CUI expeditor: ", "expeditor_cui", "cui_expeditor");
        appendIfExists(sb, data, "  Țara expeditor: ", "expeditor_tara", "tara_origine");
        appendIfExists(sb, data, "Destinatar: ", "destinatar_nume", "destinatar");
        appendIfExists(sb, data, "  CUI/VAT destinatar: ", "destinatar_cui", "cui_destinatar");
        appendIfExists(sb, data, "  Țara destinatar: ", "destinatar_tara", "tara_destinatie");

        sb.append("\nMARFĂ:\n");
        appendIfExists(sb, data, "Descriere: ", "marfa_descriere", "marfa", "descriere_marfa");
        appendIfExists(sb, data, "Cod TARIC: ", "cod_taric", "taric");
        appendIfExists(sb, data, "Greutate brută: ", "greutate_bruta_kg");
        appendIfExists(sb, data, "Greutate netă: ", "greutate_neta_kg");
        appendIfExists(sb, data, "Număr colete: ", "nr_colete");

        sb.append("\nVALOARE ȘI CONDIȚII:\n");
        String valoare = getFirstExisting(data, "valoare_totala", "valoare_totala_euro");
        String moneda = getFirstExisting(data, "moneda");
        if (valoare != null) {
            sb.append("Valoare totală: ").append(valoare);
            if (moneda != null) sb.append(" ").append(moneda);
            sb.append("\n");
        }
        appendIfExists(sb, data, "Incoterms: ", "incoterms");

        sb.append("\nTRANSPORT:\n");
        appendIfExists(sb, data, "Mod: ", "tip_transport", "mod_transport");
        appendIfExists(sb, data, "Nr. CMR: ", "nr_cmr");
        appendIfExists(sb, data, "Vehicul: ", "vehicul", "nr_vehicul");

        sb.append("\nDOCUMENTE ANALIZATE (").append(perDocResults.size()).append("):\n");
        for (String docLabel : perDocResults.keySet()) {
            String val = perDocResults.get(docLabel);
            String mark = (val != null && !val.startsWith("EROARE:")) ? "✓" : "✗";
            sb.append("  ").append(mark).append(" ").append(docLabel).append("\n");
        }

        sb.append("\n⚠ Verificare manuală recomandată — briefing-ul AI nu a putut fi generat.");
        return sb.toString();
    }

    private void appendIfExists(StringBuilder sb, ObjectNode data, String label, String... keys) {
        String value = getFirstExisting(data, keys);
        if (value != null) sb.append(label).append(value).append("\n");
    }

    private String getFirstExisting(ObjectNode data, String... keys) {
        for (String key : keys) {
            if (data.has(key)) {
                JsonNode node = data.get(key);
                if (node != null && !node.isNull() && !node.asText().isBlank()) {
                    return node.asText();
                }
            }
        }
        return null;
    }

    public int deleteAllByShipmentId(Long shipmentId) {
    List<Document> documents = documentRepository.findByShipmentId(shipmentId);
    int count = documents.size();
 
    for (Document doc : documents) {
        try {
            Path filePath = Paths.get(uploadDir, shipmentId.toString(), doc.getStoredFilename());
            Files.deleteIfExists(filePath);
        } catch (Exception e) {
            log.warn("Nu am putut șterge fișierul {}: {}", doc.getStoredFilename(), e.getMessage());
        }
    }
 
    try {
        Path shipmentDir = Paths.get(uploadDir, shipmentId.toString());
        if (Files.exists(shipmentDir)) {
            Files.deleteIfExists(shipmentDir);
        }
    } catch (Exception e) {
        log.warn("Nu am putut șterge folderul {}: {}", shipmentId, e.getMessage());
    }
 
    aiSuggestionRepository.findByShipmentId(shipmentId)
            .ifPresent(aiSuggestionRepository::delete);
 
    documentRepository.deleteAll(documents);
 
    log.info("Șterse {} documente + AI suggestion pentru dosarul {}", count, shipmentId);
    return count;
}

    // ==================== QUERIES ====================

    public List<Document> getDocumentsByShipmentId(Long shipmentId) {
        return documentRepository.findByShipmentId(shipmentId);
    }

    public Optional<AiSuggestion> getLatestAnalysis(Long shipmentId) {
        return aiSuggestionRepository.findByShipmentId(shipmentId);
    }
}