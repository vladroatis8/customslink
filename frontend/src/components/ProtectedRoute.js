import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Componentă care protejează rutele — dacă nu ești logat, te trimite la /login
function ProtectedRoute({ children }) {
    const { user, loading } = useAuth();

    // Încă verifică token-ul, arată loading
    if (loading) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
                fontFamily: "'DM Sans', sans-serif",
                color: '#6b7280'
            }}>
                Se încarcă...
            </div>
        );
    }

    // Nu e logat, redirecționează la login
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // E logat, arată conținutul
    return children;
}

export default ProtectedRoute;
