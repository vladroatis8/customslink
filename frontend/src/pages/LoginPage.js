import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginStepOne, verifyMfa } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import './LoginPage.css';

function LoginPage() {
    const navigate = useNavigate();
    const { login } = useAuth();

    // 'credentials' = pasul 1, 'mfa-setup' = prima logare cu QR, 'mfa' = logare normala
    const [step, setStep] = useState('credentials');
    const [loading, setLoading] = useState(false);

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [totpCode, setTotpCode] = useState('');
    const [tempToken, setTempToken] = useState('');
    const [qrCodeImage, setQrCodeImage] = useState('');
    useEffect(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('userId');
}, []);

    // ===== PASUL 1: Username + Parola =====
    const handleLoginStep1 = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const response = await loginStepOne(username, password);

            if (response.mfaRequired) {
                setTempToken(response.tempToken);

                if (response.mfaSetupRequired && response.qrCodeImage) {
                    // Prima logare - trebuie sa scaneze QR-ul
                    setQrCodeImage(response.qrCodeImage);
                    setStep('mfa-setup');
                    toast.info('Scanează QR code-ul cu Microsoft Authenticator');
                } else {
                    // Logare normala - MFA deja configurat
                    setStep('mfa');
                    toast.success('Introdu codul din Microsoft Authenticator');
                }
            } else {
                const decoded = JSON.parse(atob(response.tempToken.split('.')[1]));
                login(response.tempToken, decoded.role, decoded.userId);
                navigate('/dashboard');
            }
        } catch (error) {
            const msg = error.response?.data?.error || 'Eroare la autentificare';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    // ===== PASUL 2: Cod TOTP =====
    const handleMfaVerify = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const response = await verifyMfa(tempToken, totpCode);
            login(response.token, response.role, response.userId);
            toast.success('Autentificare reușită!');
            navigate('/dashboard');
        } catch (error) {
            const msg = error.response?.data?.error || 'Cod MFA invalid';
            toast.error(msg);
            setTotpCode('');
        } finally {
            setLoading(false);
        }
    };

    const handleBack = () => {
        setStep('credentials');
        setTempToken('');
        setTotpCode('');
        setQrCodeImage('');
    };

    return (
        <div className="login-page">
            {/* Partea stanga - branding */}
            <div className="login-branding">
                <div className="branding-content">
                    <div className="brand-icon">
                        <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect x="4" y="20" width="40" height="24" rx="3" stroke="currentColor" strokeWidth="2.5" fill="none"/>
                            <path d="M8 20V14C8 8 14 4 24 4C34 4 40 8 40 14V20" stroke="currentColor" strokeWidth="2.5" fill="none"/>
                            <circle cx="24" cy="32" r="4" fill="currentColor"/>
                            <path d="M24 36V40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
                        </svg>
                    </div>
                    <h1 className="brand-title">CustomsLink</h1>
                    <p className="brand-subtitle">Platformă de colaborare pentru comisionariat vamal</p>
                    <div className="brand-features">
                        <div className="feature-item">
                            <span className="feature-dot"></span>
                            <span>Gestionare dosare import/export</span>
                        </div>
                        <div className="feature-item">
                            <span className="feature-dot"></span>
                            <span>Comunicare securizată</span>
                        </div>
                        <div className="feature-item">
                            <span className="feature-dot"></span>
                            <span>Clasificare tarifară asistată de AI</span>
                        </div>
                    </div>
                </div>
                <div className="branding-footer">
                    <span>© 2026 CustomsLink — Roatiș Vlad</span>
                </div>
            </div>

            {/* Partea dreapta - formular */}
            <div className="login-form-section">
                <div className="login-form-container">

                    {/* =================== PASUL 1: CREDENTIALS =================== */}
                    {step === 'credentials' && (
                        <div className="form-step">
                            <div className="step-header">
                                <h2>Autentificare</h2>
                                <p className="step-description">
                                    Introduceți datele de acces pentru a continua
                                </p>
                            </div>

                            <form onSubmit={handleLoginStep1}>
                                <div className="input-group">
                                    <label htmlFor="username">Nume utilizator</label>
                                    <div className="input-wrapper">
                                        <svg className="input-icon" viewBox="0 0 20 20" fill="currentColor">
                                            <path d="M10 10a4 4 0 100-8 4 4 0 000 8zm-7 8a7 7 0 0114 0H3z"/>
                                        </svg>
                                        <input
                                            id="username"
                                            type="text"
                                            value={username}
                                            onChange={(e) => setUsername(e.target.value)}
                                            placeholder="Introduceți username-ul"
                                            required
                                            autoFocus
                                            disabled={loading}
                                        />
                                    </div>
                                </div>

                                <div className="input-group">
                                    <label htmlFor="password">Parolă</label>
                                    <div className="input-wrapper">
                                        <svg className="input-icon" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd"/>
                                        </svg>
                                        <input
                                            id="password"
                                            type="password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Introduceți parola"
                                            required
                                            disabled={loading}
                                        />
                                    </div>
                                </div>

                                <button type="submit" className="btn-primary" disabled={loading}>
                                    {loading ? (
                                        <span className="btn-loading">
                                            <span className="spinner"></span>
                                            Se verifică...
                                        </span>
                                    ) : (
                                        'Continuă'
                                    )}
                                </button>
                            </form>

                            <div className="step-indicator">
                                <span className="step-dot active"></span>
                                <span className="step-dot"></span>
                            </div>
                        </div>
                    )}

                    {/* =================== PASUL 2A: MFA SETUP (prima logare) =================== */}
                    {step === 'mfa-setup' && (
                        <div className="form-step">
                            <div className="step-header">
                                <h2>Configurare autentificare</h2>
                                <p className="step-description">
                                    Aceasta este prima ta autentificare. Scanează codul QR de mai jos
                                    cu <strong>Microsoft Authenticator</strong> pentru a activa verificarea în doi pași.
                                </p>
                            </div>

                            <div className="qr-code-container">
                                <img
                                    src={qrCodeImage}
                                    alt="QR Code pentru Microsoft Authenticator"
                                    className="qr-code-image"
                                />
                                <p className="qr-code-hint">
                                    Deschide Microsoft Authenticator → Adaugă cont → Scanează cod QR
                                </p>
                            </div>

                            <form onSubmit={handleMfaVerify}>
                                <div className="input-group">
                                    <label htmlFor="totpCodeSetup">Codul de 6 cifre din Authenticator</label>
                                    <div className="input-wrapper">
                                        <svg className="input-icon" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                                        </svg>
                                        <input
                                            id="totpCodeSetup"
                                            type="text"
                                            value={totpCode}
                                            onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                                                setTotpCode(val);
                                            }}
                                            placeholder="000000"
                                            required
                                            disabled={loading}
                                            className="totp-input"
                                            maxLength={6}
                                            autoComplete="one-time-code"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="btn-primary"
                                    disabled={loading || totpCode.length !== 6}
                                >
                                    {loading ? (
                                        <span className="btn-loading">
                                            <span className="spinner"></span>
                                            Se verifică...
                                        </span>
                                    ) : (
                                        'Confirmă și autentifică-te'
                                    )}
                                </button>

                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={handleBack}
                                    disabled={loading}
                                >
                                    ← Înapoi la login
                                </button>
                            </form>

                            <div className="step-indicator">
                                <span className="step-dot completed"></span>
                                <span className="step-dot active"></span>
                            </div>
                        </div>
                    )}

                    {/* =================== PASUL 2B: MFA NORMAL =================== */}
                    {step === 'mfa' && (
                        <div className="form-step">
                            <div className="step-header">
                                <h2>Verificare în doi pași</h2>
                                <p className="step-description">
                                    Deschide <strong>Microsoft Authenticator</strong> și introdu
                                    codul de 6 cifre afișat pentru CustomsLink
                                </p>
                            </div>

                            <form onSubmit={handleMfaVerify}>
                                <div className="input-group">
                                    <label htmlFor="totpCodeNormal">Cod de verificare</label>
                                    <div className="input-wrapper">
                                        <svg className="input-icon" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                                        </svg>
                                        <input
                                            id="totpCodeNormal"
                                            type="text"
                                            value={totpCode}
                                            onChange={(e) => {
                                                const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                                                setTotpCode(val);
                                            }}
                                            placeholder="000000"
                                            required
                                            autoFocus
                                            disabled={loading}
                                            className="totp-input"
                                            maxLength={6}
                                            autoComplete="one-time-code"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="btn-primary"
                                    disabled={loading || totpCode.length !== 6}
                                >
                                    {loading ? (
                                        <span className="btn-loading">
                                            <span className="spinner"></span>
                                            Se verifică...
                                        </span>
                                    ) : (
                                        'Autentificare'
                                    )}
                                </button>

                                <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={handleBack}
                                    disabled={loading}
                                >
                                    ← Înapoi la login
                                </button>
                            </form>

                            <div className="mfa-info">
                                <svg viewBox="0 0 20 20" fill="currentColor" className="info-icon">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/>
                                </svg>
                                <span>Codul se schimbă la fiecare 30 de secunde</span>
                            </div>

                            <div className="step-indicator">
                                <span className="step-dot completed"></span>
                                <span className="step-dot active"></span>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}

export default LoginPage;
