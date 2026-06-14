import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import './Layout.css';

function Layout({ children }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    // Verificam ce pagina e activa pentru highlight in sidebar
    const isActive = (path) => location.pathname.startsWith(path);

    return (
        <div className="layout">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <div className="sidebar-logo">
                        <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect x="4" y="20" width="40" height="24" rx="3" stroke="currentColor" strokeWidth="2.5" fill="none"/>
                            <path d="M8 20V14C8 8 14 4 24 4C34 4 40 8 40 14V20" stroke="currentColor" strokeWidth="2.5" fill="none"/>
                            <circle cx="24" cy="32" r="4" fill="currentColor"/>
                        </svg>
                    </div>
                    <span className="sidebar-title">CustomsLink</span>
                </div>

                <nav className="sidebar-nav">
                    {user?.role === 'ADMIN' && (
                        <>
                            <button
                                className={`nav-item ${isActive('/dashboard') && !isActive('/dashboard/client') ? 'active' : ''}`}
                                onClick={() => navigate('/dashboard')}
                            >
                                <svg viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z"/>
                                </svg>
                                <span>Panou principal</span>
                            </button>

                            <button
                                className={`nav-item ${isActive('/dashboard/clients') ? 'active' : ''}`}
                                onClick={() => navigate('/dashboard/clients')}
                            >
                                <svg viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z"/>
                                </svg>
                                <span>Clienți</span>
                            </button>

                            <button
                                className={`nav-item ${isActive('/dashboard/shipments') ? 'active' : ''}`}
                                onClick={() => navigate('/dashboard/shipments')}

                            >
                                <svg viewBox="0 0 20 20" fill="currentColor">
                                    <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z"/>
                                    <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd"/>
                                </svg>
                                <span>Toate dosarele</span>
                            </button>

                            <button
                                className={`nav-item ${isActive('/dashboard/taric') ? 'active' : ''}`}
                                onClick={() => navigate('/dashboard/taric')}
                            >
                                <svg viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd"/>
                                </svg>
                                <span>Cauta cod TARIC</span>
                            </button>

                            <button
                                className={`nav-item ${isActive('/dashboard/calculator') ? 'active' : ''}`}
                                onClick={() => navigate('/dashboard/calculator')}
                            >
                                <svg viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M5 2a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V4a2 2 0 00-2-2H5zm3 5a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1zm-1 4a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zm0 3a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1z" clipRule="evenodd"/>
                                </svg>
                                <span>Calculator taxe</span>
                            </button>
                        </>
                    )}

                    {user?.role === 'CLIENT' && (
                        <button
                            className={`nav-item ${isActive('/dashboard') ? 'active' : ''}`}
                            onClick={() => navigate('/dashboard')}
                        >
                            <svg viewBox="0 0 20 20" fill="currentColor">
                                <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z"/>
                                <path fillRule="evenodd" d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" clipRule="evenodd"/>
                            </svg>
                            <span>Dosarele mele</span>
                        </button>
                    )}
                    <button
                        className={`nav-item ${isActive('/dashboard/profil') ? 'active' : ''}`}
                        onClick={() => navigate('/dashboard/profil')}
                    >
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd"/>
                        </svg>
                        <span>Profil</span>
                    </button>
                </nav>

                <div className="sidebar-footer">
                    <div className="user-info">
                        <div className="user-avatar">
                            {user?.username?.charAt(0).toUpperCase()}
                        </div>
                        <div className="user-details">
                            <span className="user-name">{user?.username}</span>
                            <span className="user-role">{user?.role}</span>
                        </div>
                    </div>
                    <button className="logout-btn" onClick={handleLogout} title="Deconectare">
                        <svg viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1V4a1 1 0 00-1-1H3zm7.707 4.293a1 1 0 010 1.414L9.414 10l1.293 1.293a1 1 0 01-1.414 1.414l-2-2a1 1 0 010-1.414l2-2a1 1 0 011.414 0z" clipRule="evenodd"/>
                            <path fillRule="evenodd" d="M14 10a1 1 0 01-1 1H7a1 1 0 110-2h6a1 1 0 011 1z" clipRule="evenodd"/>
                        </svg>
                    </button>
                </div>
            </aside>

            {/* Continut principal */}
            <main className="main-content">
                {user?.role === 'CLIENT' && <NotificationBell />}
                {children}
            </main>
        </div>
    );
}

export default Layout;
