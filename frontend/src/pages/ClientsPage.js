import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllClients, deleteUser } from '../api/users';
import { toast } from 'react-toastify';
import './AdminPages.css';

function ClientsPage() {
    const navigate = useNavigate();
    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Incarca clientii la montarea componentei
    useEffect(() => {
        fetchClients();
    }, []);

    const fetchClients = async () => {
        try {
            setLoading(true);
            const data = await getAllClients();
            setClients(data);
        } catch (error) {
            toast.error('Eroare la încărcarea clienților');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id, name) => {
        if (window.confirm(`Ești sigur că vrei să ștergi clientul "${name}"?`)) {
            try {
                await deleteUser(id);
                toast.success('Client șters cu succes');
                fetchClients(); // reincarca lista
            } catch (error) {
                toast.error('Eroare la ștergerea clientului');
            }
        }
    };

    // Filtrare clienti dupa termen de cautare
    const filteredClients = clients.filter(client => {
        const term = searchTerm.toLowerCase();
        return (
            (client.companyName || '').toLowerCase().includes(term) ||
            (client.fullName || '').toLowerCase().includes(term) ||
            (client.cui || '').toLowerCase().includes(term) ||
            (client.username || '').toLowerCase().includes(term)
        );
    });

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">Clienți</h1>
                    <p className="page-subtitle">{clients.length} clienți înregistrați</p>
                </div>
                <button className="btn-add" onClick={() => navigate('/dashboard/clients/new')}>
                    <svg viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd"/>
                    </svg>
                    Adaugă client
                </button>
            </div>

            {/* Bara de cautare */}
            <div className="search-bar">
                <svg viewBox="0 0 20 20" fill="currentColor" className="search-icon">
                    <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd"/>
                </svg>
                <input
                    type="text"
                    placeholder="Caută după nume firmă, CUI, persoană..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            {/* Tabel clienti */}
            {loading ? (
                <div className="loading-state">Se încarcă...</div>
            ) : filteredClients.length === 0 ? (
                <div className="empty-state">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                        <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/>
                    </svg>
                    <h3>{searchTerm ? 'Niciun rezultat' : 'Niciun client înregistrat'}</h3>
                    <p>{searchTerm ? 'Încearcă alt termen de căutare' : 'Adaugă primul client folosind butonul de mai sus'}</p>
                </div>
            ) : (
                <div className="table-container">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Firmă / Nume</th>
                                <th>CUI</th>
                                <th>EORI</th>
                                <th>Contact</th>
                                <th>Localitate</th>
                                <th>Acțiuni</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredClients.map((client) => (
                                <tr
                                    key={client.id}
                                    className="table-row-clickable"
                                    onClick={() => navigate(`/dashboard/client/${client.id}`)}
                                >
                                    <td>
                                        <div className="cell-primary">
                                            {client.companyName || client.fullName || client.username}
                                        </div>
                                        <div className="cell-secondary">
                                            {client.clientType === 'COMPANY' ? 'Persoană juridică' : 'Persoană fizică'}
                                        </div>
                                    </td>
                                    <td>{client.cui || '—'}</td>
                                    <td>{client.eoriNumber || '—'}</td>
                                    <td>
                                        <div className="cell-primary">{client.fullName || '—'}</div>
                                        <div className="cell-secondary">{client.phone || client.email || '—'}</div>
                                    </td>
                                    <td>{client.city || '—'}</td>
                                    <td>
                                        <div className="action-buttons" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                className="btn-icon edit"
                                                title="Editează"
                                                onClick={() => navigate(`/dashboard/clients/edit/${client.id}`)}
                                            >
                                                <svg viewBox="0 0 20 20" fill="currentColor">
                                                    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/>
                                                </svg>
                                            </button>
                                            <button
                                                className="btn-icon delete"
                                                title="Șterge"
                                                onClick={() => handleDelete(client.id, client.companyName || client.username)}
                                            >
                                                <svg viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
                                                </svg>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default ClientsPage;
