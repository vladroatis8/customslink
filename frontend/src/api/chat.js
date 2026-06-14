import API from './axios';

// Istoricul de mesaje pentru un shipment (load la deschiderea chat-ului)
export const getMessages = async (shipmentId) => {
    const response = await API.get(`/chat/shipments/${shipmentId}/messages`);
    return response.data;
};

// Mesaje pentru AdminHome — doar de la clienti (admin-side)
export const getRecentMessages = async () => {
    const response = await API.get('/chat/recent');
    return response.data;
};

// Mesaje pentru ClientHome — mesaje de la admin in dosarele clientului
export const getRecentMessagesForClient = async (shipmentIds) => {
    if (!shipmentIds || shipmentIds.length === 0) return [];
    const params = shipmentIds.join(',');
    const response = await API.get(`/chat/recent-for-client?shipmentIds=${params}`);
    return response.data;
};