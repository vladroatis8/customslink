package ro.customslink.notification_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.customslink.notification_service.model.ProcessedEvent;

public interface ProcessedEventRepository extends JpaRepository<ProcessedEvent, Long> {
    boolean existsByShipmentIdAndDocumentTypeAndChannel(
            Long shipmentId, String documentType, String channel);
}
