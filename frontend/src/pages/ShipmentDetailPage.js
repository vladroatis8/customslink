import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getShipmentById, updateShipment, updateShipmentStatus } from '../api/shipments';
import {
    getDocuments,
    getAnalysis,
    analyzeShipment,
    uploadDocuments,
    uploadFinalDocument,
    downloadDocument,
    askAi,
    updateAnalysis 
} from '../api/documents';
import { toast } from 'react-toastify';
import './AdminPages.css';
import ChatPanel from '../components/ChatPanel';
import { useSearchParams } from 'react-router-dom';
const STATUS_LABELS = {
    'NOU': { label: 'Nou', color: '#6b7280', bg: '#f3f4f6' },
    'IN_LUCRU': { label: 'În lucru', color: '#1d4ed8', bg: '#dbeafe' },
    'DOCUMENTE_INCOMPLETE': { label: 'Documente incomplete', color: '#b45309', bg: '#fef3c7' },
    'DEPUS': { label: 'Depus', color: '#7c3aed', bg: '#ede9fe' },
    'LIBER_DE_VAMA': { label: 'Liber de vamă', color: '#059669', bg: '#d1fae5' },
    'FINALIZAT': { label: 'Finalizat', color: '#065f46', bg: '#a7f3d0' },
    'ANULAT': { label: 'Anulat', color: '#dc2626', bg: '#fee2e2' }
};

// Tipurile care reprezintă declarația vamală (documentul final)
const FINAL_DOC_TYPES = ['DVI', 'DVE'];

// Helper: verifică dacă un document e declarația vamală
const isFinalDoc = (d) => d.isFinal === true || FINAL_DOC_TYPES.includes(d.documentType);

