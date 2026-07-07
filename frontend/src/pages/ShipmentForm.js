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
        notes: ''
    });

    useEffect(() => {
        if (isEdit) loadShipment();
    }, [shipmentId]);

    const loadShipment = async () => {
        try {
            const data = await getShipmentById(shipmentId);
            setForm({
                type: data.type || 'IMPORT',
                goodsDescription: data.goodsDescription || '',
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
            const payload = { ...form, clientId: parseInt(clientId) };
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
                    </div>
                </div>

                <div className="card">
                    <h2 className="card-title">Descrierea mărfii</h2>
                    <div className="form-grid">
                        <div className="form-field full-width">
                            <label>Descriere marfă *</label>
                            <textarea
                                name="goodsDescription"
                                value={form.goodsDescription}
                                onChange={handleChange}
                                placeholder="Descrierea mărfii (titlul dosarului)..."
                                rows={3}
                                required
                            />
                        </div>
                    </div>
                </div>

                <div className="card">
                    <h2 className="card-title">Note</h2>
                    <div className="form-field full-width">
                        <textarea name="notes" value={form.notes} onChange={handleChange}
                            placeholder="Observații, detalii suplimentare..." rows={3} />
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