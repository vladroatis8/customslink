package ro.customslink.notification_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import ro.customslink.notification_service.model.Notification;
import ro.customslink.notification_service.repository.NotificationRepository;
import java.util.List;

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

    @GetMapping("/client/{userId}")
    public List<Notification> forClient(@PathVariable Long userId) {
        return repo.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @PutMapping("/{id}/read")
    public void markRead(@PathVariable Long id) {
        repo.findById(id).ifPresent(n -> { n.setIsRead(true); repo.save(n); });
    }
}
