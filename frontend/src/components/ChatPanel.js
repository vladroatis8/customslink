import React, { useState, useRef, useEffect } from 'react';
import { useChat } from '../hooks/useChat';
import { useAuth } from '../context/AuthContext';
import './ChatPanel.css';

function ChatPanel({ shipmentId }) {
    const { user } = useAuth();
    const { messages, sendMessage, isConnected } = useChat(shipmentId);
    const [draft, setDraft] = useState('');
    const listRef = useRef(null);

    // auto-scroll la bottom cand vin mesaje noi
    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = () => {
        if (!draft.trim()) return;
        sendMessage(draft);
        setDraft('');
    };

    const handleKey = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const formatTime = (iso) => {
        try {
            const d = new Date(iso);
            return d.toLocaleString('ro-RO', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
        } catch { return ''; }
    };

    return (
        <div className="chat-panel">
            <div className="chat-header">
                <span>Chat dosar</span>
                <span className={`chat-status ${isConnected ? 'on' : 'off'}`}>
                    {isConnected ? '● online' : '○ deconectat'}
                </span>
            </div>

            <div className="chat-messages" ref={listRef}>
                {messages.length === 0 && (
                    <div className="chat-empty">Niciun mesaj. Începe conversația.</div>
                )}
                {messages.map((m) => {
                    const mine = String(m.senderId) === String(user?.userId);
                    return (
                        <div key={m.id} className={`chat-msg ${mine ? 'mine' : 'theirs'}`}>
                            <div className="chat-msg-meta">
                                <strong>{m.senderName}</strong>
                                <span className="chat-msg-role">{m.senderRole}</span>
                                <span className="chat-msg-time">{formatTime(m.createdAt)}</span>
                            </div>
                            <div className="chat-msg-body">{m.content}</div>
                        </div>
                    );
                })}
            </div>

            <div className="chat-input-row">
                <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKey}
                    placeholder="Scrie un mesaj... (Enter = trimite)"
                    rows={2}
                />
                <button onClick={handleSend} disabled={!isConnected || !draft.trim()}>
                    Trimite
                </button>
            </div>
        </div>
    );
}

export default ChatPanel;