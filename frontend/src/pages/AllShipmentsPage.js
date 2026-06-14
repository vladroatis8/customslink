import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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

// Filtre de grup — un singur tab care prinde mai multe status-uri
const STATUS_GROUPS = {
    'IN_ASTEPTARE': ['NOU', 'IN_LUCRU', 'DOCUMENTE_INCOMPLETE'],
    'FINALIZATE': ['LIBER_DE_VAMA', 'FINALIZAT']
};

const matchesFilter = (shipment, filter) => {
    if (filter === 'ALL') return true;
    const group = STATUS_GROUPS[filter];
    if (group) return group.includes(shipment.status);
    return shipment.status === filter;
};

function AllShipmentsPage() {
    const navigate = useNavigate();
    const [shipments, setShipments] = useState([]);
    const [clients, setClients] = useState({});
    const [loading, setLoading] = useState(true);
    const [searchParams] = useSearchParams();
    const [filter, setFilter] = useState(searchParams.get('status') || 'ALL');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [searchText, setSearchText] = useState('');
    const [selectedClient, setSelectedClient] = useState('ALL');
    const [selectedType, setSelectedType] = useState('ALL');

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

    const filtered = shipments.filter(s => {
        if (!matchesFilter(s, filter)) return false;
        if (dateFrom && new Date(s.createdAt) < new Date(dateFrom)) return false;
        if (dateTo && new Date(s.createdAt) > new Date(dateTo + 'T23:59:59')) return false;
        if (searchText) {
            const q = searchText.toLowerCase();
            const ref = (s.referenceNumber || '').toLowerCase();
            const desc = (s.goodsDescription || '').toLowerCase();
            if (!ref.includes(q) && !desc.includes(q)) return false;
        }
        if (selectedClient !== 'ALL' && String(s.clientId) !== selectedClient) return false;
        if (selectedType !== 'ALL' && s.type !== selectedType) return false;
        return true;
    });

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
                    { key: 'ALL', label: 'Toate' },
                    { key: 'NOU', label: 'Noi' },
                    { key: 'IN_LUCRU', label: 'În lucru' },
                    { key: 'DOCUMENTE_INCOMPLETE', label: 'Doc. incomplete' },
                    { key: 'IN_ASTEPTARE', label: 'În așteptare' },
                    { key: 'DEPUS', label: 'Depuse' },
                    { key: 'FINALIZATE', label: 'Finalizate' },
                ].map(f => ({
                    ...f,
                    count: shipments.filter(s => matchesFilter(s, f.key)).length
                })).map(f => (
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

            {/* Filtre suplimentare — data, client, tip, cautare */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '20px', padding: '12px 16px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                <div>
                    <label style={{ fontSize: '12px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>De la</label>
                    <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                        style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', fontFamily: 'inherit' }} />
                </div>
                <div>
                    <label style={{ fontSize: '12px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>Până la</label>
                    <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                        style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', fontFamily: 'inherit' }} />
                </div>
                <div>
                    <label style={{ fontSize: '12px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>Client</label>
                    <select value={selectedClient} onChange={(e) => setSelectedClient(e.target.value)}
                        style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', minWidth: '180px', fontFamily: 'inherit', background: '#fff' }}>
                        <option value="ALL">Toți clienții</option>
                        {Object.entries(clients).sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => (
                            <option key={id} value={id}>{name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label style={{ fontSize: '12px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>Tip</label>
                    <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)}
                        style={{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', fontFamily: 'inherit', background: '#fff' }}>
                        <option value="ALL">Toate</option>
                        <option value="IMPORT">Import</option>
                        <option value="EXPORT">Export</option>
                    </select>
                </div>
                <div style={{ flex: 1, minWidth: '200px' }}>
                    <label style={{ fontSize: '12px', color: '#6b7280', display: 'block', marginBottom: '4px' }}>Caută</label>
                    <input type="text" value={searchText} onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Referință sau descriere marfă..."
                        style={{ width: '100%', padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: '6px', fontFamily: 'inherit', boxSizing: 'border-box' }} />
                </div>
                {(dateFrom || dateTo || searchText || selectedClient !== 'ALL' || selectedType !== 'ALL') && (
                    <button
                        onClick={() => {
                            setDateFrom('');
                            setDateTo('');
                            setSearchText('');
                            setSelectedClient('ALL');
                            setSelectedType('ALL');
                        }}
                        style={{ padding: '6px 12px', background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit' }}
                    >
                        Resetează
                    </button>
                )}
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
