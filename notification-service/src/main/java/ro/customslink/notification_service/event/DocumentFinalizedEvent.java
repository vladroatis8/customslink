package ro.customslink.notification_service.event;

import lombok.*;

/**
 * Copie a DTO-ului publicat de document-service.
 * Trebuie sa aiba ACELEASI campuri ca in document-service ca sa se
 * deserializeze corect din JSON-ul primit pe coada.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentFinalizedEvent {
    private Long shipmentId;
    private String shipmentType;
    private String documentType;
    private String originalFilename;
}
