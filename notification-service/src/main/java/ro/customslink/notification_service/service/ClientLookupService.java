package ro.customslink.notification_service.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

/**
 * Cheama shipment-service si user-service ca sa afle clientul, telefonul
 * si numarul de referinta al dosarului. Apelurile merg direct service-to-service
 * (nu prin nginx), pe reteaua interna Docker.
 */
@Service
public class ClientLookupService {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${shipment.service.url}") private String shipmentServiceUrl;
    @Value("${user.service.url}")     private String userServiceUrl;

    public Long getClientId(Long shipmentId) {
        Map<?, ?> shipment = restTemplate.getForObject(
                shipmentServiceUrl + "/shipments/internal/" + shipmentId, Map.class);
        if (shipment == null || shipment.get("clientId") == null) return null;
        return Long.valueOf(shipment.get("clientId").toString());
    }

    public String getPhone(Long clientId) {
        Map<?, ?> resp = restTemplate.getForObject(
                userServiceUrl + "/users/internal/" + clientId + "/phone", Map.class);
        return resp == null ? null : (String) resp.get("phone");
    }

    public String getReferenceNumber(Long shipmentId) {
        Map<?, ?> shipment = restTemplate.getForObject(
                shipmentServiceUrl + "/shipments/internal/" + shipmentId, Map.class);
        return shipment == null ? null : (String) shipment.get("referenceNumber");
    }
}
