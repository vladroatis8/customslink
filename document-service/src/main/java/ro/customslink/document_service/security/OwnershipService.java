package ro.customslink.document_service.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

/**
 * Verificari de proprietate (Nivel 2) pentru document-service.
 *
 * document-service are din token doar authId-ul. NU stie cine detine un dosar,
 * asa ca intreaba alte doua servicii (compunere cross-service):
 *   - user-service: authId -> clientId (id-ul din user-service)
 *   - shipment-service: shipmentId -> clientId-ul proprietarului
 * si compara cele doua.
 */
@Component
public class OwnershipService {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${user.service.url}")
    private String userServiceUrl;

    @Value("${shipment.service.url}")
    private String shipmentServiceUrl;

    // authId (din token) -> clientId (id user-service)
    public Long resolveClientId(Long authId) {
        try {
            Map<?, ?> user = restTemplate.getForObject(
                    userServiceUrl + "/users/internal/by-auth/" + authId, Map.class);
            if (user == null || user.get("id") == null) return null;
            return ((Number) user.get("id")).longValue();
        } catch (Exception e) {
            return null;
        }
    }

    // shipmentId -> clientId-ul proprietarului dosarului
    public Long resolveShipmentOwner(Long shipmentId) {
        try {
            Map<?, ?> shipment = restTemplate.getForObject(
                    shipmentServiceUrl + "/shipments/internal/" + shipmentId, Map.class);
            if (shipment == null || shipment.get("clientId") == null) return null;
            return ((Number) shipment.get("clientId")).longValue();
        } catch (Exception e) {
            return null;
        }
    }

    // true daca authId-ul detine dosarul shipmentId
    public boolean ownsShipment(Long authId, Long shipmentId) {
        Long myClientId = resolveClientId(authId);
        Long ownerClientId = resolveShipmentOwner(shipmentId);
        return myClientId != null && myClientId.equals(ownerClientId);
    }
}
