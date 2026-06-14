package ro.customslink.document_service.security;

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
 * Intercepteaza requesturile si valideaza JWT-ul.
 * Daca token-ul lipseste/e invalid, nu seteaza autentificare — iar regula
 * .anyRequest().authenticated() din SecurityConfig respinge requestul (401/403).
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
                filterChain.doFilter(request, response);
                return;
            }
            if (!"ACCESS".equals(jwtValidator.extractTokenType(token))) {
                filterChain.doFilter(request, response);
                return;
            }

            String role = jwtValidator.extractRole(token);
            Long userId = jwtValidator.extractUserId(token);

            var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + role));
            var authentication = new UsernamePasswordAuthenticationToken(userId, null, authorities);
            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(authentication);

        } catch (JwtException e) {
            log.debug("Token JWT invalid sau expirat: {}", e.getMessage());
        } catch (Exception e) {
            log.warn("Eroare la procesarea JWT: {}", e.getMessage());
        }

        filterChain.doFilter(request, response);
    }
}
