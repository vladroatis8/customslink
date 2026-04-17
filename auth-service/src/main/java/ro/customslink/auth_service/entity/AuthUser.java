package ro.customslink.auth_service.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "auth_users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String role; // ADMIN sau CLIENT

    // Secretul TOTP pentru MFA (se genereaza la inregistrare)
    @Column(name = "totp_secret")
    private String totpSecret;

    // MFA activat sau nu (clientul trebuie sa scaneze QR-ul prima data)
    @Column(name = "mfa_enabled", nullable = false)
    private boolean mfaEnabled = false;

    @Column(name = "mfa_verified", nullable = false)
    private boolean mfaVerified = false;
}
