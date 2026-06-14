import { toast } from 'react-toastify';
import { classifyTaric } from '../api/classify';
import { useLocation } from 'react-router-dom';
import React, { useState, useEffect } from 'react';

function TaricSearchPage() {
    const location = useLocation();
    const [description, setDescription] = useState(location.state?.initialDescription || '');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
            if (location.state?.initialDescription) {
                handleSearch();
            }
                }, []);
    const handleSearch = async () => {
        const trimmed = description.trim();
        if (!trimmed) {
            toast.warning('Scrie o descriere a marfii.');
            return;
        }

        

        setLoading(true);
        setResults([]);
        try {
            const data = await classifyTaric(trimmed);
            setResults(data);
            if (data.length === 0) {
                toast.info('Nu s-au gasit sugestii.');
            }
        } catch (err) {
            console.error(err);
            const msg = err.response?.data?.error || err.message || 'Eroare la cautare.';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: '2rem', maxWidth: '900px' }}>
            <h1 style={{ fontSize: '1.75rem', marginBottom: '0.5rem' }}>
                Cauta cod TARIC
            </h1>
            <p style={{ color: '#666', marginBottom: '1.5rem' }}>
                Descrie marfa in romana sau engleza. Sistemul cauta in catalogul HS
                si returneaza cele mai apropiate coduri.
            </p>

            <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder='ex. "laptop portabil sub 10kg" sau "granule polipropilena"'
                rows={3}
                style={{
                    width: '100%',
                    padding: '0.75rem',
                    fontSize: '1rem',
                    border: '1px solid #ccc',
                    borderRadius: '6px',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                }}
                disabled={loading}
            />

            <button
                onClick={handleSearch}
                disabled={loading}
                style={{
                    marginTop: '1rem',
                    padding: '0.6rem 1.5rem',
                    fontSize: '1rem',
                    background: loading ? '#aaa' : '#1976d2',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: loading ? 'wait' : 'pointer'
                }}
            >
                {loading ? 'Caut...' : 'Cauta sugestii'}
            </button>

            {results.length > 0 && (
                <div style={{ marginTop: '2rem' }}>
                    <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>
                        Sugestii ({results.length}):
                    </h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {results.map((r, idx) => (
                            <div
                                key={r.code}
                                style={{
                                    padding: '1rem',
                                    border: '1px solid #e0e0e0',
                                    borderRadius: '8px',
                                    background: idx === 0 ? '#f0f8ff' : '#fafafa'
                                }}
                            >
                                <div style={{ marginBottom: '0.5rem' }}>
                                    <strong style={{ fontSize: '1.1rem', color: '#1976d2' }}>
                                        {idx + 1}. {r.code}
                                    </strong>
                                </div>
                                <div style={{ color: '#333' }}>
                                    {r.description}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export default TaricSearchPage;