package ro.customslink.chat_service.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chat_messages", indexes = {
    @Index(name = "idx_shipment_created", columnList = "shipment_id, created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "shipment_id", nullable = false)
    private Long shipmentId;

    // ID-ul user-ului care a trimis (extras din JWT)
    @Column(name = "sender_id", nullable = false)
    private Long senderId;

    // ADMIN sau CLIENT — folosit la afișare ca să stilizăm diferit
    @Column(name = "sender_role", nullable = false)
    private String senderRole;

    // Numele afișat al expeditorului (cache, ca să nu apelăm user-service la fiecare mesaj)
    @Column(name = "sender_name", nullable = false)
    private String senderName;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "read_by_admin_at")
    private LocalDateTime readByAdminAt;

    @Column(name = "read_by_client_at")
    private LocalDateTime readByClientAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}