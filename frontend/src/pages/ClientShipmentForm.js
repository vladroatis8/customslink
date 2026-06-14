import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getUserByAuthId } from '../api/users';
import { createShipment } from '../api/shipments';
import { uploadDocuments, analyzeShipment } from '../api/documents';
import { toast } from 'react-toastify';
import './AdminPages.css';

/**
 * Formular simplificat pentru client — creează dosar și uploadează documente.
 * Fluxul:
 * 1. Clientul alege IMPORT/EXPORT, scrie titlu + notă, atașează fișiere
 * 2. La submit: se creează dosarul → se uploadează documentele → analiza AI pornește în background
 * 3. Admin-ul vede dosarul cu status "NOU" pe dashboard
 */
function ClientShipmentForm() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        type: 'IMPORT',
        title: '',
        notes: ''
    });
    const [files, setFiles] = useState([]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleFileChange = (e) => {
        const newFiles = Array.from(e.target.files);
        setFiles(prev => [...prev, ...newFiles]);
    };

    const removeFile = (index) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (files.length === 0) {
            toast.error('Atașează cel puțin un document');
            return;
        }

        // Toate fișierele împreună trebuie să fie sub 70 MB
        // (limita request-ului unic către Gemini la analiză).
        const MAX_TOTAL_BYTES = 70 * 1024 * 1024;
        const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
        if (totalBytes > MAX_TOTAL_BYTES) {
            toast.error(
                `Documentele depășesc 70 MB în total (${(totalBytes / (1024 * 1024)).toFixed(1)} MB). ` +
                `Elimină câteva fișiere și încearcă din nou.`
            );
            return;
        }

        setLoading(true);

        try {
            // 1. Ia profilul clientului (pentru clientId din user-service)
            const profile = await getUserByAuthId(user.userId);

            // 2. Creează dosarul în shipment-service
            const shipment = await createShipment({
                clientId: profile.id,
                type: form.type,
                goodsDescription: form.title,
                notes: form.notes
            });

            // 3. Uploadează fiecare fișier în document-service
            await uploadDocuments(shipment.id, files, form.type);

            // 4. Lansează analiza AI în background (nu așteptăm răspunsul)
            analyzeShipment(shipment.id).catch(err =>
                console.warn('Analiza AI va fi reîncercată:', err.message)
            );

            toast.success('Dosarul a fost trimis cu succes!');
            navigate('/dashboard');

        } catch (error) {
            console.error('Eroare:', error);
            const msg = error.response?.data?.error || error.response?.data?.message || 'Eroare la trimiterea dosarului';
            toast.error(typeof msg === 'string' ? msg : 'Eroare la trimitere');
        } finally {
            setLoading(false);
        }
    };

    // Formatul citibil pentru dimensiunea fișierului
    const formatSize = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    // Iconița pentru tipul de fișier
    const fileIcon = (name) => {
        if (name.endsWith('.pdf')) return '📄';
        if (name.match(/\.(jpg|jpeg|png|tiff|bmp|webp)$/i)) return '🖼️';
        return '📎';
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Dosar nou</h1>
                    <p className="page-subtitle">
                        Selectează tipul, adaugă documentele și trimite dosarul către comisionar
                    </p>
                </div>
                <button className="btn-back" onClick={() => navigate(-1)}>← Înapoi</button>
            </div>

            <form onSubmit={handleSubmit}>
                {/* Tip operațiune */}
                <div className="card">
                    <h2 className="card-title">Tip operațiune</h2>
                    <div className="form-grid">
                        <div className="form-field">
                            <label>Tip dosar *</label>
                            <select name="type" value={form.type} onChange={handleChange}>
                                <option value="IMPORT">Import</option>
                                <option value="EXPORT">Export</option>
                            </select>
                        </div>
                        <div className="form-field">
                            <label>Titlu / descriere scurtă *</label>
                            <input
                                type="text"
                                name="title"
                                value={form.title}
                                onChange={handleChange}
                                placeholder="ex: Piese auto din Germania, Textile din Turcia..."
                                required
                            />
                        </div>
                    </div>
                </div>

                {/* Upload documente */}
                <div className="card">
                    <h2 className="card-title">Documente</h2>
                    <p style={{ color: '#6b7280', fontSize: '13px', margin: '0 0 16px 0' }}>
                        Atașează facturile, CMR-ul, packing list, certificate de origine, și orice alt document relevant.
                        Acceptă PDF, JPG, PNG.
                    </p>

                    {/* Zona de upload */}
                    <label
                        className="upload-zone"
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '40px 20px',
                            border: '2px dashed #d1d5db',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                            background: '#fafafa',
                            marginBottom: '16px'
                        }}
                        onMouseOver={(e) => {
                            e.currentTarget.style.borderColor = '#1e40af';
                            e.currentTarget.style.background = '#f0f4ff';
                        }}
                        onMouseOut={(e) => {
                            e.currentTarget.style.borderColor = '#d1d5db';
                            e.currentTarget.style.background = '#fafafa';
                        }}
                    >
                        <span style={{ fontSize: '32px', marginBottom: '8px' }}>📎</span>
                        <span style={{ fontWeight: 600, color: '#1e40af' }}>Click pentru a adăuga fișiere</span>
                        <span style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
                            max 70 MB in total
                        </span>
                        <input
                            type="file"
                            multiple
                            accept=".pdf,.jpg,.jpeg,.png,.tiff,.tif,.bmp,.webp"
                            onChange={handleFileChange}
                            style={{ display: 'none' }}
                        />
                    </label>

                    {/* Lista fișierelor atașate */}
                    {files.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {files.map((file, index) => (
                                <div key={index} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '10px 14px',
                                    background: '#f9fafb',
                                    borderRadius: '8px',
                                    border: '1px solid #e5e7eb'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <span style={{ fontSize: '20px' }}>{fileIcon(file.name)}</span>
                                        <div>
                                            <div style={{ fontWeight: 500, fontSize: '14px', color: '#111827' }}>
                                                {file.name}
                                            </div>
                                            <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                                                {formatSize(file.size)}
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeFile(index)}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#dc2626',
                                            cursor: 'pointer',
                                            fontSize: '18px',
                                            padding: '4px'
                                        }}
                                        title="Șterge fișierul"
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                            <div style={{ fontSize: '13px', color: '#6b7280', marginTop: '4px' }}>
                                {files.length} {files.length === 1 ? 'fișier' : 'fișiere'} atașate
                            </div>
                        </div>
                    )}
                </div>

                {/* Notă / mesaj */}
                <div className="card">
                    <h2 className="card-title">Mesaj pentru comisionar</h2>
                    <div className="form-field full-width">
                        <textarea
                            name="notes"
                            value={form.notes}
                            onChange={handleChange}
                            placeholder="Scrie un mesaj sau observații pentru comisionarul vamal..."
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
                        {loading ? 'Se trimite dosarul...' : 'Trimite dosar'}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default ClientShipmentForm;