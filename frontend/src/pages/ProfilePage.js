import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { getMyProfile, updateMyProfile } from '../api/users';
import { changePassword } from '../api/auth';
import './AdminPages.css';
import './ProfilePage.css';

/**
 * Pagina de profil utilizator — disponibila pentru ADMIN si CLIENT.
 *
 * 3 sectiuni:
 * 1. Date cont — citite din JWT (username, rol)
 * 2. Date profil + editare email si telefon (doar pentru CLIENT care are UserEntity)
 * 3. Schimbare parola
 */
function ProfilePage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [profile, setProfile] = useState(null);
    const [loadingProfile, setLoadingProfile] = useState(true);

    // Form state pentru editare date contact
    const [editMode, setEditMode] = useState(false);
    const [contactForm, setContactForm] = useState({ email: '', phone: '' });
    const [savingContact, setSavingContact] = useState(false);

    // Form state pentru schimbare parola
    const [passwordForm, setPasswordForm] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });
    const [changingPassword, setChangingPassword] = useState(false);

    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            setLoadingProfile(true);
            const data = await getMyProfile();
            setProfile(data);
            setContactForm({
                email: data.email || '',
                phone: data.phone || ''
            });
        } catch (error) {
            // ADMIN poate sa nu aiba UserEntity — e normal, nu afisam eroare
            if (error.response?.status !== 404) {
                toast.error('Eroare la incarcarea profilului');
            }
            setProfile(null);
        } finally {
            setLoadingProfile(false);
        }
    };

    const handleContactChange = (e) => {
        const { name, value } = e.target;
        setContactForm(prev => ({ ...prev, [name]: value }));
    };

    const handleContactSave = async (e) => {
        e.preventDefault();
        setSavingContact(true);
        try {
            const updated = await updateMyProfile(contactForm.email, contactForm.phone);
            setProfile(updated);
            toast.success('Date de contact actualizate cu succes');
            setEditMode(false);
        } catch (error) {
            const msg = error.response?.data?.error || 'Eroare la salvare';
            toast.error(msg);
        } finally {
            setSavingContact(false);
        }
    };

    const handleContactCancel = () => {
        setContactForm({
            email: profile?.email || '',
            phone: profile?.phone || ''
        });
        setEditMode(false);
    };

    const handlePasswordChange = (e) => {
        const { name, value } = e.target;
        setPasswordForm(prev => ({ ...prev, [name]: value }));
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();

        // Validari locale inainte de a trimite request-ul
        if (passwordForm.newPassword.length < 8) {
            toast.error('Parola noua trebuie sa aiba minim 8 caractere');
            return;
        }
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            toast.error('Parolele noi nu coincid');
            return;
        }
        if (passwordForm.currentPassword === passwordForm.newPassword) {
            toast.error('Parola noua trebuie sa fie diferita de cea actuala');
            return;
        }

        setChangingPassword(true);
        try {
            await changePassword(
                passwordForm.currentPassword,
                passwordForm.newPassword,
                passwordForm.confirmPassword
            );

            toast.success('Parola schimbata cu succes! Te rugam sa te autentifici din nou.');

            // Dam 2 secunde sa vada mesajul, apoi logout forced
            setTimeout(() => {
                logout();
                navigate('/login');
            }, 2000);

        } catch (error) {
            const msg = error.response?.data?.error || 'Eroare la schimbarea parolei';
            toast.error(msg);
        } finally {
            setChangingPassword(false);
        }
    };

    // Indicator vizual daca parolele coincid
    const passwordMatchStatus = () => {
        if (!passwordForm.confirmPassword) return null;
        return passwordForm.newPassword === passwordForm.confirmPassword;
    };

    const matchStatus = passwordMatchStatus();

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">Profilul meu</h1>
                    <p className="page-subtitle">
                        Gestioneaza datele contului si parola
                    </p>
                </div>
            </div>

            {/* ============ SECTIUNEA 1: Date cont ============ */}
            <div className="card">
                <div className="profile-section-header">
                    <h2>Date cont</h2>
                    <p>Informatii de autentificare (nu pot fi modificate)</p>
                </div>

                <div className="profile-info-grid">
                    <div className="profile-info-row">
                        <span className="profile-info-label">Username</span>
                        <span className="profile-info-value">{user?.username || '—'}</span>
                    </div>
                    <div className="profile-info-row">
                        <span className="profile-info-label">Rol</span>
                        <span className="profile-info-value">
                            {user?.role === 'ADMIN' ? 'Administrator' : 'Client'}
                        </span>
                    </div>
                </div>
            </div>

            {/* ============ SECTIUNEA 2: Date profil (doar daca exista UserEntity) ============ */}
            {loadingProfile ? (
                <div className="card">
                    <p style={{ color: '#6b7280' }}>Se incarca datele profilului...</p>
                </div>
            ) : profile ? (
                <div className="card">
                    <div className="profile-section-header">
                        <h2>Date profil</h2>
                        <p>Informatii introduse de administrator — poti modifica emailul si telefonul</p>
                    </div>

                    {/* Date care NU pot fi modificate de client */}
                    <div style={{ marginBottom: '20px' }}>
                        <h3 style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#6b7280',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            margin: '0 0 12px 0'
                        }}>
                            Date firma / persoana
                        </h3>
                        <div className="profile-info-grid">
                            {profile.clientType === 'COMPANY' && (
                                <>
                                    <div className="profile-info-row">
                                        <span className="profile-info-label">Denumire firma</span>
                                        <span className={`profile-info-value ${!profile.companyName ? 'empty' : ''}`}>
                                            {profile.companyName || 'Nespecificat'}
                                        </span>
                                    </div>
                                    <div className="profile-info-row">
                                        <span className="profile-info-label">CUI</span>
                                        <span className={`profile-info-value ${!profile.cui ? 'empty' : ''}`}>
                                            {profile.cui || 'Nespecificat'}
                                        </span>
                                    </div>
                                    <div className="profile-info-row">
                                        <span className="profile-info-label">Nr. Reg. Comertului</span>
                                        <span className={`profile-info-value ${!profile.regCom ? 'empty' : ''}`}>
                                            {profile.regCom || 'Nespecificat'}
                                        </span>
                                    </div>
                                </>
                            )}
                            <div className="profile-info-row">
                                <span className="profile-info-label">Nume complet</span>
                                <span className={`profile-info-value ${!profile.fullName ? 'empty' : ''}`}>
                                    {profile.fullName || 'Nespecificat'}
                                </span>
                            </div>
                            <div className="profile-info-row">
                                <span className="profile-info-label">Nr. EORI</span>
                                <span className={`profile-info-value ${!profile.eoriNumber ? 'empty' : ''}`}>
                                    {profile.eoriNumber || 'Nespecificat'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Adresa - readonly */}
                    <div style={{ marginBottom: '20px' }}>
                        <h3 style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#6b7280',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            margin: '0 0 12px 0'
                        }}>
                            Adresa
                        </h3>
                        <div className="profile-info-grid">
                            <div className="profile-info-row">
                                <span className="profile-info-label">Adresa</span>
                                <span className={`profile-info-value ${!profile.address ? 'empty' : ''}`}>
                                    {profile.address || 'Nespecificat'}
                                </span>
                            </div>
                            <div className="profile-info-row">
                                <span className="profile-info-label">Localitate</span>
                                <span className={`profile-info-value ${!profile.city ? 'empty' : ''}`}>
                                    {profile.city || 'Nespecificat'}
                                </span>
                            </div>
                            <div className="profile-info-row">
                                <span className="profile-info-label">Judet</span>
                                <span className={`profile-info-value ${!profile.county ? 'empty' : ''}`}>
                                    {profile.county || 'Nespecificat'}
                                </span>
                            </div>
                            <div className="profile-info-row">
                                <span className="profile-info-label">Tara</span>
                                <span className={`profile-info-value ${!profile.country ? 'empty' : ''}`}>
                                    {profile.country || 'Nespecificat'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="profile-readonly-note">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/>
                        </svg>
                        Pentru modificarea datelor firmei sau a adresei, contacteaza comisionarul vamal.
                    </div>

                    {/* Date contact - editable */}
                    <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid #f3f4f6' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                            <h3 style={{
                                fontSize: '13px',
                                fontWeight: 600,
                                color: '#6b7280',
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px',
                                margin: 0
                            }}>
                                Date de contact
                            </h3>
                            {!editMode && (
                                <button
                                    className="btn-back"
                                    onClick={() => setEditMode(true)}
                                    style={{ fontSize: '13px' }}
                                >
                                    Editeaza
                                </button>
                            )}
                        </div>

                        {editMode ? (
                            <form onSubmit={handleContactSave}>
                                <div className="form-grid">
                                    <div className="form-field">
                                        <label>Email</label>
                                        <input
                                            type="email"
                                            name="email"
                                            value={contactForm.email}
                                            onChange={handleContactChange}
                                            placeholder="email@exemplu.ro"
                                        />
                                    </div>
                                    <div className="form-field">
                                        <label>Telefon</label>
                                        <input
                                            type="text"
                                            name="phone"
                                            value={contactForm.phone}
                                            onChange={handleContactChange}
                                            placeholder="0740 123 456"
                                        />
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
                                    <button
                                        type="submit"
                                        className="btn-primary"
                                        disabled={savingContact}
                                        style={{ width: 'auto' }}
                                    >
                                        {savingContact ? 'Se salveaza...' : 'Salveaza'}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={handleContactCancel}
                                        disabled={savingContact}
                                        style={{ width: 'auto' }}
                                    >
                                        Anuleaza
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="profile-info-grid">
                                <div className="profile-info-row">
                                    <span className="profile-info-label">Email</span>
                                    <span className={`profile-info-value ${!profile.email ? 'empty' : ''}`}>
                                        {profile.email || 'Nespecificat'}
                                    </span>
                                </div>
                                <div className="profile-info-row">
                                    <span className="profile-info-label">Telefon</span>
                                    <span className={`profile-info-value ${!profile.phone ? 'empty' : ''}`}>
                                        {profile.phone || 'Nespecificat'}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* ADMIN sau user fara UserEntity — nu aratam sectiunea */
                null
            )}

            {/* ============ SECTIUNEA 3: Schimbare parola ============ */}
            <div className="card">
                <div className="profile-section-header">
                    <h2>Schimbare parola</h2>
                    <p>Dupa schimbare vei fi deconectat si va trebui sa te autentifici din nou</p>
                </div>

                <div className="password-rules">
                    <strong>Cerinte parola noua:</strong>
                    <ul>
                        <li>Minim 8 caractere</li>
                        <li>Diferita de parola actuala</li>
                    </ul>
                </div>

                <form onSubmit={handlePasswordSubmit}>
                    <div className="form-grid">
                        <div className="form-field full-width">
                            <label>Parola actuala *</label>
                            <input
                                type="password"
                                name="currentPassword"
                                value={passwordForm.currentPassword}
                                onChange={handlePasswordChange}
                                required
                                autoComplete="current-password"
                            />
                        </div>
                        <div className="form-field">
                            <label>Parola noua *</label>
                            <input
                                type="password"
                                name="newPassword"
                                value={passwordForm.newPassword}
                                onChange={handlePasswordChange}
                                minLength={8}
                                required
                                autoComplete="new-password"
                            />
                        </div>
                        <div className="form-field">
                            <label>Confirma parola noua *</label>
                            <input
                                type="password"
                                name="confirmPassword"
                                value={passwordForm.confirmPassword}
                                onChange={handlePasswordChange}
                                minLength={8}
                                required
                                autoComplete="new-password"
                            />
                            {matchStatus === true && (
                                <div className="password-match-indicator match">
                                    ✓ Parolele coincid
                                </div>
                            )}
                            {matchStatus === false && (
                                <div className="password-match-indicator no-match">
                                    ✗ Parolele nu coincid
                                </div>
                            )}
                        </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={
                                changingPassword ||
                                !passwordForm.currentPassword ||
                                passwordForm.newPassword.length < 8 ||
                                passwordForm.newPassword !== passwordForm.confirmPassword
                            }
                            style={{ width: 'auto' }}
                        >
                            {changingPassword ? 'Se schimba parola...' : 'Schimba parola'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ProfilePage;