package ro.customslink.auth_service.config;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import ro.customslink.auth_service.entity.AuthUser;
import ro.customslink.auth_service.repository.AuthUserRepository;
import ro.customslink.auth_service.service.TotpService;


@Component
@RequiredArgsConstructor
public class AdminSeeder implements CommandLineRunner {

    private final AuthUserRepository repo;
    private final PasswordEncoder passwordEncoder;
    private final TotpService totpService;

    @Value("${admin.username:admin}")
    private String adminUsername;

    @Value("${admin.password:admin123}")
    private String adminPassword;

    @Override
    public void run(String... args) {
        if (repo.existsByRole("ADMIN")) {
            return; // exista deja un admin
        }
        AuthUser admin = AuthUser.builder()
                .username(adminUsername)
                .password(passwordEncoder.encode(adminPassword))
                .role("ADMIN")
                .totpSecret(totpService.generateSecret())
                .mfaEnabled(true)
                .mfaVerified(false)
                .build();
        repo.save(admin);
    }
}
