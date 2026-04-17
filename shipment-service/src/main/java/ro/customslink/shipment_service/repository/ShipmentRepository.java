package ro.customslink.shipment_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ro.customslink.shipment_service.entity.ShipmentEntity;

import java.util.List;
import java.util.Optional;

public interface ShipmentRepository extends JpaRepository<ShipmentEntity, Long> {
    List<ShipmentEntity> findByClientId(Long clientId);
    List<ShipmentEntity> findByClientIdAndStatus(Long clientId, String status);
    List<ShipmentEntity> findByStatus(String status);
    Optional<ShipmentEntity> findByReferenceNumber(String referenceNumber);
    boolean existsByReferenceNumber(String referenceNumber);
}
