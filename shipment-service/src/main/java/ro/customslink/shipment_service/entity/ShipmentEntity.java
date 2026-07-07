package ro.customslink.shipment_service.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "shipments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ShipmentEntity {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reference_number", unique = true, nullable = false)
    private String referenceNumber;        // ex: IMP-2026-00011

    @Column(nullable = false)
    private String type;                   // IMPORT / EXPORT

    @Column(nullable = false)
    private String status;                 // NOU, IN_LUCRU, DEPUS, ...

    @Column(name = "client_id", nullable = false)
    private Long clientId;                 // id din user-service

    @Column(name = "goods_description", columnDefinition = "TEXT")
    private String goodsDescription;       // titlul dosarului

    // Referinte vamale completate de comisionar pe parcurs
    @Column(name = "transport_document_ref")
    private String transportDocumentRef;   // LRN

    @Column(name = "mrn_number")
    private String mrnNumber;              // MRN

    @Column(columnDefinition = "TEXT")
    private String notes;                  // mesajul clientului / observatii

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.status == null) this.status = "NOU";
    }

    @PreUpdate
    protected void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}