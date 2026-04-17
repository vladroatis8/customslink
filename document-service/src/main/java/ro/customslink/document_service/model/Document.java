package ro.customslink.document_service.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "documents")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long shipmentId;
    private String originalFilename;
    private String storedFilename;
    private String documentType;
    private String contentType;
    private Long fileSize;

    @Column(columnDefinition = "TEXT")
    private String extractedText;

    private String extractionMethod;
    private String detectedLanguage;
    private LocalDateTime uploadedAt;

    @PrePersist
    public void prePersist() {
        uploadedAt = LocalDateTime.now();
    }
}
