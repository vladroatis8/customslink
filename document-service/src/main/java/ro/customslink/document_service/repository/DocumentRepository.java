package ro.customslink.document_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.customslink.document_service.model.Document;
import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {
    List<Document> findByShipmentId(Long shipmentId);
    List<Document> findByShipmentIdAndDocumentType(Long shipmentId, String documentType);
    long countByShipmentId(Long shipmentId);
}
