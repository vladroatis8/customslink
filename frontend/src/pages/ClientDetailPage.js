import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getUserById } from '../api/users';
import { getShipmentsByClient, deleteShipment, updateShipmentStatus } from '../api/shipments';
import { toast } from 'react-toastify';
import './AdminPages.css';

const STATUS_LABELS = {
    'NOU': { label: 'Nou', color: '#6b7280', bg: '#f3f4f6' },
    'IN_LUCRU': { label: 'În lucru', color: '#1d4ed8', bg: '#dbeafe' },
    'DOCUMENTE_INCOMPLETE': { label: 'Documente incomplete', color: '#b45309', bg: '#fef3c7' },
    'DEPUS': { label: 'Depus', color: '#7c3aed', bg: '#ede9fe' },
    'LIBER_DE_VAMA': { label: 'Liber de vamă', color: '#059669', bg: '#d1fae5' },
    'FINALIZAT': { label: 'Finalizat', color: '#065f46', bg: '#a7f3d0' },
    'ANULAT': { label: 'Anulat', color: '#dc2626', bg: '#fee2e2' }
};

// Oglinda functiei de tranzitie δ din backend (ShipmentService.TRANZITII).
// Dropdown-ul ofera doar starile-succesor valide, ca sa nu propuna tranzitii
// pe care serverul le respinge oricum.
const TRANZITII = {
    'NOU': ['IN_LUCRU', 'ANULAT'],
    'IN_LUCRU': ['DOCUMENTE_INCOMPLETE', 'DEPUS', 'ANULAT'],
    'DOCUMENTE_INCOMPLETE': ['IN_LUCRU', 'ANULAT'],
    'DEPUS': ['LIBER_DE_VAMA', 'ANULAT'],
    'LIBER_DE_VAMA': ['FINALIZAT', 'ANULAT'],
    'FINALIZAT': [],
    'ANULAT': []
};

// Tranzitii dirijate de documente: au preconditie de date si se fac DOAR prin
// fluxul dedicat (LRN -> DEPUS, MRN -> LIBER_DE_VAMA, document final -> FINALIZAT).
// Nu le oferim in dropdown-ul de status manual.
const DOAR_PRIN_FLUX = ['DEPUS', 'LIBER_DE_VAMA', 'FINALIZAT'];

function ClientDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [client, setClient] = useState(null);
    const [shipments, setShipments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('shipments');

    useEffect(() => {
        loadData();
    }, [id]);

    const loadData = async () => {
        try {
            setLoading(true);
            const [clientData, shipmentsData] = await Promise.all([
                getUserById(id),
                getShipmentsByClient(id)
            ]);
            setClient(clientData);
            setShipments(shipmentsData);
        } catch (error) {
            toast.error('Eroare la încărcarea datelor');
            navigate('/dashboard/clients');
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteShipment = async (shipmentId, ref) => {
        if (window.confirm(`Ștergi dosarul ${ref}?`)) {
            try {
                await deleteShipment(shipmentId);
                toast.success('Dosar șters');
                loadData();
            } catch (error) {
                toast.error('Eroare la ștergere');
            }
        }
    };

    const handleStatusChange = async (shipmentId, newStatus) => {
        try {
            await updateShipmentStatus(shipmentId, newStatus);
            toast.success('Status actualizat');
            loadData();
        } catch (error) {
            toast.error('Eroare la actualizarea statusului');
        }
    };

    if (loading) return <div className="page-container"><div className="loading-state">Se încarcă...</div></div>;
    if (!client) return null;

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <button className="btn-back-small" onClick={() => navigate('/dashboard/clients')}>
                        ← Clienți
                    </button>
                    <h1 className="page-title">{client.companyName || client.fullName || client.username}</h1>
                    <p className="page-subtitle">
                        {client.clientType === 'COMPANY' ? 'Persoană juridică' : 'Persoană fizică'}
                        {client.cui && ` • CUI: ${client.cui}`}
                    </p>
                </div>
                <div className="header-actions">
                    <button className="btn-secondary" onClick={() => navigate(`/dashboard/clients/edit/${client.id}`)}>
                        Editează client
                    </button>
                </div>
            </div>

            {/* Tab-uri */}
            <div className="tabs">
                <button
                    className={`tab ${activeTab === 'shipments' ? 'active' : ''}`}
                    onClick={() => setActiveTab('shipments')}
                >
                    Dosare ({shipments.length})
                </button>
                <button
                    className={`tab ${activeTab === 'profile' ? 'active' : ''}`}
                    onClick={() => setActiveTab('profile')}
                >
                    Profil client
                </button>
            </div>

            {/* TAB: Dosare */}
            {activeTab === 'shipments' && (
                <>
                    <h2 className="section-title" style={{ marginBottom: '16px' }}>Dosare import/export</h2>


                    {shipments.length === 0 ? (
                        <div className="empty-state">
                            <svg viewBox="0 0 20 20" fill="currentColor">
                                <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z"/>
                                <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd"/>
                            </svg>
                            <h3>Niciun dosar</h3>
                            <p>Creează primul dosar pentru acest client</p>
                        </div>
                    ) : (
                        <div className="table-container">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>Referință</th>
                                        <th>Tip</th>
                                        <th>Descriere marfă</th>
                                        <th>Status</th>
                                        <th>Dată creare</th>
                                        <th>Acțiuni</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {shipments.map((s) => {
                                        const statusInfo = STATUS_LABELS[s.status] || STATUS_LABELS['NOU'];
                                        return (
                                           <tr key={s.id} onClick={() => navigate(`/dashboard/shipment/${s.id}/detail`)} style={{ cursor: 'pointer' }}>
                                                <td>
                                                    <span className="ref-badge">{s.referenceNumber}</span>
                                                </td>
                                                <td>
                                                    <span className={`type-badge ${s.type?.toLowerCase()}`}>
                                                        {s.type}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div className="cell-primary">
                                                        {s.goodsDescription
                                                            ? (s.goodsDescription.length > 50
                                                                ? s.goodsDescription.substring(0, 50) + '...'
                                                                : s.goodsDescription)
                                                            : '—'}
                                                    </div>
                                                    {s.tariffCode && (
                                                        <div className="cell-secondary">Cod TARIC: {s.tariffCode}</div>
                                                    )}
                                                </td>
                                                <td>
                                                    <select
                                                        className="status-select"
                                                        value={s.status}
                                                        onChange={(e) => handleStatusChange(s.id, e.target.value)}
                                                        style={{ color: statusInfo.color, background: statusInfo.bg }}
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        {[s.status, ...(TRANZITII[s.status] || []).filter(st => !DOAR_PRIN_FLUX.includes(st))].map(st => (
                                                            <option key={st} value={st}>{STATUS_LABELS[st].label}</option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td>
                                                    <div className="cell-secondary">
                                                        {s.createdAt ? new Date(s.createdAt).toLocaleDateString('ro-RO') : '—'}
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="action-buttons">
                    
                                                        <button
                                                            className="btn-icon delete"
                                                            title="Șterge"
                                                            onClick={() => handleDeleteShipment(s.id, s.referenceNumber)}
                                                        >
                                                            <svg viewBox="0 0 20 20" fill="currentColor">
                                                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}

            {/* TAB: Profil */}
            {activeTab === 'profile' && (
                <div className="card">
                    <div className="profile-grid">
                        <div className="profile-section">
                            <h3>Informații firmă</h3>
                            <div className="profile-row"><span>Denumire:</span><span>{client.companyName || '—'}</span></div>
                            <div className="profile-row"><span>CUI:</span><span>{client.cui || '—'}</span></div>
                            <div className="profile-row"><span>Reg. Com.:</span><span>{client.regCom || '—'}</span></div>
                            <div className="profile-row"><span>EORI:</span><span>{client.eoriNumber || '—'}</span></div>
                        </div>
                        <div className="profile-section">
                            <h3>Contact</h3>
                            <div className="profile-row"><span>Persoană:</span><span>{client.fullName || '—'}</span></div>
                            <div className="profile-row"><span>Email:</span><span>{client.email || '—'}</span></div>
                            <div className="profile-row"><span>Telefon:</span><span>{client.phone || '—'}</span></div>
                        </div>
                        <div className="profile-section">
                            <h3>Adresă</h3>
                            <div className="profile-row"><span>Adresă:</span><span>{client.address || '—'}</span></div>
                            <div className="profile-row"><span>Localitate:</span><span>{client.city || '—'}</span></div>
                            <div className="profile-row"><span>Județ:</span><span>{client.county || '—'}</span></div>
                            <div className="profile-row"><span>Țară:</span><span>{client.country || '—'}</span></div>
                        </div>
                        {client.notes && (
                            <div className="profile-section full-width">
                                <h3>Note interne</h3>
                                <p className="notes-text">{client.notes}</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default ClientDetailPage;
