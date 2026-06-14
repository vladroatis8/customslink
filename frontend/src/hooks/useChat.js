import { useEffect, useRef, useState, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { getMessages } from '../api/chat';
import { useAuth } from '../context/AuthContext';

/**
 * Hook care gestioneaza chat-ul pentru un shipment:
 *  - incarca istoricul prin REST
 *  - deschide WebSocket si se aboneaza la /topic/shipments/{id}
 *  - expune messages, sendMessage, isConnected
 *  - face cleanup la unmount sau cand se schimba shipmentId
 */
export function useChat(shipmentId) {
    const { user } = useAuth();
    const [messages, setMessages] = useState([]);
    const [isConnected, setIsConnected] = useState(false);
    const clientRef = useRef(null);
    const subscriptionRef = useRef(null);

    // Helper sa adaugam un mesaj fara duplicate (dedup pe id)
    const appendMessage = useCallback((msg) => {
        setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
        });
    }, []);

    useEffect(() => {
        if (!shipmentId || !user?.token) return;

        let cancelled = false;

        // 1. incarcam istoricul
        getMessages(shipmentId).then((history) => {
            if (!cancelled) setMessages(history);
        }).catch((err) => console.error('Eroare incarcare istoric:', err));

        // 2. deschidem WebSocket
        const client = new Client({
            webSocketFactory: () => new SockJS('/ws'),
            connectHeaders: { Authorization: 'Bearer ' + user.token },
            reconnectDelay: 5000,
            // debug: (s) => console.log('[STOMP]', s),
        });

        client.onConnect = () => {
            setIsConnected(true);

            // dezabonam vechiul subscription daca a ramas dintr-o reconectare
            if (subscriptionRef.current) {
                try { subscriptionRef.current.unsubscribe(); } catch (e) {}
            }
            subscriptionRef.current = client.subscribe(
                `/topic/shipments/${shipmentId}`,
                (frame) => {
                    const msg = JSON.parse(frame.body);
                    appendMessage(msg);
                }
            );
        };

        client.onDisconnect = () => setIsConnected(false);
        client.onStompError = (frame) => console.error('STOMP error:', frame.headers['message']);

        client.activate();
        clientRef.current = client;

        // cleanup la unmount sau schimbare shipmentId
        return () => {
            cancelled = true;
            if (subscriptionRef.current) {
                try { subscriptionRef.current.unsubscribe(); } catch (e) {}
                subscriptionRef.current = null;
            }
            if (clientRef.current) {
                clientRef.current.deactivate();
                clientRef.current = null;
            }
            setIsConnected(false);
        };
    }, [shipmentId, user?.token, appendMessage]);

    const sendMessage = useCallback((content) => {
        if (!clientRef.current || !clientRef.current.connected) return;
        if (!content || !content.trim()) return;

        clientRef.current.publish({
            destination: '/app/chat.send',
            body: JSON.stringify({
                shipmentId: parseInt(shipmentId),
                content: content.trim(),
                // pentru afisare — backend nu valideaza asta, doar stocheaza ca sa nu mai apelam user-service
                senderName: user?.username || ('User ' + user?.userId),
            }),
        });
    }, [shipmentId, user]);

    return { messages, sendMessage, isConnected };
}