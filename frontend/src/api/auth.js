import API from './axios';

// Pasul 1 login: trimite username + parola, primeste tempToken
export const loginStepOne = async (username, password) => {
    const response = await API.post('/auth/login', { username, password });
    return response.data;
};

// Pasul 2 login: trimite tempToken + codul TOTP, primeste JWT final
export const verifyMfa = async (tempToken, totpCode) => {
    const response = await API.post('/auth/verify-mfa', { tempToken, totpCode });
    return response.data;
};

// Register (doar admin poate crea conturi)
export const registerUser = async (username, password, role) => {
    const response = await API.post('/auth/register', { username, password, role });
    return response.data;
};

// QR code pentru MFA setup
export const getQrCode = async (secret, username) => {
    const response = await API.get(`/auth/qr-code?secret=${secret}&username=${username}`);
    return response.data;
};

// Schimbare parolă — cere JWT valid în header (adăugat automat de interceptorul axios)
export const changePassword = async (currentPassword, newPassword, confirmPassword) => {
    const response = await API.post('/auth/change-password', {
        currentPassword,
        newPassword,
        confirmPassword
    });
    return response.data;
};
