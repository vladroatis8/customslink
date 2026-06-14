import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { getUserByAuthId } from '../api/users';
import { getNotifications, markNotificationRead } from '../api/notifications';

/**
 * Clopotel de notificari in-app, cu POLLING la 30 de secunde.
 *
 * Flux:
 *  1. La montare, afla id-ul clientului (profile.id) din user-service.
 *  2. Incarca notificarile si reia la fiecare 30s.
 *  3. Badge-ul arata cate sunt necitite; click pe o notificare o marcheaza citita.
 *
 * E "pull" (nu push): clientul vede notificarea la urmatorul poll, nu instant.
 * Suficient pentru cazul nostru — declaratiile vamale nu apar in fiecare secunda.
 */
const POLL_MS = 30000;

function NotificationBell() {
    const { user } = useAuth();
    const [clientId, setClientId] = useState(null);
    const [items, setItems] = useState([]);
    const [open, setOpen] = useState(false);
    const boxRef = useRef(null);

    // Pasul 1: afla id-ul clientului (o singura data)
    useEffect(() => {
        if (!user?.userId) return;
        getUserByAuthId(user.userId)
            .then(profile => setClientId(profile.id))
            .catch(() => {});
    }, [user]);

    // Incarcarea notificarilor
    const load = useCallback(() => {
        if (!clientId) return;
        getNotifications(clientId)
            .then(setItems)
            .catch(() => {});
    }, [clientId]);

    // Pasul 2: poll la 30s
    useEffect(() => {
        if (!clientId) return;
        load();
        const t = setInterval(load, POLL_MS);
        return () => clearInterval(t);
    }, [clientId, load]);

    // Inchide dropdown-ul la click in afara
    useEffect(() => {
        const onClick = (e) => {
            if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onClick);
        return () => document.removeEventListener('mousedown', onClick);
    }, []);

    const unread = items.filter(n => !n.isRead).length;

    const handleClickItem = async (n) => {
        if (!n.isRead) {
            try {
                await markNotificationRead(n.id);
                setItems(prev => prev.map(x => x.id === n.id ? { ...x, isRead: true } : x));
            } catch {}
        }
    };

    const fmt = (iso) => {
        if (!iso) return '';
        try {
            const d = new Date(iso);
            return d.toLocaleString('ro-RO', {
                day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
            });
        } catch { return ''; }
    };

    return (
        <div ref={boxRef} style={{ position: 'fixed', top: 16, right: 24, zIndex: 1000 }}>
            <button
                onClick={() => setOpen(o => !o)}
                title="Notificari"
                style={{
                    position: 'relative', width: 42, height: 42, borderRadius: '50%',
                    border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                }}
            >
                <svg viewBox="0 0 20 20" fill="#374151" width="20" height="20">
                    <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-2.83-2h5.66A3 3 0 0110 18z" />
                </svg>
                {unread > 0 && (
                    <span style={{
                        position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18,
                        padding: '0 5px', borderRadius: 9, background: '#dc2626', color: '#fff',
                        fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center',
                        justifyContent: 'center'
                    }}>
                        {unread}
                    </span>
                )}
            </button>

            {open && (
                <div style={{
                    position: 'absolute', top: 50, right: 0, width: 320, maxHeight: 420,
                    overflowY: 'auto', background: '#fff', borderRadius: 12,
                    border: '1px solid #e5e7eb', boxShadow: '0 8px 24px rgba(0,0,0,0.12)'
                }}>
                    <div style={{
                        padding: '12px 16px', borderBottom: '1px solid #f0f0f0',
                        fontWeight: 600, fontSize: 14, color: '#111827'
                    }}>
                        Notificari
                    </div>

                    {items.length === 0 && (
                        <div style={{ padding: '24px 16px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                            Nicio notificare
                        </div>
                    )}

                    {items.map(n => (
                        <div
                            key={n.id}
                            onClick={() => handleClickItem(n)}
                            style={{
                                padding: '12px 16px', borderBottom: '1px solid #f7f7f7',
                                cursor: 'pointer', background: n.isRead ? '#fff' : '#f0f4ff',
                                display: 'flex', gap: 10, alignItems: 'flex-start'
                            }}
                        >
                            <span style={{
                                marginTop: 5, width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                                background: n.isRead ? 'transparent' : '#1e40af'
                            }} />
                            <div>
                                <div style={{ fontSize: 13, color: '#111827', lineHeight: 1.4 }}>
                                    {n.message}
                                </div>
                                <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 3 }}>
                                    {fmt(n.createdAt)}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default NotificationBell;
