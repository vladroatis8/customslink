package ro.customslink.document_service.event;

import lombok.*;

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