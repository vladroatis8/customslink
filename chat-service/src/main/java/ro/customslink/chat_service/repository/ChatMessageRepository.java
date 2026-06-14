package ro.customslink.chat_service.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import ro.customslink.chat_service.entity.ChatMessage;

import java.time.LocalDateTime;
import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByShipmentIdOrderByCreatedAtAsc(Long shipmentId);

    // Pentru admin — mesaje de la clienti necitite de admin
    @Query("SELECT m FROM ChatMessage m " +
           "WHERE m.senderRole = 'CLIENT' " +
           "AND m.readByAdminAt IS NULL " +
           "ORDER BY m.createdAt DESC " +
           "LIMIT 10")
    List<ChatMessage> findUnreadFromClients();

    // Pentru client — mesaje de la admin in shipment-urile clientului, necitite de el
    @Query("SELECT m FROM ChatMessage m " +
           "WHERE m.senderRole = 'ADMIN' " +
           "AND m.readByClientAt IS NULL " +
           "AND m.shipmentId IN :shipmentIds " +
           "ORDER BY m.createdAt DESC " +
           "LIMIT 10")
    List<ChatMessage> findUnreadFromAdminInShipments(@Param("shipmentIds") List<Long> shipmentIds);

    // Marcheaza CLIENT messages dintr-un dosar ca citite de admin (apelat cand admin deschide chat-ul)
    @Modifying
    @Transactional
    @Query("UPDATE ChatMessage m SET m.readByAdminAt = :now " +
           "WHERE m.shipmentId = :shipmentId " +
           "AND m.senderRole = 'CLIENT' " +
           "AND m.readByAdminAt IS NULL")
    void markClientMessagesAsRead(@Param("shipmentId") Long shipmentId,
                                  @Param("now") LocalDateTime now);

    // Marcheaza ADMIN messages dintr-un dosar ca citite de client (apelat cand clientul deschide chat-ul)
    @Modifying
    @Transactional
    @Query("UPDATE ChatMessage m SET m.readByClientAt = :now " +
           "WHERE m.shipmentId = :shipmentId " +
           "AND m.senderRole = 'ADMIN' " +
           "AND m.readByClientAt IS NULL")
    void markAdminMessagesAsRead(@Param("shipmentId") Long shipmentId,
                                 @Param("now") LocalDateTime now);
}