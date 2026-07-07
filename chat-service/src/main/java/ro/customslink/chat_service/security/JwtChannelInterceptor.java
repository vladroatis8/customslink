package ro.customslink.chat_service.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;
import java.security.Principal;

import java.util.List;

/**
 * Validam JWT-ul la CONNECT frame de STOMP.
 * 
 * Frontend-ul trimite header "Authorization: Bearer <token>" la conectare.
 * Daca token-ul e valid, atasam un Authentication pe sesiune si toate
 * mesajele ulterioare vor avea Principal corect (vezi @MessageMapping).
 */
@Component
@Slf4j
@RequiredArgsConstructor
public class JwtChannelInterceptor implements ChannelInterceptor {

    private final JwtTokenValidator jwtValidator;
    private final OwnershipService ownershipService;
    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(
                message, StompHeaderAccessor.class);
        if (accessor == null) return message;

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            String authHeader = accessor.getFirstNativeHeader("Authorization");
            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                log.debug("CONNECT WS fara token");
                return message;
            }
            String token = authHeader.substring(7);

            try {
                if (!jwtValidator.isTokenValid(token)) {
                    log.debug("Token invalid la CONNECT WS");
                    return message;
                }
                if (!"ACCESS".equals(jwtValidator.extractTokenType(token))) {
                    log.debug("Token type respins la CONNECT WS");
                    return message;
                }

                Long userId = jwtValidator.extractUserId(token);
                String role = jwtValidator.extractRole(token);

                var auth = new UsernamePasswordAuthenticationToken(
                        userId, null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + role)));
                accessor.setUser(auth);
                log.debug("WS conectat: userId={}, role={}", userId, role);
            } catch (Exception e) {
                log.debug("Eroare validare JWT la CONNECT WS: {}", e.getMessage());
            }
        }
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            String destination = accessor.getDestination();
            if (destination != null && destination.startsWith("/topic/shipments/")) {
                Principal user = accessor.getUser();      // Principal-ul lipit la CONNECT
                if (user == null) return null;            // neautentificat -> respinge
                var auth = (UsernamePasswordAuthenticationToken) user;
                Long authId = (Long) auth.getPrincipal();
                boolean isAdmin = auth.getAuthorities().stream()
                        .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
                if (!isAdmin) {
                    Long shipmentId = parseShipmentId(destination);
                    if (shipmentId == null || !ownershipService.ownsShipment(authId, shipmentId)) {
                        log.warn("WS subscribe respins: userId={} dest={}", authId, destination);
                        return null;   // respinge abonarea
                    }
                }
            }
        }
        return message;
    }
    private Long parseShipmentId(String destination) {
        try {
            return Long.parseLong(destination.substring("/topic/shipments/".length()));
        } catch (Exception e) {
            return null;
        }
    }
}