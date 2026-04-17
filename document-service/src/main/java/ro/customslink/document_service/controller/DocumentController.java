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

    @Value("${document.upload-dir}")
    private String uploadDir;

    public DocumentController(DocumentService documentService, GeminiService geminiService) {
        this.documentService = documentService;
        this.geminiService = geminiService;
    }

    @PostMapping("/upload/{shipmentId}")
    public ResponseEntity<Document> upload(
            @PathVariable Long shipmentId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("documentType") String documentType) {
        try {
            return ResponseEntity.ok(documentService.uploadDocument(shipmentId, documentType, file));
        } catch (Exception e) {
            log.error("Eroare upload: {}", e.getMessage());
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/download/{documentId}")
    public ResponseEntity<Resource> download(@PathVariable Long documentId) {
        try {
            Document doc = documentService.getDocumentById(documentId);
            Path filePath = Paths.get(uploadDir, doc.getShipmentId().toString(), doc.getStoredFilename());
            Resource resource = new UrlResource(filePath.toUri());

            if (!resource.exists()) {
                return ResponseEntity.notFound().build();
            }

            String contentType = doc.getContentType() != null ? doc.getContentType() : "application/octet-stream";

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"" + doc.getOriginalFilename() + "\"")
                    .body(resource);
        } catch (Exception e) {
            log.error("Eroare download document {}: {}", documentId, e.getMessage());
            return ResponseEntity.notFound().build();
        }
    }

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
 

    @PostMapping("/analyze/{shipmentId}")
    public ResponseEntity<AiSuggestion> analyze(@PathVariable Long shipmentId) {
        try {
            return ResponseEntity.ok(documentService.analyzeShipment(shipmentId));
        } catch (Exception e) {
            log.error("Eroare analiză: {}", e.getMessage());
            return ResponseEntity.internalServerError()
                    .body(AiSuggestion.builder()
                            .shipmentId(shipmentId)
                            .briefing("EROARE: " + e.getMessage())
                            .build());
        }
    }

    @GetMapping("/shipment/{shipmentId}")
    public ResponseEntity<List<Document>> getDocuments(@PathVariable Long shipmentId) {
        return ResponseEntity.ok(documentService.getDocumentsByShipmentId(shipmentId));
    }

    @GetMapping("/analysis/{shipmentId}")
    public ResponseEntity<AiSuggestion> getAnalysis(@PathVariable Long shipmentId) {
        return documentService.getLatestAnalysis(shipmentId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/ai/status")
    public ResponseEntity<Map<String, Object>> aiStatus() {
        boolean ok = geminiService.isAvailable();
        return ResponseEntity.ok(Map.of(
                "available", ok,
                "provider", "Google Gemini",
                "message", ok ? "Gemini API conectat" : "Gemini API indisponibil"
        ));
    }
}
