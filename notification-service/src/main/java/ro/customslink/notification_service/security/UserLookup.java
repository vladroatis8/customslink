package ro.customslink.notification_service.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

/**
 * Traduce authId (din token) -> clientId (id-ul din user-service, == notification.userId).
 * Apel intern catre user-service: /users/internal/by-auth/{authId}.
 */
@Component
public class UserLookup {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${user.service.url}")
    private String userServiceUrl;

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
