package ro.customslink.notification_service.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/**
 * "Caietul" de evenimente deja tratate.
 *
 * Cand tratam un eveniment (SMS sau notificare in-app), scriem un rand aici.
 * Data viitoare cand vine acelasi eveniment, verificam intai daca exista deja
 * un rand pentru (shipmentId + documentType + channel) — daca da, il ignoram.
 * Asa nu trimitem un al doilea SMS si nu salvam o notificare dublata atunci cand
 * RabbitMQ ne re-livreaza mesajul (la restart sau ACK pierdut).
 */
@Entity
@Table(name = "processed_events")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class ProcessedEvent {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "shipment_id")
    private Long shipmentId;

    @Column(name = "document_type")
    private String documentType;

    private String channel;   // "SMS" sau "INAPP"

    private LocalDateTime processedAt;

    @PrePersist
    public void pre() { processedAt = LocalDateTime.now(); }
}
