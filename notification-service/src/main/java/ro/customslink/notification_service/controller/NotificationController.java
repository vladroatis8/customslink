package ro.customslink.notification_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ro.customslink.notification_service.model.Notification;
import ro.customslink.notification_service.repository.NotificationRepository;
import ro.customslink.notification_service.security.UserLookup;

import java.util.Map;

/**
 * Endpoint mutat din document-service.
 * ATENTIE: prefixul s-a schimbat din /documents/notifications in /notifications,
 * fiindca acum traieste in alt serviciu (rutat de nginx catre notification-service).
 */
@RestController
@RequestMapping("/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationRepository repo;
    private final UserLookup userLookup;

    @GetMapping("/client/{userId}")
    public ResponseEntity<?> forClient(@PathVariable Long userId, Authentication auth) {
        if (!owns(auth, userId)) {
            return ResponseEntity.status(403).body(Map.of("error", "Acces interzis"));
        }
        return ResponseEntity.ok(repo.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable Long id, Authentication auth) {
        var opt = repo.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Notification n = opt.get();
        if (!owns(auth, n.getUserId())) {
            return ResponseEntity.status(403).body(Map.of("error", "Acces interzis"));
        }
        n.setIsRead(true);
        repo.save(n);
        return ResponseEntity.ok().build();
    }

    // Nivel 2: adminul are voie la orice; clientul doar pe userId-ul lui (clientId din user-service).
    private boolean owns(Authentication auth, Long clientId) {
        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (isAdmin) return true;
        Long authId = (Long) auth.getPrincipal();
        Long myClientId = userLookup.resolveClientId(authId);
        return myClientId != null && myClientId.equals(clientId);
    }
}
