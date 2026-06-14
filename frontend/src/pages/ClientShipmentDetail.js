import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getShipmentById } from '../api/shipments';
import { getDocuments, uploadDocuments, downloadDocument } from '../api/documents';
import { updateShipmentStatus } from '../api/shipments';
import { toast } from 'react-toastify';
import './AdminPages.css';
import ChatPanel from '../components/ChatPanel';

const STATUS_LABELS = {
    'NOU': { label: 'Nou', color: '#6b7280', bg: '#f3f4f6' },
    'IN_LUCRU': { label: 'În lucru', color: '#1d4ed8', bg: '#dbeafe' },
    'DOCUMENTE_INCOMPLETE': { label: 'Documente incomplete', color: '#b45309', bg: '#fef3c7' },
    'DEPUS': { label: 'Depus', color: '#7c3aed', bg: '#ede9fe' },
    'LIBER_DE_VAMA': { label: 'Liber de vamă', color: '#059669', bg: '#d1fae5' },
    'FINALIZAT': { label: 'Finalizat', color: '#065f46', bg: '#a7f3d0' },
    'ANULAT': { label: 'Anulat', color: '#dc2626', bg: '#fee2e2' }
};

// Tipurile de documente care reprezintă declarația vamală finală
const FINAL_DOC_TYPES = ['DVI', 'DVE'];

