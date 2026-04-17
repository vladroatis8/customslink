import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

function Dashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div style={{
            minHeight: '100vh',
            background: '#f8f9fb',
            fontFamily: "'DM Sans', sans-serif"
        }}>
            {/* Header */}
            <header style={{
                background: '#ffffff',
                borderBottom: '1px solid #e5e7eb',
                padding: '16px 32px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
            }}>
                <h1 style={{
                    fontSize: '20px',
                    fontWeight: 600,
                    color: '#1e40af',
                    margin: 0
                }}>
                    CustomsLink
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span style={{ fontSize: '14px', color: '#6b7280' }}>
                        {user?.username} ({user?.role})
                    </span>
                    <button
                        onClick={handleLogout}
                        style={{
                            padding: '8px 16px',
                            background: '#fee2e2',
                            color: '#dc2626',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '13px',
                            fontWeight: 500,
                            cursor: 'pointer',
                            fontFamily: "'DM Sans', sans-serif"
                        }}
                    >
                        Deconectare
                    </button>
                </div>
            </header>

            {/* Content */}
            <main style={{ padding: '40px 32px', maxWidth: '800px', margin: '0 auto' }}>
                <h2 style={{
                    fontSize: '24px',
                    fontWeight: 600,
                    color: '#111827',
                    marginBottom: '8px'
                }}>
                    Bun venit, {user?.username}!
                </h2>
                <p style={{ color: '#6b7280', fontSize: '15px', marginBottom: '32px' }}>
                    Ești autentificat ca <strong>{user?.role}</strong>.
                    Dashboard-ul complet va fi construit în pasul următor.
                </p>

                <div style={{
                    background: '#ffffff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '12px',
                    padding: '24px'
                }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#374151', margin: '0 0 16px 0' }}>
                        Informații sesiune
                    </h3>
                    <div style={{ display: 'grid', gap: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                            <span style={{ color: '#6b7280', fontSize: '14px' }}>User ID</span>
                            <span style={{ color: '#111827', fontSize: '14px', fontWeight: 500 }}>{user?.userId}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f3f4f6' }}>
                            <span style={{ color: '#6b7280', fontSize: '14px' }}>Username</span>
                            <span style={{ color: '#111827', fontSize: '14px', fontWeight: 500 }}>{user?.username}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
                            <span style={{ color: '#6b7280', fontSize: '14px' }}>Rol</span>
                            <span style={{
                                fontSize: '13px',
                                fontWeight: 600,
                                padding: '2px 10px',
                                borderRadius: '6px',
                                background: user?.role === 'ADMIN' ? '#dbeafe' : '#d1fae5',
                                color: user?.role === 'ADMIN' ? '#1e40af' : '#065f46'
                            }}>
                                {user?.role}
                            </span>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default Dashboard;
