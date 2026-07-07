import API from './axios';

/**
 * Uploadează mai multe documente NORMALE pentru un dosar.
 * Trimite fiecare fișier separat la document-service.
 *
 * @param shipmentId   ID-ul dosarului
 * @param files        Array de File objects
 * @param shipmentType IMPORT sau EXPORT (din shipment.type)
 */
export const uploadDocuments = async (shipmentId, files, shipmentType) => {
    if (!shipmentType) {
        throw new Error('shipmentType (IMPORT/EXPORT) este obligatoriu pentru upload');
    }

    const results = [];

    for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('shipmentId', shipmentId);
        formData.append('documentType', guessDocumentType(file.name));
        formData.append('shipmentType', shipmentType);

        const response = await API.post('/documents/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        results.push(response.data);
    }

    return results;
};

/**
 * Uploadează DECLARAȚIA VAMALĂ (documentul final) pentru un dosar.
 * Backend-ul setează automat documentType: DVI (import) sau DVE (export)
 * și salvează fișierul în folderul finale/{import|export}/{shipmentId}/.
 *
 * @param shipmentId   ID-ul dosarului
 * @param file         File object — declarația vamală (PDF de la DTI/AES)
 * @param shipmentType IMPORT sau EXPORT
 */
export const uploadFinalDocument = async (shipmentId, file, shipmentType) => {
    if (!shipmentType) {
        throw new Error('shipmentType (IMPORT/EXPORT) este obligatoriu');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('shipmentId', shipmentId);
    formData.append('shipmentType', shipmentType);

    const response = await API.post('/documents/upload-final', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
};

/**
 * Descarcă un document și-l deschide în browser (sau forțează download).
 * Folosește responseType: 'blob' ca să poată gestiona PDF-uri și imagini binare.
 *
 * @param documentId       ID-ul documentului
 * @param originalFilename Numele original (pentru "Save As")
 */
export const downloadDocument = async (documentId, originalFilename) => {
    const response = await API.get(`/documents/download/${documentId}`, {
        responseType: 'blob'
    });

    // Creează un URL temporar din blob și-l deschide în tab nou
    const blob = new Blob([response.data], {
        type: response.headers['content-type'] || 'application/octet-stream'
    });
    const url = window.URL.createObjectURL(blob);

    // Pentru PDF-uri și imagini → deschide în tab nou (preview)
    // Pentru altele → forțează download cu numele original
    const contentType = response.headers['content-type'] || '';
    if (contentType.includes('pdf') || contentType.includes('image')) {
        window.open(url, '_blank');
    } else {
        const a = document.createElement('a');
        a.href = url;
        a.download = originalFilename || `document_${documentId}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    // Curăță URL-ul după 1 minut (timp suficient să se încarce)
    setTimeout(() => window.URL.revokeObjectURL(url), 60000);
};

/**
 * Lansează analiza AI pentru un dosar.
 */
export const analyzeShipment = async (shipmentId) => {
    const response = await API.post(`/documents/analyze/${shipmentId}`);
    return response.data;
};

/**
 * Obține analiza AI existentă pentru un dosar.
 */
export const getAnalysis = async (shipmentId) => {
    const response = await API.get(`/documents/analysis/${shipmentId}`);
    return response.data;
};

/**
 * Intreaba AI despre un dosar (CAG simplu — context din ultima analiza).
 */
export const askAi = async (shipmentId, question) => {
    const response = await API.post(`/documents/ask/${shipmentId}`, { question });
    return response.data; // { answer, shipmentId }
};

export const updateAnalysis = async (shipmentId, fields) => {
    const response = await API.put(`/documents/analysis/${shipmentId}`, fields);
    return response.data;
};

/**
 * Listează documentele unui dosar.
 */
export const getDocuments = async (shipmentId) => {
    const response = await API.get(`/documents/shipment/${shipmentId}`);
    return response.data;
};

/**
 * Șterge toate documentele unui dosar.
 */
export const deleteAllDocuments = async (shipmentId) => {
    const response = await API.delete(`/documents/shipment/${shipmentId}`);
    return response.data;
};

/**
 * Verifică statusul AI (Gemini).
 */
export const getAiStatus = async () => {
    const response = await API.get('/documents/ai/status');
    return response.data;
};

/**
 * Ghicește tipul documentului din numele fișierului.
 * Folosit DOAR pentru documentele normale — declarația vamală
 * primește DVI/DVE automat din backend.
 */
function guessDocumentType(filename) {
    const name = filename.toLowerCase();
    if (name.includes('factura') || name.includes('invoice') || name.includes('rechnung')) return 'FACTURA';
    if (name.includes('cmr')) return 'CMR';
    if (name.includes('packing') || name.includes('specificat')) return 'PACKING_LIST';
    if (name.includes('certificat') || name.includes('origin') || name.includes('eur')) return 'CERTIFICAT_ORIGINE';
    if (name.includes('proforma')) return 'PROFORMA';
    if (name.includes('lieferschein') || name.includes('delivery')) return 'DELIVERY_NOTE';
    if (name.includes('aviz')) return 'AVIZ';
    return 'ALTUL';
}