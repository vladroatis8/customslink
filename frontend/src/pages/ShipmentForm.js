import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { createShipment, getShipmentById, updateShipment } from '../api/shipments';
import { toast } from 'react-toastify';
import './AdminPages.css';

function ShipmentForm() {
    const navigate = useNavigate();
    const { clientId, shipmentId } = useParams();
    const isEdit = Boolean(shipmentId);

    const [loading, setLoading] = useState(false);

    const [form, setForm] = useState({
        type: 'IMPORT',
        goodsDescription: '',
        tariffCode: '',
        countryOfOrigin: '',
        countryOfDestination: 'România',
        declaredValue: '',
        currency: 'EUR',
        grossWeight: '',
        netWeight: '',
        packagesCount: '',
        transportMode: 'RUTIER',
        transportDocumentRef: '',
        customsOffice: '',
        mrnNumber: '',
        notes: ''
    });

    useEffect(() => {
        if (isEdit) {
            loadShipment();
        }
    }, [shipmentId]);

    const loadShipment = async () => {
        try {
            const data = await getShipmentById(shipmentId);
            setForm({
                type: data.type || 'IMPORT',
                goodsDescription: data.goodsDescription || '',
                tariffCode: data.tariffCode || '',
                countryOfOrigin: data.countryOfOrigin || '',
                countryOfDestination: data.countryOfDestination || 'România',
                declaredValue: data.declaredValue || '',
                currency: data.currency || 'EUR',
                grossWeight: data.grossWeight || '',
                netWeight: data.netWeight || '',
                packagesCount: data.packagesCount || '',
                transportMode: data.transportMode || 'RUTIER',
                transportDocumentRef: data.transportDocumentRef || '',
                customsOffice: data.customsOffice || '',
                mrnNumber: data.mrnNumber || '',
                notes: data.notes || ''
            });
        } catch (error) {
            toast.error('Eroare la încărcarea dosarului');
            navigate(-1);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const payload = {
                ...form,
                clientId: parseInt(clientId),
                declaredValue: form.declaredValue ? parseFloat(form.declaredValue) : null,
                grossWeight: form.grossWeight ? parseFloat(form.grossWeight) : null,
                netWeight: form.netWeight ? parseFloat(form.netWeight) : null,
                packagesCount: form.packagesCount ? parseInt(form.packagesCount) : null
            };

            if (isEdit) {
                await updateShipment(shipmentId, payload);
                toast.success('Dosar actualizat cu succes');
            } else {
                await createShipment(payload);
                toast.success('Dosar creat cu succes');
            }
            navigate(`/dashboard/client/${clientId}`);
        } catch (error) {
            const msg = error.response?.data?.error || 'Eroare la salvare';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">{isEdit ? 'Editare dosar' : 'Dosar nou'}</h1>
                    <p className="page-subtitle">
                        {isEdit ? 'Modifică datele dosarului' : 'Completează datele pentru noul dosar de import/export'}
                    </p>
                </div>
                <button className="btn-back" onClick={() => navigate(-1)}>← Înapoi</button>
            </div>

            <form onSubmit={handleSubmit}>
                {/* Tip operatiune */}
                <div className="card">
                    <h2 className="card-title">Tip operațiune</h2>
                    <div className="form-grid">
                        <div className="form-field">
                            <label>Tip *</label>
                            <select name="type" value={form.type} onChange={handleChange}>
                                <option value="IMPORT">Import</option>
                                <option value="EXPORT">Export</option>
                            </select>
                        </div>
                        <div className="form-field">
                            <label>Birou vamal</label>
                            <input type="text" name="customsOffice" value={form.customsOffice} onChange={handleChange} placeholder="ex: Biroul Vamal Satu Mare" />
                        </div>
                    </div>
                </div>

                {/* Marfa */}
                <div className="card">
                    <h2 className="card-title">Descrierea mărfii</h2>
                    <div className="form-grid">
                        <div className="form-field full-width">
                            <label>Descriere marfă *</label>
                            <textarea
                                name="goodsDescription"
                                value={form.goodsDescription}
                                onChange={handleChange}
                                placeholder="Descrierea detaliată a mărfii..."
                                rows={3}
                                required
                            />
                        </div>
                        <div className="form-field">
                            <label>Cod tarifar TARIC</label>
                            <input type="text" name="tariffCode" value={form.tariffCode} onChange={handleChange} placeholder="ex: 8471.30.00" />
                        </div>
                        <div className="form-field">
                            <label>Țara de origine</label>
                            <input type="text" name="countryOfOrigin" value={form.countryOfOrigin} onChange={handleChange} placeholder="ex: China" />
                        </div>
                        <div className="form-field">
                            <label>Țara de destinație</label>
                            <input type="text" name="countryOfDestination" value={form.countryOfDestination} onChange={handleChange} />
                        </div>
                    </div>
                </div>

                {/* Valoare si greutate */}
                <div className="card">
                    <h2 className="card-title">Valoare și greutate</h2>
                    <div className="form-grid">
                        <div className="form-field">
                            <label>Valoare declarată</label>
                            <input type="number" step="0.01" name="declaredValue" value={form.declaredValue} onChange={handleChange} placeholder="0.00" />
                        </div>
                        <div className="form-field">
                            <label>Monedă</label>
                            <select name="currency" value={form.currency} onChange={handleChange}>
                                <option value="EUR">EUR</option>
                                <option value="USD">USD</option>
                                <option value="RON">RON</option>
                                <option value="GBP">GBP</option>
                            </select>
                        </div>
                        <div className="form-field">
                            <label>Greutate brută (kg)</label>
                            <input type="number" step="0.01" name="grossWeight" value={form.grossWeight} onChange={handleChange} placeholder="0.00" />
                        </div>
                        <div className="form-field">
                            <label>Greutate netă (kg)</label>
                            <input type="number" step="0.01" name="netWeight" value={form.netWeight} onChange={handleChange} placeholder="0.00" />
                        </div>
                        <div className="form-field">
                            <label>Număr colete</label>
                            <input type="number" name="packagesCount" value={form.packagesCount} onChange={handleChange} placeholder="0" />
                        </div>
                    </div>
                </div>

                {/* Transport */}
                <div className="card">
                    <h2 className="card-title">Transport</h2>
                    <div className="form-grid">
                        <div className="form-field">
                            <label>Mod transport</label>
                            <select name="transportMode" value={form.transportMode} onChange={handleChange}>
                                <option value="RUTIER">Rutier</option>
                                <option value="MARITIM">Maritim</option>
                                <option value="AERIAN">Aerian</option>
                                <option value="FEROVIAR">Feroviar</option>
                            </select>
                        </div>
                        <div className="form-field">
                            <label>Ref. document transport (CMR/B/L/AWB)</label>
                            <input type="text" name="transportDocumentRef" value={form.transportDocumentRef} onChange={handleChange} placeholder="ex: CMR-2026-001234" />
                        </div>
                        <div className="form-field">
                            <label>MRN</label>
                            <input type="text" name="mrnNumber" value={form.mrnNumber} onChange={handleChange} placeholder="Se completează după depunere" />
                        </div>
                    </div>
                </div>

                {/* Note */}
                <div className="card">
                    <h2 className="card-title">Note</h2>
                    <div className="form-field full-width">
                        <textarea name="notes" value={form.notes} onChange={handleChange} placeholder="Observații, detalii suplimentare..." rows={3} />
                    </div>
                </div>

                <div className="form-actions">
                    <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>Anulează</button>
                    <button type="submit" className="btn-primary" disabled={loading}>
                        {loading ? 'Se salvează...' : (isEdit ? 'Salvează modificările' : 'Creează dosar')}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default ShipmentForm;
