package ro.customslink.document_service.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import ro.customslink.document_service.model.AiSuggestion;
import ro.customslink.document_service.model.Document;
import ro.customslink.document_service.service.DocumentService;
import ro.customslink.document_service.service.GeminiService;
import ro.customslink.document_service.event.AnalysisPublisher;
import org.springframework.http.HttpEntity;
import org.springframework.web.client.RestTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/documents")
public class DocumentController {

    private static final Logger log = LoggerFactory.getLogger(DocumentController.class);

    private final DocumentService documentService;
    private final GeminiService geminiService;

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${classification.service.url}")
    private String classificationServiceUrl;

    @Value("${document.upload-dir}")
    private String uploadDir;

    private final AnalysisPublisher analysisPublisher;

    public DocumentController(DocumentService documentService,
                              GeminiService geminiService,
                              AnalysisPublisher analysisPublisher) {
        this.documentService = documentService;
        this.geminiService = geminiService;
        this.analysisPublisher = analysisPublisher;
    }

    // ====================================================================
    // UPLOAD — document NORMAL (factură, CMR, packing list etc.)
    // POST /documents/upload
    // form-data: file, shipmentId, documentType, shipmentType (IMPORT/EXPORT)
    // Salvează în: {uploadDir}/incarcate/{import|export}/{shipmentId}/
    // ====================================================================
    @PostMapping("/upload")
    public ResponseEntity<Document> uploadDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam("shipmentId") Long shipmentId,
            @RequestParam("documentType") String documentType,
            @RequestParam("shipmentType") String shipmentType) {
        try {
            Document doc = documentService.uploadDocument(
                    shipmentId, documentType, shipmentType, false, file);
            return ResponseEntity.ok(doc);
        } catch (Exception e) {
            log.error("Eroare upload document: {}", e.getMessage(), e);
            return ResponseEntity.internalServerError().build();
        }
    }

    // ====================================================================
    // UPLOAD — DECLARAȚIE VAMALĂ (documentul final).
    // POST /documents/upload-final
    // form-data: file, shipmentId, shipmentType
    // documentType e setat automat: DVI (import) sau DVE (export).
    // Salvează în: {uploadDir}/finale/{import|export}/{shipmentId}/
    // ====================================================================
    @PostMapping("/upload-final")
    public ResponseEntity<Document> uploadFinalDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam("shipmentId") Long shipmentId,
            @RequestParam("shipmentType") String shipmentType) {
        try {
            String documentType = "IMPORT".equalsIgnoreCase(shipmentType) ? "DVI" : "DVE";

            Document doc = documentService.uploadDocument(
                    shipmentId, documentType, shipmentType, true, file);

            return ResponseEntity.ok(doc);
        } catch (Exception e) {
            log.error("Eroare upload declarație vamală: {}", e.getMessage(), e);
            return ResponseEntity.internalServerError().build();
        }
    }

    // ====================================================================
    // DOWNLOAD — citește din storage_path (nou) sau cale veche (fallback)
    // GET /documents/download/{documentId}
    // ====================================================================
    @GetMapping("/download/{documentId}")
    public ResponseEntity<Resource> download(@PathVariable Long documentId) {
        try {
            Document doc = documentService.getDocumentById(documentId);
            if (doc == null) {
                return ResponseEntity.notFound().build();
            }

            // Documentele NOI au storage_path setat (ex: "incarcate/import/4/uuid_factura.pdf")
            // Documentele VECHI au storage_path = NULL → fallback la calea veche
            Path filePath;
            if (doc.getStoragePath() != null && !doc.getStoragePath().isBlank()) {
                filePath = Paths.get(uploadDir).resolve(doc.getStoragePath());
            } else {
                filePath = Paths.get(uploadDir, doc.getShipmentId().toString(), doc.getStoredFilename());
            }

            if (!Files.exists(filePath)) {
                log.warn("Fișierul nu există pe disk: {}", filePath);
                return ResponseEntity.notFound().build();
            }

            Resource resource = new UrlResource(filePath.toUri());
            String contentType = doc.getContentType() != null
                    ? doc.getContentType() : "application/octet-stream";

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"" + doc.getOriginalFilename() + "\"")
                    .body(resource);

        } catch (Exception e) {
            log.error("Eroare download document {}: {}", documentId, e.getMessage(), e);
            return ResponseEntity.internalServerError().build();
        }
    }

    // ====================================================================
    // ȘTERGE toate documentele unui dosar
    // DELETE /documents/shipment/{shipmentId}
    // ====================================================================
    @DeleteMapping("/shipment/{shipmentId}")
    public ResponseEntity<?> deleteAllByShipmentId(@PathVariable Long shipmentId) {
        try {
            int deleted = documentService.deleteAllByShipmentId(shipmentId);
            return ResponseEntity.ok(Map.of(
                    "deleted", deleted,
                    "shipmentId", shipmentId
            ));
        } catch (Exception e) {
            log.error("Eroare la ștergerea documentelor pentru dosarul {}: {}",
                    shipmentId, e.getMessage());
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", e.getMessage()));
        }
    }

    // ====================================================================
    // ANALIZĂ AI cu Gemini
    // POST /documents/analyze/{shipmentId}
    // ====================================================================
    @PostMapping("/analyze/{shipmentId}")
    public ResponseEntity<?> analyze(@PathVariable Long shipmentId) {
        analysisPublisher.publish(shipmentId);                 // doar pune jobul pe coada
        return ResponseEntity.accepted()                        // 202 — raspuns instant
                .body(Map.of("status", "IN_ANALIZA", "shipmentId", shipmentId));
    }

    // ====================================================================
    // LISTĂ documente pentru un dosar
    // GET /documents/shipment/{shipmentId}
    // ====================================================================
    @GetMapping("/shipment/{shipmentId}")
    public ResponseEntity<List<Document>> getDocuments(@PathVariable Long shipmentId) {
        return ResponseEntity.ok(documentService.getDocumentsByShipmentId(shipmentId));
    }

    // ====================================================================
    // ULTIMA ANALIZĂ AI pentru un dosar
    // GET /documents/analysis/{shipmentId}
    // ====================================================================
    @GetMapping("/analysis/{shipmentId}")
    public ResponseEntity<AiSuggestion> getAnalysis(@PathVariable Long shipmentId) {
        return documentService.getLatestAnalysis(shipmentId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // ====================================================================
    // STATUS Gemini API
    // GET /documents/ai/status
    // ====================================================================
    @GetMapping("/ai/status")
    public ResponseEntity<Map<String, Object>> aiStatus() {
        boolean ok = geminiService.isAvailable();
        return ResponseEntity.ok(Map.of(
                "available", ok,
                "provider", "Google Gemini",
                "message", ok ? "Gemini API conectat" : "Gemini API indisponibil"
        ));
    }
    // ====================================================================
    // CLASIFICARE TARIC — proxy catre classification-service (Python)
    // POST /documents/classify-taric
    // body: {"description": "laptop portabil sub 10kg"}
    // raspuns: [{"code":"...","description":"...","score":0.42}, ...]
    // ====================================================================
    @PostMapping("/classify-taric")
    public ResponseEntity<?> classifyTaric(@RequestBody Map<String, String> body) {
        String description = body.get("description");
        if (description == null || description.isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Campul 'description' e obligatoriu."));
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, String>> request = new HttpEntity<>(
                    Map.of("description", description), headers);

            ResponseEntity<List> response = restTemplate.postForEntity(
                    classificationServiceUrl + "/classify",
                    request,
                    List.class);

            return ResponseEntity.ok(response.getBody());
        } catch (Exception e) {
            log.error("Eroare la apelul classification-service: {}", e.getMessage());
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Serviciul de clasificare nu raspunde: " + e.getMessage()));
        }
    }

    // ====================================================================
    // CALCULATOR TAXE VAMALE — proxy catre classification-service
    // POST /documents/calculate-tariff
    // ====================================================================
    @PostMapping("/calculate-tariff")
    public ResponseEntity<?> calculateTariff(@RequestBody Map<String, Object> body) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);

            ResponseEntity<Map> response = restTemplate.postForEntity(
                    classificationServiceUrl + "/calculate-tariff",
                    request,
                    Map.class);

            return ResponseEntity.ok(response.getBody());
        } catch (Exception e) {
            log.error("Eroare la apelul /calculate-tariff: {}", e.getMessage());
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Calculatorul nu raspunde: " + e.getMessage()));
        }
    }
}