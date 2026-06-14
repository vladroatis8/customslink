import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllClients } from '../api/users';
import { getAllShipments } from '../api/shipments';
import { useAuth } from '../context/AuthContext';
import './AdminPages.css';
import { getRecentMessages } from '../api/chat';
const STATUS_LABELS = {
    'NOU': { label: 'Nou', color: '#6b7280', bg: '#f3f4f6' },
    'IN_LUCRU': { label: 'În lucru', color: '#1d4ed8', bg: '#dbeafe' },
    'DOCUMENTE_INCOMPLETE': { label: 'Documente incomplete', color: '#b45309', bg: '#fef3c7' },
    'DEPUS': { label: 'Depus', color: '#7c3aed', bg: '#ede9fe' },
    'LIBER_DE_VAMA': { label: 'Liber de vamă', color: '#059669', bg: '#d1fae5' },
    'FINALIZAT': { label: 'Finalizat', color: '#065f46', bg: '#a7f3d0' },
    'ANULAT': { label: 'Anulat', color: '#dc2626', bg: '#fee2e2' }
};

// Cheia in localStorage pentru ID-urile de mesaje deja vazute de admin
const DISMISSED_MSGS_KEY = 'adminDismissedMsgs';

function getDismissedIds() {
    try { return JSON.parse(localStorage.getItem(DISMISSED_MSGS_KEY) || '[]'); }
    catch { return []; }
}

function dismissMessage(id) {
    const ids = getDismissedIds();
    if (!ids.includes(id)) {
        // pastram doar ultimele 500 ca sa nu creasca la nesfarsit
        const next = [...ids, id].slice(-500);
        localStorage.setItem(DISMISSED_MSGS_KEY, JSON.stringify(next));
    }
}

function AdminHome() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState({ clients: 0, shipments: 0, pending: 0, completed: 0 });
    const [newShipments, setNewShipments] = useState([]);
    const [clients, setClients] = useState({});
    const [recentMessages, setRecentMessages] = useState([]);
    const [shipmentMap, setShipmentMap] = useState({});
    useEffect(() => {
    loadStats(); // primul fetch
    const interval = setInterval(loadStats, 60000); 
    return () => clearInterval(interval);
}, []);

    const loadStats = async () => {
    try {
        const [clientsData, shipments, recentMsgs] = await Promise.all([
            getAllClients(),
            getAllShipments(),
            getRecentMessages().catch(() => [])  // tolerant la 403/eroare
        ]);

        const clientMap = {};
        clientsData.forEach(c => {
            clientMap[c.id] = c.companyName || c.fullName || c.username;
        });
        setClients(clientMap);

        const sMap = {};
        shipments.forEach(s => { sMap[s.id] = s; });
        setShipmentMap(sMap);

        setStats({
            clients: clientsData.length,
            shipments: shipments.length,
            pending: shipments.filter(s => ['NOU', 'IN_LUCRU', 'DOCUMENTE_INCOMPLETE'].includes(s.status)).length,
            completed: shipments.filter(s => ['LIBER_DE_VAMA', 'FINALIZAT'].includes(s.status)).length
        });

        const recent = shipments
            .filter(s => s.status === 'NOU')
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setNewShipments(recent);

        // pastram doar mesajele care n-au fost deja vazute (dismissed in localStorage)
        const dismissed = getDismissedIds();
        setRecentMessages(recentMsgs.filter(m => !dismissed.includes(m.id)));
    } catch (error) {
        // silentios
    }
};

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Bun venit, {user?.username}!</h1>
                    <p className="page-subtitle">Panou de administrare CustomsLink</p>
                </div>
            </div>

            {/* Carduri statistici */}
            <div className="stats-grid">
                <div className="stat-card" onClick={() => navigate('/dashboard/clients')}>
                    <div className="stat-icon blue">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/>
                        </svg>
                    </div>
                    <div className="stat-content">
                        <span className="stat-number">{stats.clients}</span>
                        <span className="stat-label">Clienți</span>
                    </div>
                </div>

                <div className="stat-card" onClick={() => navigate('/dashboard/shipments')}>
                    <div className="stat-icon purple">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z"/>
                            <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd"/>
                        </svg>
                    </div>
                    <div className="stat-content">
                        <span className="stat-number">{stats.shipments}</span>
                        <span className="stat-label">Total dosare</span>
                    </div>
                </div>

                <div className="stat-card" onClick={() => navigate('/dashboard/shipments?status=IN_ASTEPTARE')}>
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

                <div className="stat-card" onClick={() => navigate('/dashboard/shipments?status=FINALIZATE')}>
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

            {/* Dosare noi */}
            <div style={{ marginTop: '28px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#111827' }}>
                        Dosare noi ({newShipments.length})
                    </h2>
                    {newShipments.length > 0 && (
                        <button
                            className="btn-back"
                            onClick={() => navigate('/dashboard/shipments')}
                            style={{ fontSize: '13px' }}
                        >
                            Vezi toate dosarele →
                        </button>
                    )}
                </div>

                {newShipments.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: '#6b7280' }}>
                        Niciun dosar nou. Dosarele trimise de clienți vor apărea aici.
                    </div>
                ) : (
                    <div className="card">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>REFERINȚĂ</th>
                                    <th>CLIENT</th>
                                    <th>TIP</th>
                                    <th>DESCRIERE</th>
                                    <th>DATA</th>
                                </tr>
                            </thead>
                            <tbody>
                                {newShipments.map(s => (
                                    <tr
                                        key={s.id}
                                        onClick={() => navigate(`/dashboard/shipment/${s.id}/detail`)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <td>
                                            <span className="ref-badge">{s.referenceNumber}</span>
                                        </td>
                                        <td style={{ fontWeight: 500, color: '#374151' }}>
                                            {clients[s.clientId] || `Client #${s.clientId}`}
                                        </td>
                                        <td>
                                            <span style={{
                                                padding: '2px 10px',
                                                borderRadius: '12px',
                                                fontSize: '12px',
                                                fontWeight: 600,
                                                background: s.type === 'IMPORT' ? '#dbeafe' : '#fef3c7',
                                                color: s.type === 'IMPORT' ? '#1d4ed8' : '#b45309'
                                            }}>
                                                {s.type}
                                            </span>
                                        </td>
                                        <td style={{ color: '#374151' }}>
                                            {s.goodsDescription
                                                ? (s.goodsDescription.length > 50
                                                    ? s.goodsDescription.substring(0, 50) + '...'
                                                    : s.goodsDescription)
                                                : '—'}
                                        </td>
                                        <td style={{ color: '#6b7280', fontSize: '13px' }}>
                                            {s.createdAt ? new Date(s.createdAt).toLocaleDateString('ro-RO') : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
                        {/* Mesaje noi (de la clienti, necitite) */}
            <div style={{ marginTop: '28px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#111827' }}>
                        Mesaje noi ({recentMessages.length})
                    </h2>
                </div>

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
                                {recentMessages.map(m => (
                                    <tr
                                        key={m.id}
                                        onClick={() => {
                                            dismissMessage(m.id);
                                            setRecentMessages(prev => prev.filter(x => x.id !== m.id));
                                            navigate(`/dashboard/shipment/${m.shipmentId}/detail?tab=chat`);
                                        }}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <td>
                                            <span className="ref-badge">
                                                {shipmentMap[m.shipmentId]?.referenceNumber || `Dosar #${m.shipmentId}`}
                                            </span>
                                        </td>
                                        <td style={{ fontWeight: 500, color: '#374151' }}>
                                            {m.senderName}
                                        </td>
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
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

export default AdminHome;
