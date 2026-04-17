package ro.customslink.document_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.customslink.document_service.model.AiSuggestion;
import java.util.Optional;

public interface AiSuggestionRepository extends JpaRepository<AiSuggestion, Long> {
    Optional<AiSuggestion> findByShipmentId(Long shipmentId);
    void deleteByShipmentId(Long shipmentId);
}
