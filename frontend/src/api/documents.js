import API from './axios';

/**
 * Uploadează mai multe documente pentru un dosar.
 * Trimite fiecare fișier separat la document-service.
 */
export const uploadDocuments = async (shipmentId, files) => {
    const results = [];

    for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('documentType', guessDocumentType(file.name));

        const response = await API.post(`/documents/upload/${shipmentId}`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        results.push(response.data);
    }

    return results;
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
 * Listează documentele unui dosar.
 */
export const getDocuments = async (shipmentId) => {
    const response = await API.get(`/documents/shipment/${shipmentId}`);
    return response.data;
};

/**
 * Verifică statusul AI.
 */
export const getAiStatus = async () => {
    const response = await API.get('/documents/ai/status');
    return response.data;
};

/**
 * Ghicește tipul documentului din numele fișierului.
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