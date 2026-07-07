package ro.customslink.chat_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ro.customslink.chat_service.service.ChatService;
import ro.customslink.chat_service.security.OwnershipService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/chat")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final OwnershipService ownershipService;

    @GetMapping("/shipments/{shipmentId}/messages")
    public ResponseEntity<?> getMessages(@PathVariable Long shipmentId, Authentication auth) {
        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!isAdmin) {
            Long authId = (Long) auth.getPrincipal();
            if (!ownershipService.ownsShipment(authId, shipmentId)) {
                return ResponseEntity.status(403).body(Map.of("error", "Acces interzis"));
            }
        }
        String role = auth.getAuthorities().iterator().next()
                .getAuthority().replace("ROLE_", "");
        return ResponseEntity.ok(chatService.getMessagesForShipment(shipmentId, role));
    }


    // Pentru AdminHome — doar mesajele de la clienti.
    // Marcarea ca "vazute" se face pe frontend in localStorage (per-mesaj).
    @GetMapping("/recent")
    public ResponseEntity<?> getRecent(Authentication auth) {
        if (auth == null || auth.getAuthorities().stream()
                .noneMatch(a -> a.getAuthority().equals("ROLE_ADMIN"))) {
            return ResponseEntity.status(403).body(Map.of("error", "Doar admin"));
        }
        return ResponseEntity.ok(chatService.getRecentMessages());
    }
    @GetMapping("/recent-for-client")
    public ResponseEntity<?> getRecentForClient(
            @RequestParam(required = false) List<Long> shipmentIds,
            Authentication auth) {

        if (auth == null || auth.getAuthorities().stream()
                .noneMatch(a -> a.getAuthority().equals("ROLE_CLIENT"))) {
            return ResponseEntity.status(403).body(Map.of("error", "Doar client"));
        }

        return ResponseEntity.ok(chatService.getRecentMessagesForClient(shipmentIds));
    }
}
