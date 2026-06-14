import React, { createContext, useContext, useState, useEffect } from 'react';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // La încărcarea paginii, verifică dacă avem token salvat
    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const decoded = jwtDecode(token);
                // Verifică dacă token-ul nu a expirat
                if (decoded.exp * 1000 > Date.now()) {
                    setUser({
                        userId: decoded.userId,
                        role: decoded.role,
                        username: decoded.sub,
                        token: token
                    });
                } else {
                    // Token expirat, curățăm
                    logout();
                }
            } catch (e) {
                logout();
            }
        }
        setLoading(false);
    }, []);

    const login = (token, role, userId) => {
        localStorage.setItem('token', token);
        localStorage.setItem('role', role);
        localStorage.setItem('userId', userId);

        const decoded = jwtDecode(token);
        setUser({
            userId: userId,
            role: role,
            username: decoded.sub,
            token: token
        });
    };

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        localStorage.removeItem('userId');
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
