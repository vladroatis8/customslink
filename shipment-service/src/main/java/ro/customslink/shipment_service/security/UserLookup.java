package ro.customslink.shipment_service.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@Component
public class UserLookup {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${user.service.url}")
    private String userServiceUrl;

    // Traduce authId (din token) -> id-ul clientului din user-service (== shipment.clientId).
    // Intoarce null daca nu gaseste profilul.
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
}