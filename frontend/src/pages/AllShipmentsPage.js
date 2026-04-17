import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllShipments } from '../api/shipments';
import { getAllClients } from '../api/users';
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

function AllShipmentsPage() {
    const navigate = useNavigate();
    const [shipments, setShipments] = useState([]);
    const [clients, setClients] = useState({});
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('ALL');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [shipmentsData, clientsData] = await Promise.all([
                getAllShipments(),
                getAllClients()
            ]);

            // Creează un map clientId → nume pentru afișare rapidă
            const clientMap = {};
            clientsData.forEach(c => {
                clientMap[c.id] = c.companyName || c.fullName || c.username;
            });

            setShipments(shipmentsData);
            setClients(clientMap);
        } catch (error) {
            toast.error('Eroare la încărcarea dosarelor');
        } finally {
            setLoading(false);
        }
    };

    const filtered = filter === 'ALL'
        ? shipments
        : shipments.filter(s => s.status === filter);

    if (loading) return <div className="page-container"><p>Se încarcă...</p></div>;

    return (
        <div className="page-container">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Toate dosarele</h1>
                    <p className="page-subtitle">{shipments.length} dosare de la {Object.keys(clients).length} clienți</p>
                </div>
            </div>

            {/* Filtre rapide */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
                {[
                    { key: 'ALL', label: 'Toate', count: shipments.length },
                    { key: 'NOU', label: 'Noi', count: shipments.filter(s => s.status === 'NOU').length },
                    { key: 'IN_LUCRU', label: 'În lucru', count: shipments.filter(s => s.status === 'IN_LUCRU').length },
                    { key: 'DOCUMENTE_INCOMPLETE', label: 'Doc. incomplete', count: shipments.filter(s => s.status === 'DOCUMENTE_INCOMPLETE').length },
                    { key: 'DEPUS', label: 'Depuse', count: shipments.filter(s => s.status === 'DEPUS').length },
                    { key: 'FINALIZAT', label: 'Finalizate', count: shipments.filter(s => s.status === 'FINALIZAT').length },
                ].map(f => (
                    <button
                        key={f.key}
                        onClick={() => setFilter(f.key)}
                        style={{
                            padding: '6px 14px',
                            borderRadius: '20px',
                            border: filter === f.key ? '2px solid #1e40af' : '1px solid #e5e7eb',
                            background: filter === f.key ? '#dbeafe' : '#fff',
                            color: filter === f.key ? '#1e40af' : '#6b7280',
                            fontWeight: filter === f.key ? 600 : 400,
                            fontSize: '13px',
                            cursor: 'pointer',
                            fontFamily: "'DM Sans', sans-serif"
                        }}
                    >
                        {f.label} ({f.count})
                    </button>
                ))}
            </div>

            {/* Tabel dosare */}
            {filtered.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '40px 20px', color: '#6b7280' }}>
                    Niciun dosar {filter !== 'ALL' ? 'cu acest status' : ''}.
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
                                <th>STATUS</th>
                                <th>DATA</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(s => {
                                const statusInfo = STATUS_LABELS[s.status] || STATUS_LABELS['NOU'];
                                return (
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
                                                ? (s.goodsDescription.length > 40
                                                    ? s.goodsDescription.substring(0, 40) + '...'
                                                    : s.goodsDescription)
                                                : '—'}
                                        </td>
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
                                            {s.createdAt ? new Date(s.createdAt).toLocaleDateString('ro-RO') : '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default AllShipmentsPage;
