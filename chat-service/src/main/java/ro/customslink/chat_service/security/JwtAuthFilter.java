package ro.customslink.chat_service.security;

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

import java.io.IOException;
import java.util.List;

/**
 * Filtru care interceptează requesturile și validează JWT-ul.
 * 
 * Spre deosebire de auth-service (unde avem mai multe endpoint-uri publice pentru login/register),
 * în user-service TOATE endpoint-urile cer autentificare — nu există acces public.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtTokenValidator jwtValidator;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        try {
            if (!jwtValidator.isTokenValid(token)) {
                log.debug("Token JWT expirat sau invalid");
                filterChain.doFilter(request, response);
                return;
            }

            // Acceptăm doar ACCESS tokens, nu MFA_TEMP
            String tokenType = jwtValidator.extractTokenType(token);
            if (!"ACCESS".equals(tokenType)) {
                log.debug("Token de tip {} nu e acceptat", tokenType);
                filterChain.doFilter(request, response);
                return;
            }

            String role = jwtValidator.extractRole(token);
            Long userId = jwtValidator.extractUserId(token);

            var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role));
            
            // IMPORTANT: punem userId ca "principal" ca să-l putem extrage ușor în controllere
            // (în auth-service foloseam username-ul; aici folosim userId pentru că e mai util)
            var authentication = new UsernamePasswordAuthenticationToken(
                    userId, null, authorities);
            authentication.setDetails(
                    new WebAuthenticationDetailsSource().buildDetails(request));

            SecurityContextHolder.getContext().setAuthentication(authentication);
            log.debug("User autentificat: userId={}, role={}", userId, role);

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