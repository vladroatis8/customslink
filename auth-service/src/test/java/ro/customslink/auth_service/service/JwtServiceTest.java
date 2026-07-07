package ro.customslink.auth_service.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import ro.customslink.auth_service.entity.AuthUser;

import static org.junit.jupiter.api.Assertions.*;


 // Teste unitare pentru JwtService
 // Construim manual serviciul si ii injectam configurarea (secret + expirare),
 //apoi verificam ca genereaza si citeste corect token-urile JWT.
 
class JwtServiceTest {

    private JwtService jwtService;
    private AuthUser user;

    private static final String SECRET =
            "dGVzdC1zZWNyZXQta2V5LWZvci1qd3QtdW5pdC10ZXN0cy0wMTIzNDU2Nzg5";

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secretKey", SECRET);
        ReflectionTestUtils.setField(jwtService, "expirationMs", 3_600_000L); // 1 ora

        user = AuthUser.builder()
                .id(42L)
                .username("vlad")
                .role("ADMIN")
                .build();
    }

    @Test
    @DisplayName("Un token generat este valid")
    void tokenGeneratEsteValid() {
        String token = jwtService.generateToken(user);

        assertNotNull(token);
        assertTrue(jwtService.isTokenValid(token));
    }

    @Test
    @DisplayName("extractUsername returneaza username-ul din token")
    void extrageUsername() {
        String token = jwtService.generateToken(user);

        assertEquals("vlad", jwtService.extractUsername(token));
    }

    @Test
    @DisplayName("extractUserId returneaza id-ul pus in token")
    void extrageUserId() {
        String token = jwtService.generateToken(user);

        assertEquals(42L, jwtService.extractUserId(token));
    }

    @Test
    @DisplayName("Token-ul are type = ACCESS")
    void tokenDeAccesAreTipAccess() {
        String token = jwtService.generateToken(user);

        assertEquals("ACCESS", jwtService.extractTokenType(token));
    }

    @Test
    @DisplayName("Token-ul temporar de MFA are type = MFA_TEMP")
    void tokenTemporarAreTipMfaTemp() {
        String token = jwtService.generateTempMfaToken(user);

        assertEquals("MFA_TEMP", jwtService.extractTokenType(token));
    }

    @Test
    @DisplayName("Un token stricat este respins")
    void tokenStricatEsteInvalid() {
        String token = jwtService.generateToken(user);
        String tokenStricat = token + "abc"; 

        assertFalse(jwtService.isTokenValid(tokenStricat));
    }
}
