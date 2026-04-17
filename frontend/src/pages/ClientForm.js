import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createUser, getUserById, updateUser } from '../api/users';
import { registerUser } from '../api/auth';
import { toast } from 'react-toastify';
import './AdminPages.css';

function ClientForm() {
    const navigate = useNavigate();
    const { id } = useParams(); // daca avem id, e editare; daca nu, e creare
    const isEdit = Boolean(id);

    const [loading, setLoading] = useState(false);
    const [qrData, setQrData] = useState(null); // QR code primit dupa creare cont

    const [form, setForm] = useState({
        username: '',
        password: '',
        clientType: 'COMPANY',
        companyName: '',
        cui: '',
        regCom: '',
        fullName: '',
        email: '',
        phone: '',
        address: '',
        city: '',
        county: '',
        country: 'România',
        eoriNumber: '',
        notes: ''
    });

    // Daca e editare, incarca datele clientului
    useEffect(() => {
        if (isEdit) {
            loadClient();
        }
    }, [id]);

    const loadClient = async () => {
        try {
            const data = await getUserById(id);
            setForm({
                username: data.username || '',
                password: '', // nu afisam parola
                clientType: data.clientType || 'COMPANY',
                companyName: data.companyName || '',
                cui: data.cui || '',
                regCom: data.regCom || '',
                fullName: data.fullName || '',
                email: data.email || '',
                phone: data.phone || '',
                address: data.address || '',
                city: data.city || '',
                county: data.county || '',
                country: data.country || 'România',
                eoriNumber: data.eoriNumber || '',
                notes: data.notes || ''
            });
        } catch (error) {
            toast.error('Eroare la încărcarea datelor clientului');
            navigate('/dashboard/clients');
        }
    };

    // Actualizeaza un camp din formular
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            if (isEdit) {
                // EDITARE - doar update in user-service
                await updateUser(id, { ...form, role: 'CLIENT' });
                toast.success('Client actualizat cu succes');
                navigate(`/dashboard/client/${id}`);
            } else {
                // CREARE - mai intai cream contul in auth-service, apoi profilul in user-service

                // 1. Cream contul de autentificare
                const authResponse = await registerUser(form.username, form.password, 'CLIENT');

                // 2. Cream profilul in user-service cu authId-ul primit
                await createUser({
                    ...form,
                    role: 'CLIENT',
                    authId: authResponse.id
                });

                // 3. Salvam QR code-ul pentru afisare
                setQrData({
                    qrCodeUri: authResponse.qrCodeUri,
                    totpSecret: authResponse.totpSecret,
                    username: form.username
                });

                toast.success('Client creat cu succes!');
            }
        } catch (error) {
            const msg = error.response?.data?.error || error.response?.data || 'Eroare la salvare';
            toast.error(typeof msg === 'string' ? msg : 'Eroare la salvare');
        } finally {
            setLoading(false);
        }
    };

    // Daca tocmai am creat clientul, afisam QR code-ul
    if (qrData) {
        return (
            <div className="page-container">
                <div className="page-header">
                    <div>
                        <h1 className="page-title">Client creat cu succes</h1>
                        <p className="page-subtitle">
                            Transmite clientului datele de autentificare și QR code-ul
                        </p>
                    </div>
                </div>

                <div className="card">
                    <div className="qr-result">
                        <div className="qr-result-info">
                            <h3>Datele contului pentru {qrData.username}</h3>
                            <div className="info-row">
                                <span className="info-label">Username:</span>
                                <span className="info-value">{qrData.username}</span>
                            </div>
                            <div className="info-row">
                                <span className="info-label">Secret MFA:</span>
                                <code className="info-code">{qrData.totpSecret}</code>
                            </div>
                            <p className="qr-instructions">
                                Clientul trebuie să scaneze QR code-ul cu Microsoft Authenticator
                                la prima autentificare. Alternativ, poate introduce manual secretul de mai sus.
                            </p>
                        </div>
                    </div>

                    <div className="form-actions">
                        <button className="btn-primary" onClick={() => navigate('/dashboard/clients')}>
                            Înapoi la lista de clienți
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">{isEdit ? 'Editare client' : 'Client nou'}</h1>
                    <p className="page-subtitle">
                        {isEdit ? 'Modifică datele clientului' : 'Completează datele pentru noul client'}
                    </p>
                </div>
                <button className="btn-back" onClick={() => navigate(-1)}>
                    ← Înapoi
                </button>
            </div>

            <form onSubmit={handleSubmit}>
                {/* Cont autentificare - doar la creare */}
                {!isEdit && (
                    <div className="card">
                        <h2 className="card-title">Cont de autentificare</h2>
                        <div className="form-grid">
                            <div className="form-field">
                                <label>Username *</label>
                                <input
                                    type="text"
                                    name="username"
                                    value={form.username}
                                    onChange={handleChange}
                                    placeholder="ex: firma_srl"
                                    required
                                />
                            </div>
                            <div className="form-field">
                                <label>Parolă *</label>
                                <input
                                    type="password"
                                    name="password"
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="Minim 6 caractere"
                                    required
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Date firma */}
                <div className="card">
                    <h2 className="card-title">Date firmă / persoană</h2>
                    <div className="form-grid">
                        <div className="form-field">
                            <label>Tip client</label>
                            <select name="clientType" value={form.clientType} onChange={handleChange}>
                                <option value="COMPANY">Persoană juridică</option>
                                <option value="INDIVIDUAL">Persoană fizică</option>
                            </select>
                        </div>

                        {form.clientType === 'COMPANY' && (
                            <>
                                <div className="form-field">
                                    <label>Denumire firmă *</label>
                                    <input
                                        type="text"
                                        name="companyName"
                                        value={form.companyName}
                                        onChange={handleChange}
                                        placeholder="ex: SC Exemplu SRL"
                                        required
                                    />
                                </div>
                                <div className="form-field">
                                    <label>CUI</label>
                                    <input
                                        type="text"
                                        name="cui"
                                        value={form.cui}
                                        onChange={handleChange}
                                        placeholder="ex: RO12345678"
                                    />
                                </div>
                                <div className="form-field">
                                    <label>Nr. Reg. Comerțului</label>
                                    <input
                                        type="text"
                                        name="regCom"
                                        value={form.regCom}
                                        onChange={handleChange}
                                        placeholder="ex: J12/345/2020"
                                    />
                                </div>
                            </>
                        )}

                        <div className="form-field">
                            <label>Nume complet (contact)</label>
                            <input
                                type="text"
                                name="fullName"
                                value={form.fullName}
                                onChange={handleChange}
                                placeholder="ex: Ion Popescu"
                            />
                        </div>
                        <div className="form-field">
                            <label>Nr. EORI</label>
                            <input
                                type="text"
                                name="eoriNumber"
                                value={form.eoriNumber}
                                onChange={handleChange}
                                placeholder="ex: RO12345678"
                            />
                        </div>
                    </div>
                </div>

                {/* Contact */}
                <div className="card">
                    <h2 className="card-title">Date de contact</h2>
                    <div className="form-grid">
                        <div className="form-field">
                            <label>Email</label>
                            <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="email@exemplu.ro" />
                        </div>
                        <div className="form-field">
                            <label>Telefon</label>
                            <input type="text" name="phone" value={form.phone} onChange={handleChange} placeholder="0740 123 456" />
                        </div>
                        <div className="form-field full-width">
                            <label>Adresă</label>
                            <input type="text" name="address" value={form.address} onChange={handleChange} placeholder="Strada, nr." />
                        </div>
                        <div className="form-field">
                            <label>Localitate</label>
                            <input type="text" name="city" value={form.city} onChange={handleChange} placeholder="ex: Cluj-Napoca" />
                        </div>
                        <div className="form-field">
                            <label>Județ</label>
                            <input type="text" name="county" value={form.county} onChange={handleChange} placeholder="ex: Cluj" />
                        </div>
                        <div className="form-field">
                            <label>Țară</label>
                            <input type="text" name="country" value={form.country} onChange={handleChange} />
                        </div>
                    </div>
                </div>

                {/* Note */}
                <div className="card">
                    <h2 className="card-title">Note interne</h2>
                    <div className="form-field full-width">
                        <textarea
                            name="notes"
                            value={form.notes}
                            onChange={handleChange}
                            placeholder="Note vizibile doar pentru comisionar..."
                            rows={4}
                        />
                    </div>
                </div>

                {/* Butoane */}
                <div className="form-actions">
                    <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
                        Anulează
                    </button>
                    <button type="submit" className="btn-primary" disabled={loading}>
                        {loading ? 'Se salvează...' : (isEdit ? 'Salvează modificările' : 'Creează client')}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default ClientForm;