function ClientShipmentDetail() {
    const { shipmentId } = useParams();
    const navigate = useNavigate();

    const [shipment, setShipment] = useState(null);
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [newFiles, setNewFiles] = useState([]);

    useEffect(() => {
        loadData();
    }, [shipmentId]);

    const loadData = async () => {
        try {
            setLoading(true);
            const shipmentData = await getShipmentById(shipmentId);
            setShipment(shipmentData);

            try {
                const docs = await getDocuments(shipmentId);
                setDocuments(docs);
            } catch (e) {
                console.warn('Nu am putut încărca documentele:', e.message);
            }
        } catch (error) {
            toast.error('Eroare la încărcarea dosarului');
            navigate('/dashboard');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);
        setNewFiles(prev => [...prev, ...files]);
    };

    const removeFile = (index) => {
        setNewFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleUpload = async () => {
        if (newFiles.length === 0) return;
        setUploading(true);
        try {
            // Trimitem și shipment.type (IMPORT/EXPORT) ca să știe backend-ul
            // în ce folder să salveze: incarcate/import/X/ sau incarcate/export/X/
            await uploadDocuments(shipmentId, newFiles, shipment.type);

            // AUTO: dacă dosarul era DOCUMENTE_INCOMPLETE, revine la ÎN LUCRU
            if (shipment.status === 'DOCUMENTE_INCOMPLETE') {
                await updateShipmentStatus(shipmentId, 'IN_LUCRU');
                setShipment(prev => ({ ...prev, status: 'IN_LUCRU' }));
            }
            toast.success('Documente uploadate cu succes!');
            setNewFiles([]);
            loadData();
        } catch (error) {
            console.error(error);
            toast.error('Eroare la upload');
        } finally {
            setUploading(false);
        }
    };

    const handleDownload = async (doc) => {
        try {
            await downloadDocument(doc.id, doc.originalFilename);
        } catch (error) {
            console.error(error);
            toast.error('Eroare la descărcarea documentului');
        }
    };

    const formatSize = (bytes) => {
        if (!bytes) return '—';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    if (loading) return <div className="page-container"><p>Se încarcă...</p></div>;
    if (!shipment) return null;

    const statusInfo = STATUS_LABELS[shipment.status] || STATUS_LABELS['NOU'];

    // Separăm declarația vamală de restul documentelor:
    // - declarația = document cu isFinal=true SAU documentType DVI/DVE
    // - documente normale = restul
    const finalDoc = documents.find(d =>
        d.isFinal === true || FINAL_DOC_TYPES.includes(d.documentType)
    );
    const regularDocs = documents.filter(d =>
        d.isFinal !== true && !FINAL_DOC_TYPES.includes(d.documentType)
    );

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <button className="btn-back-small" onClick={() => navigate('/dashboard')}>
                        ← Dosarele mele
                    </button>
                    <h1 className="page-title">
                        {shipment.referenceNumber}
                        <span style={{
                            marginLeft: '12px',
                            padding: '2px 10px',
                            borderRadius: '12px',
                            fontSize: '14px',
                            fontWeight: 600,
                            background: shipment.type === 'IMPORT' ? '#dbeafe' : '#fef3c7',
                            color: shipment.type === 'IMPORT' ? '#1d4ed8' : '#b45309'
                        }}>
                            {shipment.type}
                        </span>
                    </h1>
                    <p className="page-subtitle">{shipment.goodsDescription || 'Fără descriere'}</p>
                </div>
            </div>

            {/* Status dosar */}
            <div className="card" style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <div>
                        <span style={{ fontSize: '13px', color: '#6b7280' }}>Status dosar:</span>
                        <div style={{ marginTop: '4px' }}>
                            <span style={{
                                padding: '4px 14px',
                                borderRadius: '12px',
                                fontSize: '14px',
                                fontWeight: 600,
                                background: statusInfo.bg,
                                color: statusInfo.color
                            }}>
                                {statusInfo.label}
                            </span>
                        </div>
                    </div>
                    {shipment.notes && (
                        <div style={{ marginLeft: '40px' }}>
                            <span style={{ fontSize: '13px', color: '#6b7280' }}>Mesajul tău:</span>
                            <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#374151' }}>
                                {shipment.notes}
                            </p>
                        </div>
                    )}
                    <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
                        <span style={{ fontSize: '13px', color: '#6b7280' }}>Data creării:</span>
                        <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#374151' }}>
                            {shipment.createdAt ? new Date(shipment.createdAt).toLocaleDateString('ro-RO') : '—'}
                        </p>
                    </div>
                </div>

                {/* Declarația vamală — apare DACĂ există documentul final */}
                {finalDoc && (
                    <div style={{
                        marginTop: '16px', padding: '12px 16px',
                        background: '#f0fdf4', borderRadius: '8px', border: '1px solid #a7f3d0',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontSize: '20px' }}>📋</span>
                            <div>
                                <div style={{ fontWeight: 600, fontSize: '14px', color: '#065f46' }}>
                                    Declarație vamală de {shipment.type === 'IMPORT' ? 'import' : 'export'}
                                </div>
                                <div style={{ fontSize: '12px', color: '#6b7280' }}>
                                    {finalDoc.originalFilename}
                                </div>
                            </div>
                        </div>
                        <button
                            onClick={() => handleDownload(finalDoc)}
                            style={{
                                padding: '6px 14px', background: '#065f46', color: '#fff',
                                border: 'none', borderRadius: '6px', fontSize: '13px',
                                fontWeight: 600, cursor: 'pointer'
                            }}>
                            Descarcă
                        </button>
                    </div>
                )}
            </div>

            {/* Documente trimise (FĂRĂ declarația vamală) */}
            <div className="card" style={{ marginBottom: '20px' }}>
                <h2 className="card-title">Documente trimise ({regularDocs.length})</h2>

                {regularDocs.length === 0 ? (
                    <p style={{ color: '#6b7280', textAlign: 'center', padding: '20px 0' }}>
                        Niciun document uploadat încă.
                    </p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {regularDocs.map(doc => (
                            <div key={doc.id} style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '12px 16px',
                                background: '#f9fafb',
                                borderRadius: '8px',
                                border: '1px solid #e5e7eb'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                    <span style={{ fontSize: '24px' }}>
                                        {doc.contentType?.includes('pdf') ? '📄' : '🖼️'}
                                    </span>
                                    <div>
                                        <div style={{ fontWeight: 500, fontSize: '14px', color: '#111827' }}>
                                            {doc.originalFilename}
                                        </div>
                                        <div style={{ fontSize: '12px', color: '#9ca3af' }}>
                                            {doc.documentType} • {formatSize(doc.fileSize)}
                                            {doc.uploadedAt && ` • ${new Date(doc.uploadedAt).toLocaleDateString('ro-RO')}`}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDownload(doc)}
                                    style={{
                                        padding: '6px 12px', background: '#fff',
                                        color: '#1d4ed8', border: '1px solid #dbeafe',
                                        borderRadius: '6px', fontSize: '12px',
                                        fontWeight: 600, cursor: 'pointer'
                                    }}>
                                    Vezi
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Upload documente noi */}
            <div className="card">
                <h2 className="card-title">Adaugă documente noi</h2>
                <p style={{ color: '#6b7280', fontSize: '13px', margin: '0 0 16px 0' }}>
                    Dacă ai documente suplimentare, le poți adăuga aici.
                </p>

                <label style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '32px 20px',
                    border: '2px dashed #d1d5db',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    background: '#fafafa',
                    marginBottom: '16px',
                    transition: 'all 0.15s'
                }}>
                    <span style={{ fontSize: '28px', marginBottom: '8px' }}>📎</span>
                    <span style={{ fontWeight: 600, color: '#1e40af', fontSize: '14px' }}>
                        Click pentru a adăuga fișiere
                    </span>
                    <span style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
                        PDF, JPG, PNG — max 50 MB per fișier
                    </span>
                    <input
                        type="file"
                        multiple
                        accept=".pdf,.jpg,.jpeg,.png,.tiff,.tif,.bmp,.webp"
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                    />
                </label>

                {newFiles.length > 0 && (
                    <>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                            {newFiles.map((file, index) => (
                                <div key={index} style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '10px 14px',
                                    background: '#f0f4ff',
                                    borderRadius: '8px',
                                    border: '1px solid #dbeafe'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                        <span style={{ fontSize: '18px' }}>
                                            {file.name.endsWith('.pdf') ? '📄' : '🖼️'}
                                        </span>
                                        <div>
                                            <div style={{ fontWeight: 500, fontSize: '13px' }}>{file.name}</div>
                                            <div style={{ fontSize: '11px', color: '#9ca3af' }}>{formatSize(file.size)}</div>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeFile(index)}
                                        style={{
                                            background: 'none', border: 'none',
                                            color: '#dc2626', cursor: 'pointer', fontSize: '16px'
                                        }}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                        </div>
                        <button
                            className="btn-primary"
                            onClick={handleUpload}
                            disabled={uploading}
                        >
                            {uploading ? 'Se uploadează...' : `Trimite ${newFiles.length} ${newFiles.length === 1 ? 'fișier' : 'fișiere'}`}
                        </button>
                    </>
                )}
            </div>
            <div className="card" style={{ padding: 0, marginTop: 24 }}>
            <ChatPanel shipmentId={parseInt(shipmentId)} />
        </div>
        </div>
    );
}

export default ClientShipmentDetail;