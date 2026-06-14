package ro.customslink.chat_service.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import ro.customslink.chat_service.entity.ChatMessage;
import ro.customslink.chat_service.service.ChatService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/chat")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @GetMapping("/shipments/{shipmentId}/messages")
public List<ChatMessage> getMessages(@PathVariable Long shipmentId, Authentication auth) {
    String role = auth.getAuthorities().iterator().next()
            .getAuthority().replace("ROLE_", "");
    return chatService.getMessagesForShipment(shipmentId, role);
}

    @PostMapping("/shipments/{shipmentId}/messages")
    public ResponseEntity<?> postMessage(
            @PathVariable Long shipmentId,
            @RequestBody Map<String, String> body,
            Authentication auth) {

        if (auth == null || auth.getPrincipal() == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Neautentificat"));
        }
        Long senderId = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next()
                .getAuthority().replace("ROLE_", "");

        String content = body.get("content");
        String senderName = body.getOrDefault("senderName", "User " + senderId);

        if (content == null || content.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Mesaj gol"));
        }

        return ResponseEntity.ok(
            chatService.save(shipmentId, senderId, role, senderName, content)
        );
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
