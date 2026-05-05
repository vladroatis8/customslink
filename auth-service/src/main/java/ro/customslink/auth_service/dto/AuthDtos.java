package ro.customslink.auth_service.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

public class AuthDtos {

    // ===== REGISTER =====
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class RegisterRequest {
        @NotBlank(message = "Username-ul este obligatoriu")
        private String username;

        @NotBlank(message = "Parola este obligatorie")
        private String password;

        @NotBlank(message = "Rolul este obligatoriu")
        private String role; // ADMIN sau CLIENT
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class RegisterResponse {
        private Long id;
        private String username;
        private String role;
        private String totpSecret;
        private String qrCodeUri;
        private String message;
    }

    // ===== LOGIN - PASUL 1 (username + parola) =====
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class LoginRequest {
        @NotBlank private String username;
        @NotBlank private String password;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class LoginStepOneResponse {
        private boolean mfaRequired;
        private String tempToken;
        private String message;
        private boolean mfaSetupRequired;  // true = prima logare, trebuie scanat QR
        private String qrCodeImage;        // QR code ca base64 image (doar la prima logare)
    }

    // ===== LOGIN - PASUL 2 (cod TOTP) =====
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class MfaVerifyRequest {
        @NotBlank private String tempToken;
        @NotBlank private String totpCode;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class AuthResponse {
        private String token;
        private String role;
        private Long userId;
    }

    // ===== SETUP MFA (prima activare) =====
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class MfaSetupResponse {
        private String totpSecret;
        private String qrCodeUri;
        private String message;
    }
    // ===== CHANGE PASSWORD =====
    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class ChangePasswordRequest {
        @NotBlank(message = "Parola actuală este obligatorie")
        private String currentPassword;

        @NotBlank(message = "Parola nouă este obligatorie")
        private String newPassword;

        @NotBlank(message = "Confirmarea parolei este obligatorie")
        private String confirmPassword;
    }
}