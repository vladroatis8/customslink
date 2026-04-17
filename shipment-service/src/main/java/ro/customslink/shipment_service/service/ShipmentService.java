package ro.customslink.shipment_service.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import ro.customslink.shipment_service.entity.ShipmentEntity;
import ro.customslink.shipment_service.repository.ShipmentRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.client.RestTemplate;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class ShipmentService {

    private final ShipmentRepository shipmentRepository;
    @Value("${document-service.url:http://document-service:8080}")
    private String documentServiceUrl;
 
private final RestTemplate restTemplate = new RestTemplate();

    public List<ShipmentEntity> getAllShipments() {
        return shipmentRepository.findAll();
    }

    public List<ShipmentEntity> getShipmentsByClientId(Long clientId) {
        return shipmentRepository.findByClientId(clientId);
    }

    public List<ShipmentEntity> getShipmentsByStatus(String status) {
        return shipmentRepository.findByStatus(status);
    }

    public Optional<ShipmentEntity> getShipmentById(Long id) {
        return shipmentRepository.findById(id);
    }

    public ShipmentEntity createShipment(ShipmentEntity shipment) {
        // Generam referinta automata: IMP-2026-00001 sau EXP-2026-00001
        if (shipment.getReferenceNumber() == null || shipment.getReferenceNumber().isBlank()) {
            shipment.setReferenceNumber(generateReferenceNumber(shipment.getType()));
        }

        if (shipmentRepository.existsByReferenceNumber(shipment.getReferenceNumber())) {
            throw new IllegalArgumentException("Referinta exista deja: " + shipment.getReferenceNumber());
        }

        ShipmentEntity saved = shipmentRepository.save(shipment);
        log.info("Dosar creat: {} (tip: {}, client: {})",
                saved.getReferenceNumber(), saved.getType(), saved.getClientId());
        return saved;
    }

    public ShipmentEntity updateShipment(Long id, ShipmentEntity newDetails) {
        ShipmentEntity existing = shipmentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Dosar negasit cu ID: " + id));

        if (newDetails.getStatus() != null) existing.setStatus(newDetails.getStatus());
        if (newDetails.getGoodsDescription() != null) existing.setGoodsDescription(newDetails.getGoodsDescription());
        if (newDetails.getTariffCode() != null) existing.setTariffCode(newDetails.getTariffCode());
        if (newDetails.getCountryOfOrigin() != null) existing.setCountryOfOrigin(newDetails.getCountryOfOrigin());
        if (newDetails.getCountryOfDestination() != null) existing.setCountryOfDestination(newDetails.getCountryOfDestination());
        if (newDetails.getDeclaredValue() != null) existing.setDeclaredValue(newDetails.getDeclaredValue());
        if (newDetails.getCurrency() != null) existing.setCurrency(newDetails.getCurrency());
        if (newDetails.getGrossWeight() != null) existing.setGrossWeight(newDetails.getGrossWeight());
        if (newDetails.getNetWeight() != null) existing.setNetWeight(newDetails.getNetWeight());
        if (newDetails.getPackagesCount() != null) existing.setPackagesCount(newDetails.getPackagesCount());
        if (newDetails.getTransportMode() != null) existing.setTransportMode(newDetails.getTransportMode());
        if (newDetails.getTransportDocumentRef() != null) existing.setTransportDocumentRef(newDetails.getTransportDocumentRef());
        if (newDetails.getCustomsOffice() != null) existing.setCustomsOffice(newDetails.getCustomsOffice());
        if (newDetails.getMrnNumber() != null) existing.setMrnNumber(newDetails.getMrnNumber());
        if (newDetails.getNotes() != null) existing.setNotes(newDetails.getNotes());
        if (newDetails.getEstimatedDate() != null) existing.setEstimatedDate(newDetails.getEstimatedDate());

        ShipmentEntity updated = shipmentRepository.save(existing);
        log.info("Dosar actualizat: {} (status: {})", updated.getReferenceNumber(), updated.getStatus());
        return updated;
    }

    public ShipmentEntity updateStatus(Long id, String newStatus) {
        ShipmentEntity existing = shipmentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Dosar negasit cu ID: " + id));

        String oldStatus = existing.getStatus();
        existing.setStatus(newStatus);
        ShipmentEntity updated = shipmentRepository.save(existing);

        log.info("Status dosar {} schimbat: {} -> {}", updated.getReferenceNumber(), oldStatus, newStatus);
        return updated;
    }

    public boolean deleteShipment(Long id) {
    if (!shipmentRepository.existsById(id)) {
        return false;
    }
 
   
    try {
        String url = documentServiceUrl + "/documents/shipment/" + id;
        restTemplate.delete(url);
        log.info("Documentele pentru dosarul {} au fost șterse în document-service", id);
    } catch (Exception e) {
        log.warn("Nu am putut șterge documentele din document-service pentru dosarul {}: {}. " +
                "Shipment-ul va fi șters oricum — curăță manual documentele ulterior.",
                id, e.getMessage());
    }
 
    // Pasul 2: Șterge shipment-ul
    shipmentRepository.deleteById(id);
    log.info("Dosar șters cu ID: {}", id);
    return true;
}

    /**
     * Genereaza referinta automata: IMP-2026-00042 sau EXP-2026-00042
     */
    private String generateReferenceNumber(String type) {
        String prefix = "IMPORT".equalsIgnoreCase(type) ? "IMP" : "EXP";
        int year = LocalDate.now().getYear();
        long count = shipmentRepository.count() + 1;
        return String.format("%s-%d-%05d", prefix, year, count);
    }
}
