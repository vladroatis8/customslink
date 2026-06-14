package ro.customslink.chat_service.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import ro.customslink.chat_service.entity.ChatMessage;
import ro.customslink.chat_service.repository.ChatMessageRepository;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatMessageRepository repo;

    // La deschidere chat — marcam mesajele celuilalt rol ca citite
    public List<ChatMessage> getMessagesForShipment(Long shipmentId, String requesterRole) {
        if ("ADMIN".equals(requesterRole)) {
            repo.markClientMessagesAsRead(shipmentId, LocalDateTime.now());
        } else if ("CLIENT".equals(requesterRole)) {
            repo.markAdminMessagesAsRead(shipmentId, LocalDateTime.now());
        }
        return repo.findByShipmentIdOrderByCreatedAtAsc(shipmentId);
    }

    public ChatMessage save(Long shipmentId, Long senderId, String senderRole,
                            String senderName, String content) {
        ChatMessage msg = ChatMessage.builder()
                .shipmentId(shipmentId)
                .senderId(senderId)
                .senderRole(senderRole)
                .senderName(senderName)
                .content(content)
                .build();
        return repo.save(msg);
    }

    // Pentru AdminHome
    public List<ChatMessage> getRecentMessages() {
        return repo.findUnreadFromClients();
    }

    // Pentru ClientHome — primeste lista de shipment IDs de la frontend
    public List<ChatMessage> getRecentMessagesForClient(List<Long> shipmentIds) {
        if (shipmentIds == null || shipmentIds.isEmpty()) return List.of();
        return repo.findUnreadFromAdminInShipments(shipmentIds);
    }
}