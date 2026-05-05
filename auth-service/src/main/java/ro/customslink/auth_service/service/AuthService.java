package ro.customslink.auth_service.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import ro.customslink.auth_service.dto.AuthDtos.*;
import ro.customslink.auth_service.entity.AuthUser;
import ro.customslink.auth_service.repository.AuthUserRepository;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final AuthUserRepository authUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TotpService totpService;

    /**
     * REGISTER - Creaza cont nou si genereaza secret TOTP.
     */
    public RegisterResponse register(RegisterRequest request) {
        if (authUserRepository.existsByUsername(request.getUsername())) {
            throw new IllegalArgumentException("Username-ul exista deja: " + request.getUsername());
        }

        String totpSecret = totpService.generateSecret();
        String qrCodeUri = totpService.generateQrCodeUri(totpSecret, request.getUsername());

        AuthUser newUser = AuthUser.builder()
                .username(request.getUsername())
                .password(passwordEncoder.encode(request.getPassword()))
                .role(request.getRole().toUpperCase())
                .totpSecret(totpSecret)
                .mfaEnabled(true)
                .mfaVerified(false)
                .build();

        AuthUser saved = authUserRepository.save(newUser);
        log.info("User inregistrat: {} (rol: {})", saved.getUsername(), saved.getRole());

        return new RegisterResponse(
                saved.getId(),
                saved.getUsername(),
                saved.getRole(),
                totpSecret,
                qrCodeUri,
                "Cont creat cu succes. Scaneaza QR code-ul cu Microsoft Authenticator."
        );
    }

    /**
     * LOGIN PASUL 1 - Verifica username + parola.
     * Daca MFA nu e verificat inca (prima logare), returneaza si QR code-ul.
     */
    public LoginStepOneResponse loginStepOne(LoginRequest request) {
        
        AuthUser user = authUserRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Username sau parola incorecta"));
            
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Username sau parola incorecta");
        }
        if (user.isMfaEnabled()) {
                String token = jwtService.generateToken(user);
                return new LoginStepOneResponse(false, token, "Login reusit (MFA skip dev)", false, null);
                        }
        if (user.isMfaEnabled()) {
            String tempToken = jwtService.generateTempMfaToken(user);

            if (!user.isMfaVerified()) {
                // PRIMA LOGARE — clientul nu a scanat inca QR-ul
                // Generam QR code-ul ca imagine base64
                log.info("Prima logare pentru {} — se trimite QR code", user.getUsername());

                String qrCodeImage = "data:image/png;base64," +
                         totpService.generateQrCodeImageBase64(
                user.getTotpSecret(), user.getUsername());

                LoginStepOneResponse response = new LoginStepOneResponse();
                response.setMfaRequired(true);
                response.setTempToken(tempToken);
                response.setMessage("Scanează QR code-ul cu Microsoft Authenticator");
                response.setMfaSetupRequired(true);
                response.setQrCodeImage(qrCodeImage);
                return response;
            }

            // LOGARE NORMALA — MFA deja configurat
            log.info("Login pasul 1 OK pentru {}. Se asteapta cod MFA.", user.getUsername());

            LoginStepOneResponse response = new LoginStepOneResponse();
            response.setMfaRequired(true);
            response.setTempToken(tempToken);
            response.setMessage("Introdu codul din Microsoft Authenticator");
            response.setMfaSetupRequired(false);
            response.setQrCodeImage(null);
            return response;
        }

        // Fara MFA (safety net)
        String token = jwtService.generateToken(user);
        LoginStepOneResponse response = new LoginStepOneResponse();
        response.setMfaRequired(false);
        response.setTempToken(token);
        response.setMessage("Login reusit (fara MFA)");
        response.setMfaSetupRequired(false);
        response.setQrCodeImage(null);
        return response;
    }

    /**
     * LOGIN PASUL 2 - Verifica codul TOTP.
     */
    public AuthResponse verifyMfaAndLogin(MfaVerifyRequest request) {
        if (!jwtService.isTokenValid(request.getTempToken())) {
            throw new IllegalArgumentException("Token-ul temporar a expirat. Fa login din nou.");
        }

        String tokenType = jwtService.extractTokenType(request.getTempToken());
        if (!"MFA_TEMP".equals(tokenType)) {
            throw new IllegalArgumentException("Token invalid pentru verificare MFA.");
        }

        String username = jwtService.extractUsername(request.getTempToken());
        AuthUser user = authUserRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Utilizator negasit"));

        boolean isValid = totpService.verifyCode(user.getTotpSecret(), request.getTotpCode());
        if (!isValid) {
            throw new IllegalArgumentException("Cod MFA invalid. Incearca din nou.");
        }

        // Marcam MFA ca verificat (prima data)
        if (!user.isMfaVerified()) {
            user.setMfaVerified(true);
            authUserRepository.save(user);
            log.info("MFA verificat pentru prima data pentru {}", username);
        }

        String finalToken = jwtService.generateToken(user);
        log.info("Login complet (MFA verificat) pentru {}", user.getUsername());

        return new AuthResponse(finalToken, user.getRole(), user.getId());
    }

    /**
     * Regenereaza QR code-ul MFA pentru un user.
     */
    public RegisterResponse regenerateMfa(String username) {
        AuthUser user = authUserRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Utilizator negasit"));

        String newSecret = totpService.generateSecret();
        user.setTotpSecret(newSecret);
        user.setMfaVerified(false);
        authUserRepository.save(user);

        String qrUri = totpService.generateQrCodeUri(newSecret, username);

        return new RegisterResponse(
                user.getId(), user.getUsername(), user.getRole(),
                newSecret, qrUri,
                "Secret MFA regenerat. Scaneaza noul QR code."
        );
    }
    /**
     * SCHIMBARE PAROLĂ — cerut de un user autentificat.
     * Verifică: parola veche corectă, parolele noi coincid, lungime minim 8.
     */
    public void changePassword(String username, ChangePasswordRequest request) {
        // Verificare: parolele noi coincid
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Parolele noi nu coincid");
        }

        // Verificare: lungime minimă
        if (request.getNewPassword().length() < 8) {
            throw new IllegalArgumentException("Parola nouă trebuie să aibă minim 8 caractere");
        }

        // Verificare: parola nouă diferită de cea veche (bună practică)
        if (request.getCurrentPassword().equals(request.getNewPassword())) {
            throw new IllegalArgumentException("Parola nouă trebuie să fie diferită de cea actuală");
        }

        AuthUser user = authUserRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Utilizator negăsit"));

        // Verificare: parola actuală corectă
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new IllegalArgumentException("Parola actuală este incorectă");
        }

        // Totul OK — salvăm parola nouă
        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        authUserRepository.save(user);
        log.info("Parolă schimbată pentru user: {}", username);
    }
}