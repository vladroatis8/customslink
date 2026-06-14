import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getUserByAuthId } from '../api/users';
import { getShipmentsByClient } from '../api/shipments';
import './AdminPages.css';
import { getRecentMessagesForClient } from '../api/chat';

const STATUS_LABELS = {
    'NOU': { label: 'Nou', color: '#6b7280', bg: '#f3f4f6' },
    'IN_LUCRU': { label: 'În lucru', color: '#1d4ed8', bg: '#dbeafe' },
    'DOCUMENTE_INCOMPLETE': { label: 'Documente incomplete', color: '#b45309', bg: '#fef3c7' },
    'DEPUS': { label: 'Depus', color: '#7c3aed', bg: '#ede9fe' },
    'LIBER_DE_VAMA': { label: 'Liber de vamă', color: '#059669', bg: '#d1fae5' },
    'FINALIZAT': { label: 'Finalizat', color: '#065f46', bg: '#a7f3d0' },
    'ANULAT': { label: 'Anulat', color: '#dc2626', bg: '#fee2e2' }
};

function ClientHome() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [clientProfile, setClientProfile] = useState(null);
    const [shipments, setShipments] = useState([]);
    const [loading, setLoading] = useState(true);

    const [shipmentLimit, setShipmentLimit] = useState(5); // 5, 10, 15 sau 'all'
    const [recentMessages, setRecentMessages] = useState([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            // Ia profilul clientului din user-service pe baza authId-ului
            const profile = await getUserByAuthId(user.userId);
            setClientProfile(profile);

            // Ia dosarele clientului
            const shipmentsData = await getShipmentsByClient(profile.id);
            setShipments(shipmentsData);
            const ids = shipmentsData.map(s => s.id);
            if (ids.length > 0) {
                const messages = await getRecentMessagesForClient(ids).catch(() => []);
                setRecentMessages(messages);
            }
        } catch (error) {
            console.error('Eroare la încărcarea datelor:', error);
        } finally {
            setLoading(false);
        }
    };

    const stats = {
        total: shipments.length,
        pending: shipments.filter(s => ['NOU', 'IN_LUCRU', 'DOCUMENTE_INCOMPLETE'].includes(s.status)).length,
        completed: shipments.filter(s => ['LIBER_DE_VAMA', 'FINALIZAT'].includes(s.status)).length
    };

    if (loading) {
        return (
            <div className="page-container">
                <p>Se încarcă...</p>
            </div>
        );
    }

    const sortedShipments = [...shipments].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    const displayedShipments = shipmentLimit === 'all'
        ? sortedShipments
        : sortedShipments.slice(0, shipmentLimit);

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">
                        Bun venit, {clientProfile?.companyName || clientProfile?.username || user?.username}!
                    </h1>
                    <p className="page-subtitle">Dosarele tale de import/export</p>
                </div>
                <button className="btn-add" onClick={() => navigate('/dashboard/shipment/new')}>
                    <svg viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd"/>
                    </svg>
                    Dosar nou
                </button>
            </div>

            {/* Carduri statistici */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-icon purple">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z"/>
                            <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd"/>
                        </svg>
                    </div>
                    <div className="stat-content">
                        <span className="stat-number">{stats.total}</span>
                        <span className="stat-label">Total dosare</span>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon amber">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
                        </svg>
                    </div>
                    <div className="stat-content">
                        <span className="stat-number">{stats.pending}</span>
                        <span className="stat-label">În așteptare</span>
                    </div>
                </div>

                <div className="stat-card">
                    <div className="stat-icon green">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                        </svg>
                    </div>
                    <div className="stat-content">
                        <span className="stat-number">{stats.completed}</span>
                        <span className="stat-label">Finalizate</span>
                    </div>
                </div>
            </div>

            {/* Lista dosarelor */}
            {shipments.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
                    <div style={{ fontSize: '48px', marginBottom: '16px', opacity: 0.3 }}>📁</div>
                    <h3 style={{ margin: '0 0 8px 0', color: '#374151' }}>Niciun dosar</h3>
                    <p style={{ color: '#6b7280', margin: '0 0 24px 0' }}>
                        Creează primul tău dosar de import/export
                    </p>
                    <button className="btn-primary" onClick={() => navigate('/dashboard/shipment/new')}>
                        + Dosar nou
                    </button>
                </div>
            ) : (
                <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 16px', borderBottom: '1px solid #e5e7eb' }}>
                        <label style={{ fontSize: '13px', color: '#6b7280', marginRight: '8px' }}>
                            Afiseaza:
                        </label>
                        <select
                            value={shipmentLimit}
                            onChange={(e) => {
                                const v = e.target.value;
                                setShipmentLimit(v === 'all' ? 'all' : parseInt(v));
                            }}
                            style={{ padding: '4px 8px', border: '1px solid #d1d5db', borderRadius: '4px', fontSize: '13px' }}
                        >
                            <option value={5}>Ultimele 5</option>
                            <option value={10}>Ultimele 10</option>
                            <option value={15}>Ultimele 15</option>
                            <option value="all">Toate</option>
                        </select>
                    </div>
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>REFERINȚĂ</th>
                                <th>TIP</th>
                                <th>DESCRIERE MARFĂ</th>
                                <th>STATUS</th>
                                <th>DATA</th>
                            </tr>
                        </thead>
                        <tbody>
                            {displayedShipments.map(shipment => {
                                const statusInfo = STATUS_LABELS[shipment.status] || { label: shipment.status, color: '#6b7280', bg: '#f3f4f6' };
                                return (
                                    <tr key={shipment.id}
                                        onClick={() => navigate(`/dashboard/shipment/${shipment.id}/detail`)}
                                        style={{ cursor: 'pointer' }}>
                                        <td>
                                            <strong>{shipment.referenceNumber}</strong>
                                        </td>
                                        <td>
                                            <span style={{
                                                padding: '2px 10px',
                                                borderRadius: '12px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background: shipment.type === 'IMPORT' ? '#dbeafe' : '#fef3c7',
                                                color: shipment.type === 'IMPORT' ? '#1d4ed8' : '#b45309'
                                            }}>
                                                {shipment.type}
                                            </span>
                                        </td>
                                        <td>{shipment.goodsDescription || '—'}</td>
                                        <td>
                                            <span style={{
                                                padding: '2px 10px',
                                                borderRadius: '12px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background: statusInfo.bg,
                                                color: statusInfo.color
                                            }}>
                                                {statusInfo.label}
                                            </span>
                                        </td>
                                        <td style={{ color: '#6b7280', fontSize: '13px' }}>
                                            {new Date(shipment.createdAt).toLocaleDateString('ro-RO')}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
            {/* Mesaje noi de la admin */}
                <div style={{ marginTop: '28px' }}>
                    <h2 style={{ margin: 0, marginBottom: '16px', fontSize: '18px', fontWeight: 600, color: '#111827' }}>
                        Mesaje noi ({recentMessages.length})
                    </h2>

                    {recentMessages.length === 0 ? (
                        <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: '#6b7280' }}>
                            Niciun mesaj nou.
                        </div>
                    ) : (
                        <div className="card">
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>DOSAR</th>
                                        <th>EXPEDITOR</th>
                                        <th>MESAJ</th>
                                        <th>DATA</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentMessages.map(m => {
                                        const shipment = shipments.find(s => s.id === m.shipmentId);
                                        return (
                                            <tr
                                                key={m.id}
                                                onClick={() => {
                                                    setRecentMessages(prev => prev.filter(x => x.id !== m.id));
                                                    navigate(`/dashboard/shipment/${m.shipmentId}/detail?tab=chat`);
                                                }}
                                                style={{ cursor: 'pointer' }}
                                            >
                                                <td><strong>{shipment?.referenceNumber || `Dosar #${m.shipmentId}`}</strong></td>
                                                <td style={{ fontWeight: 500, color: '#374151' }}>{m.senderName}</td>
                                                <td style={{ color: '#374151' }}>
                                                    {m.content.length > 60 ? m.content.substring(0, 60) + '...' : m.content}
                                                </td>
                                                <td style={{ color: '#6b7280', fontSize: '13px' }}>
                                                    {new Date(m.createdAt).toLocaleString('ro-RO', {
                                                        day: '2-digit', month: '2-digit',
                                                        hour: '2-digit', minute: '2-digit'
                                                    })}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
        </div>
    );
}

export default ClientHome;
