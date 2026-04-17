package ro.customslink.document_service.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ai_suggestions")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiSuggestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long shipmentId;

    // Briefing-ul narativ in romana — rezumatul pentru comisionar
    @Column(columnDefinition = "TEXT")
    private String briefing;

    // Datele extrase — JSON flexibil, doar campurile gasite
    @Column(columnDefinition = "TEXT")
    private String dateExtrase;

    // Raspunsul brut de la Ollama (pentru debug)
    @Column(columnDefinition = "TEXT")
    private String rawAiResponse;

    // Cate documente au fost analizate
    private Integer documentsAnalyzed;

    // Cat a durat analiza (milisecunde)
    private Long analysisDurationMs;

    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        createdAt = LocalDateTime.now();
    }
}