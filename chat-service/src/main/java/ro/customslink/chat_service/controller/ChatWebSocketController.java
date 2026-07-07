package ro.customslink.chat_service.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;
import ro.customslink.chat_service.entity.ChatMessage;
import ro.customslink.chat_service.service.ChatService;
import ro.customslink.chat_service.security.OwnershipService;

import java.security.Principal;
import java.util.Map;

/**
 * Primeste mesaje publicate de clienti pe /app/chat.send,
 * le persista, apoi le broadcast pe /topic/shipments/{shipmentId}.
 *
 * Frontend trimite payload:
 *   { shipmentId: 1, content: "...", senderName: "Vlad" }
 */
@Controller
@RequiredArgsConstructor
@Slf4j
public class ChatWebSocketController {

    private final ChatService chatService;
    private final SimpMessagingTemplate broker;
    private final OwnershipService ownershipService;

    @MessageMapping("/chat.send")
    public void send(@Payload Map<String, Object> payload, Principal principal) {
        if (principal == null) {
            log.debug("Mesaj WS fara Principal — ignorat");
            return;
        }
        var auth = (UsernamePasswordAuthenticationToken) principal;
        Long senderId = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next()
                .getAuthority().replace("ROLE_", "");

        if (payload.get("shipmentId") == null || payload.get("content") == null) return;

        Long shipmentId = ((Number) payload.get("shipmentId")).longValue();
        if (!role.equals("ADMIN") && !ownershipService.ownsShipment(senderId, shipmentId)) {
            log.warn("WS send respins: userId={} nu detine shipmentId={}", senderId, shipmentId);
            return;
        }
        String content = ((String) payload.get("content")).trim();
        String senderName = (String) payload.getOrDefault("senderName", "User " + senderId);

        if (content.isBlank()) return;

        ChatMessage saved = chatService.save(shipmentId, senderId, role, senderName, content);
        broker.convertAndSend("/topic/shipments/" + shipmentId, saved);
    }
}