function ShipmentDetailPage() {
    const { shipmentId } = useParams();
    const navigate = useNavigate();
    const statusAutoChanged = useRef(false);

    const [shipment, setShipment] = useState(null);
    const [documents, setDocuments] = useState([]);
    const [analysis, setAnalysis] = useState(null);
    const [extractedData, setExtractedData] = useState({});
    const [loading, setLoading] = useState(true);
    const [analyzing, setAnalyzing] = useState(false);
    const [pollExhausted, setPollExhausted] = useState(false);
    const [searchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'briefing');    const [lrn, setLrn] = useState('');
    const [mrn, setMrn] = useState('');
    const [aiQuestion, setAiQuestion] = useState('');
    const [aiAnswer, setAiAnswer] = useState('');
    const [aiAsking, setAiAsking] = useState(false);

    useEffect(() => { loadData(); }, [shipmentId]);

    // Polling: daca dosarul are documente dar briefing-ul inca nu e gata
    // (analiza ruleaza in fundal ~30s), verificam la 5s si il afisam automat.
    const pollRef = useRef(0);
    useEffect(() => {
        if (!shipment || analysis || documents.length === 0) return;
        pollRef.current = 0;
        setPollExhausted(false);
        const t = setInterval(async () => {
            pollRef.current += 1;
            try {
                const ai = await getAnalysis(shipmentId);
                if (ai && ai.briefing) {
                    setAnalysis(ai);
                    if (ai.dateExtrase) { try { setExtractedData(JSON.parse(ai.dateExtrase)); } catch {} }
                    clearInterval(t);
                    return;
                }
            } catch (e) { /* 404 = analiza inca in curs */ }
            if (pollRef.current >= 24) { setPollExhausted(true); clearInterval(t); } // ~2 min → oferim buton manual
        }, 5000);
        return () => clearInterval(t);
    }, [shipment, analysis, documents, shipmentId]);

    const loadData = async () => {
        try {
            setLoading(true);
            const s = await getShipmentById(shipmentId);
            setShipment(s);
            setLrn(s.transportDocumentRef || '');
            setMrn(s.mrnNumber || '');

            // AUTO: NOU sau DOCUMENTE_INCOMPLETE → ÎN LUCRU la deschiderea de admin
            // (DOCUMENTE_INCOMPLETE: dupa ce clientul a incarcat actele, dosarul revine in lucru)
            if ((s.status === 'NOU' || s.status === 'DOCUMENTE_INCOMPLETE') && !statusAutoChanged.current) {
                statusAutoChanged.current = true;
                try {
                    await updateShipmentStatus(shipmentId, 'IN_LUCRU');
                    s.status = 'IN_LUCRU';
                    setShipment({ ...s });
                    toast.info('Status actualizat: În lucru');
                } catch (e) { console.warn(e.message); }
            }

            try { const docs = await getDocuments(shipmentId); setDocuments(docs); } catch (e) {}
            try {
                const ai = await getAnalysis(shipmentId);
                setAnalysis(ai);
                if (ai.dateExtrase) { try { setExtractedData(JSON.parse(ai.dateExtrase)); } catch {} }
            } catch (e) {}
        } catch (error) {
             if (error.response?.status === 404) {
                navigate('/dashboard');
            } else {
                toast.error('Eroare la încărcarea dosarului');
                navigate(-1);
            }
        } finally { setLoading(false); }
    };

    // LRN → DEPUS
    const handleSaveLrn = async () => {
        if (!lrn.trim()) { toast.error('Introdu LRN-ul'); return; }
        try {
            await updateShipment(shipmentId, { ...shipment, transportDocumentRef: lrn });
            await updateShipmentStatus(shipmentId, 'DEPUS');
            setShipment(prev => ({ ...prev, transportDocumentRef: lrn, status: 'DEPUS' }));
            toast.success('LRN salvat — status: Depus');
        } catch (e) { toast.error('Eroare la salvarea LRN'); }
    };

    // MRN → LIBER DE VAMĂ
    const handleSaveMrn = async () => {
        if (!mrn.trim()) { toast.error('Introdu MRN-ul'); return; }
        try {
            await updateShipment(shipmentId, { ...shipment, mrnNumber: mrn });
            await updateShipmentStatus(shipmentId, 'LIBER_DE_VAMA');
            setShipment(prev => ({ ...prev, mrnNumber: mrn, status: 'LIBER_DE_VAMA' }));
            toast.success('MRN salvat — status: Liber de vamă');
        } catch (e) { toast.error('Eroare la salvarea MRN'); }
    };

    const handleSaveExtracted = async () => {
    try {
        await updateAnalysis(shipmentId, extractedData);
        toast.success('Date extrase salvate');
    } catch (e) {
        toast.error('Eroare la salvarea datelor extrase');
    }
    };

    // Document final → FINALIZAT
    // Folosește endpoint-ul DEDICAT /documents/upload-final care:
    // - setează automat documentType = DVI (import) sau DVE (export)
    // - marchează documentul cu isFinal=true
    // - îl salvează în folderul finale/{import|export}/{shipmentId}/
    const handleFinalDocUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        try {
            // Uploadează fiecare fișier ca declarație vamală
            for (const file of files) {
                await uploadFinalDocument(shipmentId, file, shipment.type);
            }
            await updateShipmentStatus(shipmentId, 'FINALIZAT');
            setShipment(prev => ({ ...prev, status: 'FINALIZAT' }));
            toast.success('Document final uploadat — status: Finalizat');
            loadData();
        } catch (err) {
            console.error(err);
            toast.error('Eroare la upload-ul declarației vamale');
        }
    };

    // DOCUMENTE INCOMPLETE (manual)
    const handleMarkIncomplete = async () => {
        try {
            await updateShipmentStatus(shipmentId, 'DOCUMENTE_INCOMPLETE');
            setShipment(prev => ({ ...prev, status: 'DOCUMENTE_INCOMPLETE' }));
            toast.info('Status: Documente incomplete');
        } catch (e) { toast.error('Eroare la actualizarea statusului'); }
    };

    const handleReanalyze = async () => {
        setAnalyzing(true);
        const oldBriefing = analysis?.briefing || '';
        try {
            await analyzeShipment(shipmentId);            // 202: doar porneste jobul
            toast.info('Reanaliză pornită — se actualizează când e gata');
            // asteptam pana briefing-ul DIFERA de cel vechi (max ~2 min)
            for (let i = 0; i < 24; i++) {
                await new Promise(r => setTimeout(r, 5000));
                try {
                    const ai = await getAnalysis(shipmentId);
                    if (ai && ai.briefing && ai.briefing !== oldBriefing) {
                        setAnalysis(ai);
                        if (ai.dateExtrase) { try { setExtractedData(JSON.parse(ai.dateExtrase)); } catch {} }
                        toast.success('Analiză actualizată!');
                        break;
                    }
                } catch (e) { /* inca ruleaza */ }
            }
        } catch (e) {
            toast.error('Eroare la pornirea analizei');
        } finally {
            setAnalyzing(false);
        }
    };

    const handleAskAi = async () => {
    if (!aiQuestion.trim()) { toast.error('Scrie o intrebare'); return; }
    setAiAsking(true);
    setAiAnswer('');
    try {
        const res = await askAi(shipmentId, aiQuestion);
        setAiAnswer(res.answer || '(fara raspuns)');
    } catch (e) {
        if (e.response?.status === 404) toast.error('Dosarul nu a fost analizat inca.');
        else toast.error('Eroare la intrebarea AI');
    } finally {
        setAiAsking(false);
    }
};

    // Descarcă/deschide un document — folosește JWT prin axios
    const handleDownload = async (doc) => {
        try {
            await downloadDocument(doc.id, doc.originalFilename);
        } catch (err) {
            console.error(err);
            toast.error('Eroare la descărcarea documentului');
        }
    };

    const handleFieldChange = (key, value) => setExtractedData(prev => ({ ...prev, [key]: value }));


    const formatSize = (bytes) => {
        if (!bytes) return '—';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    const fieldLabels = {
        expeditor: 'Expeditor', expeditor_cui: 'CUI Expeditor',
        destinatar: 'Destinatar', destinatar_cui: 'CUI/VAT Destinatar',
        destinatar_tara: 'Țara destinatar', tara_origine: 'Țara de origine',
        tara_destinatie: 'Țara de destinație', marfa: 'Descriere marfă',
        cod_taric: 'Cod TARIC', greutate_bruta_kg: 'Greutate brută (kg)',
        greutate_neta_kg: 'Greutate netă (kg)', nr_colete: 'Număr colete',
        valoare_totala: 'Valoare totală', moneda: 'Monedă',
        incoterms: 'Incoterms', tip_transport: 'Mod transport',
        nr_cmr: 'Nr. CMR', vehicul: 'Vehicul',
        nr_document: 'Nr. document', data_document: 'Dată document',
        tip_document: 'Tip document', observatii: 'Observații'
    };

    if (loading) return <div className="page-container"><p>Se încarcă...</p></div>;
    if (!shipment) return null;
    const statusInfo = STATUS_LABELS[shipment.status] || STATUS_LABELS['NOU'];

    // Separare documente: declarația vamală vs. documente normale
    const finalDoc = documents.find(isFinalDoc);
    const regularDocs = documents.filter(d => !isFinalDoc(d));

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <button className="btn-back-small" onClick={() => navigate(-1)}>← Înapoi</button>
                    <h1 className="page-title">
                        {shipment.referenceNumber}
                        <span style={{ marginLeft: '12px', padding: '2px 10px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, background: shipment.type === 'IMPORT' ? '#dbeafe' : '#fef3c7', color: shipment.type === 'IMPORT' ? '#1d4ed8' : '#b45309' }}>
                            {shipment.type}
                        </span>
                        <span style={{ marginLeft: '8px', padding: '2px 10px', borderRadius: '12px', fontSize: '14px', fontWeight: 600, background: statusInfo.bg, color: statusInfo.color }}>
                            {statusInfo.label}
                        </span>
                    </h1>
                    <p className="page-subtitle">
                        {shipment.goodsDescription || 'Fără descriere'}
                        {shipment.notes && ` — ${shipment.notes}`}
                    </p>
                </div>
                {shipment.status === 'IN_LUCRU' && (
                    <button className="btn-secondary" onClick={handleMarkIncomplete}
                        style={{ fontSize: '13px', color: '#b45309', borderColor: '#fbbf24' }}>
                        Marchează documente incomplete
                    </button>
                )}
            </div>

            {/* Progres dosar — LRN / MRN / Document final */}
            {['IN_LUCRU', 'DOCUMENTE_INCOMPLETE', 'DEPUS', 'LIBER_DE_VAMA'].includes(shipment.status) && (
                <div className="card" style={{ marginBottom: '20px' }}>
                    <h2 className="card-title">Progres dosar</h2>
                    <div className="form-grid">
                        {['IN_LUCRU', 'DOCUMENTE_INCOMPLETE'].includes(shipment.status) && (
                            <div className="form-field">
                                <label>LRN (Local Reference Number)</label>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <input type="text" value={lrn} onChange={(e) => setLrn(e.target.value)}
                                        placeholder="Se completează din AES/SNI la trimitere" />
                                    <button className="btn-primary" onClick={handleSaveLrn}
                                        style={{ fontSize: '13px', padding: '8px 14px', whiteSpace: 'nowrap' }}>
                                        Salvează → Depus
                                    </button>
                                </div>
                            </div>
                        )}
                        {shipment.status === 'DEPUS' && (
                            <div className="form-field">
                                <label>MRN (Movement Reference Number)</label>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <input type="text" value={mrn} onChange={(e) => setMrn(e.target.value)}
                                        placeholder="Se completează când vama acceptă declarația" />
                                    <button className="btn-primary" onClick={handleSaveMrn}
                                        style={{ fontSize: '13px', padding: '8px 14px', whiteSpace: 'nowrap' }}>
                                        Salvează → Liber de vamă
                                    </button>
                                </div>
                            </div>
                        )}
                        {shipment.status === 'LIBER_DE_VAMA' && (
                            <div className="form-field">
                                <label>Document final (declarația vamală completă)</label>
                                <label style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '8px',
                                    padding: '8px 16px', background: '#065f46', color: '#fff',
                                    borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600
                                }}>
                                    📎 Uploadează documentul final → Finalizat
                                    <input type="file" accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={handleFinalDocUpload} style={{ display: 'none' }} />
                                </label>
                            </div>
                        )}
                        {shipment.transportDocumentRef && !['IN_LUCRU', 'DOCUMENTE_INCOMPLETE'].includes(shipment.status) && (
                            <div className="form-field">
                                <label>LRN salvat</label>
                                <input type="text" value={shipment.transportDocumentRef} disabled style={{ background: '#f3f4f6' }} />
                            </div>
                        )}
                        {shipment.mrnNumber && (
                            <div className="form-field">
                                <label>MRN salvat</label>
                                <input type="text" value={shipment.mrnNumber} disabled style={{ background: '#f3f4f6' }} />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Finalizat — afișează declarația vamală cu link de download */}
            {shipment.status === 'FINALIZAT' && (
                <div className="card" style={{ marginBottom: '20px', background: '#f0fdf4', border: '1px solid #a7f3d0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ fontSize: '28px' }}>✅</span>
                            <div>
                                <h3 style={{ margin: 0, color: '#065f46' }}>Dosar finalizat</h3>
                                <p style={{ margin: '4px 0 0 0', color: '#6b7280', fontSize: '13px' }}>
                                    {shipment.transportDocumentRef && `LRN: ${shipment.transportDocumentRef}`}
                                    {shipment.mrnNumber && ` • MRN: ${shipment.mrnNumber}`}
                                </p>
                            </div>
                        </div>
                        {finalDoc && (
                            <button onClick={() => handleDownload(finalDoc)}
                                style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                                    padding: '8px 16px', background: '#065f46', color: '#fff',
                                    border: 'none', borderRadius: '8px', fontSize: '13px',
                                    fontWeight: 600, cursor: 'pointer'
                                }}>
                                📋 Declarație vamală — {finalDoc.originalFilename}
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Tab-uri */}
            <div className="tabs">
                <button className={`tab ${activeTab === 'briefing' ? 'active' : ''}`} onClick={() => setActiveTab('briefing')}>Briefing AI</button>
                <button className={`tab ${activeTab === 'documents' ? 'active' : ''}`} onClick={() => setActiveTab('documents')}>Documente ({documents.length})</button>
                <button className={`tab ${activeTab === 'data' ? 'active' : ''}`} onClick={() => setActiveTab('data')}>Date extrase</button>
                <button className={`tab ${activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('chat')}>Chat</button>
                <button className={`tab ${activeTab === 'intreaba' ? 'active' : ''}`} onClick={() => setActiveTab('intreaba')}>Întreabă AI</button>
            </div>

            {/* TAB: BRIEFING */}
            {activeTab === 'briefing' && (
                <div className="card">
                    {analysis ? (
                        <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                <div>
                                    <h3 style={{ margin: 0 }}>Briefing AI</h3>
                                    <span style={{ fontSize: '12px', color: '#9ca3af' }}>
                                        {analysis.documentsAnalyzed} documente • {analysis.analysisDurationMs && `${(analysis.analysisDurationMs / 1000).toFixed(1)}s`}
                                    </span>
                                </div>
                                <button className="btn-secondary" onClick={handleReanalyze} disabled={analyzing} style={{ fontSize: '13px', padding: '6px 14px' }}>
                                    {analyzing ? 'Se analizează...' : '↻ Reanalizează'}
                                </button>
                            </div>
                            <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: '1.7', color: '#374151', background: '#f9fafb', padding: '20px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                                {analysis.briefing}
                            </div>
                        </>
                    ) : (
                        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                            <div style={{ fontSize: '40px', marginBottom: '12px', opacity: 0.3 }}>🤖</div>
                            {documents.length === 0 ? (
                                <>
                                    <h3 style={{ margin: '0 0 8px 0', color: '#374151' }}>Niciun document încă</h3>
                                    <p style={{ color: '#6b7280', margin: 0 }}>Clientul nu a uploadat documente.</p>
                                </>
                            ) : (analyzing || !pollExhausted) ? (
                                <>
                                    <h3 style={{ margin: '0 0 8px 0', color: '#374151' }}>Analiza AI este în curs...</h3>
                                    <p style={{ color: '#6b7280', margin: 0 }}>
                                        Briefing-ul apare automat aici când e gata (câteva zeci de secunde).
                                    </p>
                                </>
                            ) : (
                                <>
                                    <h3 style={{ margin: '0 0 8px 0', color: '#374151' }}>Analiza nu a putut fi generată</h3>
                                    <p style={{ color: '#6b7280', margin: '0 0 16px 0' }}>Poți încerca să o lansezi manual.</p>
                                    <button className="btn-primary" onClick={handleReanalyze} disabled={analyzing}>
                                        {analyzing ? 'Se analizează...' : 'Lansează analiza AI'}
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* TAB: DOCUMENTE */}
            {activeTab === 'documents' && (
                <div className="card">
                    {documents.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6b7280' }}>Niciun document.</div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {/* Declarația Vamală — dacă există */}
                            {finalDoc && (
                                <div>
                                    <h3 style={{ margin: '0 0 10px 0', fontSize: '15px', color: '#065f46' }}>
                                        Declarația Vamală de {shipment.type === 'IMPORT' ? 'Import (DVI)' : 'Export (DVE)'}
                                    </h3>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <span style={{ fontSize: '24px' }}>📋</span>
                                            <div>
                                                <div style={{ fontWeight: 600, fontSize: '14px', color: '#065f46' }}>{finalDoc.originalFilename}</div>
                                                <div style={{ fontSize: '12px', color: '#6b7280' }}>
                                                    {finalDoc.documentType} • {formatSize(finalDoc.fileSize)}
                                                    {finalDoc.uploadedAt && ` • ${new Date(finalDoc.uploadedAt).toLocaleDateString('ro-RO')}`}
                                                </div>
                                            </div>
                                        </div>
                                        <button onClick={() => handleDownload(finalDoc)}
                                            style={{ padding: '6px 12px', background: '#065f46', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                                            Descarcă
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Documente dosar */}
                            <div>
                                <h3 style={{ margin: '0 0 10px 0', fontSize: '15px', color: '#374151' }}>
                                    Documente dosar ({regularDocs.length})
                                </h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {regularDocs.map(doc => (
                                        <div key={doc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <span style={{ fontSize: '24px' }}>{doc.contentType?.includes('pdf') ? '📄' : '🖼️'}</span>
                                                <div>
                                                    <div style={{ fontWeight: 500, fontSize: '14px' }}>{doc.originalFilename}</div>
                                                    <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                                                        {doc.documentType} • {formatSize(doc.fileSize)}
                                                        {doc.uploadedAt && ` • ${new Date(doc.uploadedAt).toLocaleDateString('ro-RO')}`}
                                                    </div>
                                                </div>
                                            </div>
                                            <button onClick={() => handleDownload(doc)}
                                                style={{ padding: '6px 12px', background: '#1e40af', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>
                                                Descarcă
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB: DATE EXTRASE */}
            {activeTab === 'data' && (
                <div className="card">
                    {Object.keys(extractedData).length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#6b7280' }}>
                            {analysis ? 'Nu au fost extrase date structurate.' : 'Analiza AI nu a fost efectuată.'}
                        </div>
                    ) : (
                        <>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                <h3 style={{ margin: 0 }}>Date extrase de AI</h3>
                                <button className="btn-primary" onClick={handleSaveExtracted} style={{ fontSize: '13px', padding: '6px 14px' }}>
                                    Salvează
                                </button>
                            </div>
                            <div className="form-grid">
                                {Object.entries(extractedData).map(([key, value]) => {
                                    if (value === null || value === 'N/A' || value === '') return null;
                                    const label = fieldLabels[key] || key.replace(/_/g, ' ');
                                    const isLong = String(value).length > 80;
                                   return (
                                            <div key={key} className={`form-field ${isLong ? 'full-width' : ''}`}>
                                                <label>{label}</label>
                                                {isLong ? (
                                                    <textarea value={value} onChange={(e) => handleFieldChange(key, e.target.value)} rows={3} />
                                                ) : (
                                                    <input type="text" value={value} onChange={(e) => handleFieldChange(key, e.target.value)} />
                                                )}
                                                {key === 'marfa_descriere' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate('/dashboard/taric', { state: { initialDescription: value } })}
                                                        style={{
                                                            marginTop: '8px',
                                                            padding: '6px 14px',
                                                            fontSize: '13px',
                                                            background: '#1976d2',
                                                            color: 'white',
                                                            border: 'none',
                                                            borderRadius: '4px',
                                                            cursor: 'pointer',
                                                            alignSelf: 'flex-start'
                                                        }}
                                                    >
                                                        Sugereaza cod TARIC →
                                                    </button>
                                                )}
                                            </div>
                                        );
                                })}
                            </div>
                        </>
                    )}
                </div>
            )}
            {activeTab === 'chat' && (
            <div className="card" style={{ padding: 0 }}>
                <ChatPanel shipmentId={parseInt(shipmentId)} />
            </div>
            )}          {activeTab === 'intreaba' && (
                <div className="card">
                    <h3 style={{ marginTop: 0 }}>Întreabă asistentul AI despre dosar</h3>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                        <input
                            type="text"
                            value={aiQuestion}
                            onChange={(e) => setAiQuestion(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAskAi(); }}
                            placeholder="Ex: Cine este expeditorul si din ce tara?"
                            style={{ flex: 1, minWidth: 0, padding: '10px 12px' }}
                        />
                        <button className="btn-primary" onClick={handleAskAi} disabled={aiAsking}
                            style={{ flex: '0 0 auto', width: 'auto', whiteSpace: 'nowrap', padding: '10px 24px' }}>
                            {aiAsking ? 'Se gandeste...' : 'Întreabă'}
                        </button>
                    </div>
                    {aiAnswer && (
                        <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px', lineHeight: '1.7', color: '#374151', background: '#f9fafb', padding: '20px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                            {aiAnswer}
                        </div>
                    )}
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginTop: '12px' }}>
                        Răspuns generat de AI pe baza analizei dosarului — verifică în documente.
                    </p>
                </div>
            )}
        </div>
    );
}

export default ShipmentDetailPage;