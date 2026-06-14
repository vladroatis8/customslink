import API from './axios';

/**
 * Notificarile in-app ale unui client.
 * Rutate de nginx catre notification-service (/notifications).
 * userId = id-ul clientului din user-service (acelasi cu shipment.clientId).
 */
export const getNotifications = async (userId) => {
    const response = await API.get(`/notifications/client/${userId}`);
    return response.data;
};

/**
 * Marcheaza o notificare ca citita.
 */
export const markNotificationRead = async (id) => {
    await API.put(`/notifications/${id}/read`);
};
