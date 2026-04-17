package ro.customslink.shipment_service.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "shipments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ShipmentEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Referinta interna (ex: "IMP-2026-00142")
    @Column(name = "reference_number", unique = true, nullable = false)
    private String referenceNumber;

    // IMPORT sau EXPORT
    @Column(nullable = false)
    private String type;

    // Status dosar: NOU, IN_LUCRU, DOCUMENTE_INCOMPLETE, DEPUS, LIBER_DE_VAMA, FINALIZAT, ANULAT
    @Column(nullable = false)
    private String status;

    // Clientul caruia ii apartine dosarul (ID din user-service)
    @Column(name = "client_id", nullable = false)
    private Long clientId;

    // Descrierea marfii
    @Column(name = "goods_description", columnDefinition = "TEXT")
    private String goodsDescription;

    // Codul tarifar TARIC (8 sau 10 cifre) - se completeaza de comisionar
    @Column(name = "tariff_code")
    private String tariffCode;

    // Tara de origine (pt import) sau destinatie (pt export)
    @Column(name = "country_of_origin")
    private String countryOfOrigin;

    @Column(name = "country_of_destination")
    private String countryOfDestination;

    // Valoarea declarata a marfii
    @Column(name = "declared_value")
    private Double declaredValue;

    @Column(name = "currency")
    private String currency; // EUR, USD, RON

    // Greutatea bruta/neta in kg
    @Column(name = "gross_weight")
    private Double grossWeight;

    @Column(name = "net_weight")
    private Double netWeight;

    // Numarul de colete
    @Column(name = "packages_count")
    private Integer packagesCount;

    // Tip transport: RUTIER, MARITIM, AERIAN, FEROVIAR
    @Column(name = "transport_mode")
    private String transportMode;

    // Referinta document transport (nr CMR, B/L, AWB)
    @Column(name = "transport_document_ref")
    private String transportDocumentRef;

    // Birou vamal
    @Column(name = "customs_office")
    private String customsOffice;

    // Nr MRN (Movement Reference Number) - se completeaza dupa depunerea in AES/SNI
    @Column(name = "mrn_number")
    private String mrnNumber;

    // Note interne
    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "estimated_date")
    private LocalDate estimatedDate;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.status == null) this.status = "NOU";
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
