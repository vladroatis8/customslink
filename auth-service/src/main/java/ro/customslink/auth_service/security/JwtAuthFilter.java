package ro.customslink.auth_service.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import ro.customslink.auth_service.service.JwtService;

import java.io.IOException;
import java.util.List;

/**
 * Filtru care rulează o singură dată per request și verifică JWT-ul.
 *
 * Flux:
 * 1. Citește header-ul "Authorization: Bearer <token>"
 * 2. Dacă token-ul lipsește sau e invalid → lasă requestul să treacă
 *    (SecurityConfig va respinge cu 401 dacă endpoint-ul cere autentificare)
 * 3. Dacă token-ul e valid → extrage username + rol și le pune în SecurityContext
 *    → controllerele pot accesa userul curent via @AuthenticationPrincipal sau Authentication
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        // Dacă nu avem header Bearer, trecem mai departe fără să autentificăm
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7); // scoatem "Bearer "

        try {
            // Validăm token-ul
            if (!jwtService.isTokenValid(token)) {
                log.debug("Token JWT expirat sau invalid");
                filterChain.doFilter(request, response);
                return;
            }

            // IMPORTANT: acceptăm doar token-uri de tip ACCESS, nu MFA_TEMP
            // (token-ul temporar de MFA nu trebuie să dea acces la API-uri)
            String tokenType = jwtService.extractTokenType(token);
            if (!"ACCESS".equals(tokenType)) {
                log.debug("Token de tip {} nu e acceptat pentru API", tokenType);
                filterChain.doFilter(request, response);
                return;
            }

            String username = jwtService.extractUsername(token);

            // Extragem rolul din claim-uri pentru a-l folosi la autorizare
            String role = jwtService.extractClaim(token, claims -> claims.get("role", String.class));

            // Construim authentication object pentru Spring Security
            var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role));
            var authentication = new UsernamePasswordAuthenticationToken(
                    username, null, authorities);
            authentication.setDetails(
                    new WebAuthenticationDetailsSource().buildDetails(request));

            SecurityContextHolder.getContext().setAuthentication(authentication);
            log.debug("User autentificat prin JWT: {} (rol: {})", username, role);

        } catch (ExpiredJwtException e) {
            log.debug("Token expirat: {}", e.getMessage());
        } catch (JwtException e) {
            log.debug("Token JWT invalid: {}", e.getMessage());
        } catch (Exception e) {
            log.warn("Eroare la procesarea JWT: {}", e.getMessage());
        }

        filterChain.doFilter(request, response);
    }
}