package ro.customslink.notification_service.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

/**
 * Cheama shipment-service si user-service pe reteaua interna Docker.
 */
@Service
public class ClientLookupService {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${shipment.service.url}") private String shipmentServiceUrl;
    @Value("${user.service.url}")     private String userServiceUrl;

    public record ShipmentInfo(Long clientId, String referenceNumber) {}

    /**
     * Un  GET la shipment-service care intoarce si clientId, si referenceNumber.
     
     */
    public ShipmentInfo getShipmentInfo(Long shipmentId) {
        Map<?, ?> shipment = restTemplate.getForObject(
                shipmentServiceUrl + "/shipments/internal/" + shipmentId, Map.class);
        if (shipment == null) return new ShipmentInfo(null, null);

        Long clientId = shipment.get("clientId") == null ? null
                : Long.valueOf(shipment.get("clientId").toString());
        String referenceNumber = (String) shipment.get("referenceNumber");
        return new ShipmentInfo(clientId, referenceNumber);
    }

    public String getPhone(Long clientId) {
        Map<?, ?> resp = restTemplate.getForObject(
                userServiceUrl + "/users/internal/" + clientId + "/phone", Map.class);
        return resp == null ? null : (String) resp.get("phone");
    }
}