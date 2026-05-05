package ro.customslink.auth_service.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.customslink.auth_service.dto.AuthDtos.*;
import ro.customslink.auth_service.service.AuthService;
import ro.customslink.auth_service.service.TotpService;
import org.springframework.security.core.Authentication;
import java.util.Map;

@RestController
@RequestMapping("/auth")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final TotpService totpService;

    /**
     * POST /auth/register
     * Inregistreaza un user nou. Returneaza QR code URI pentru Authenticator.
     */
    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        try {
            RegisterResponse response = authService.register(request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * POST /auth/login
     * Pasul 1: verifica username + parola.
     * Returneaza tempToken + mfaRequired=true daca MFA e activat.
     */
    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            LoginStepOneResponse response = authService.loginStepOne(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * POST /auth/verify-mfa
     * Pasul 2: verifica codul TOTP din Authenticator.
     * Daca e corect, returneaza JWT-ul final.
     */
    @PostMapping("/verify-mfa")
    public ResponseEntity<?> verifyMfa(@Valid @RequestBody MfaVerifyRequest request) {
        try {
            AuthResponse response = authService.verifyMfaAndLogin(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * GET /auth/qr-code?secret=...&username=...
     * Returneaza imaginea QR code ca Base64 (util pt frontend).
     */
    @GetMapping("/qr-code")
    public ResponseEntity<?> getQrCode(@RequestParam String secret, @RequestParam String username) {
        try {
            String base64Image = totpService.generateQrCodeImageBase64(secret, username);
            return ResponseEntity.ok(Map.of(
                    "qrCodeImage", "data:image/png;base64," + base64Image
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Eroare la generarea QR code-ului"));
        }
    }
    /**
     * POST /auth/change-password
     * Schimbă parola user-ului autentificat (identificat prin JWT).
     * Cere header: Authorization: Bearer <token>
     */
    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @Valid @RequestBody ChangePasswordRequest request,
            Authentication authentication) {
        try {
            if (authentication == null || authentication.getName() == null) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("error", "Neautentificat"));
            }

            String username = authentication.getName();
            authService.changePassword(username, request);

            return ResponseEntity.ok(Map.of(
                    "message", "Parolă schimbată cu succes. Te rugăm să te autentifici din nou."
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", e.getMessage()));
        }
    }
    /**
     * GET /auth/ping - health check
     */
    @GetMapping("/ping")
    public ResponseEntity<String> ping() {
        return ResponseEntity.ok("Auth service is running");
    }
}
