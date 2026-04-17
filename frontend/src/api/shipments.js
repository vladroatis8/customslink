import API from './axios';

// Toate dosarele
export const getAllShipments = async () => {
    const response = await API.get('/shipments');
    return response.data;
};

// Dosarele unui client
export const getShipmentsByClient = async (clientId) => {
    const response = await API.get(`/shipments/client/${clientId}`);
    return response.data;
};

// Un dosar specific
export const getShipmentById = async (id) => {
    const response = await API.get(`/shipments/${id}`);
    return response.data;
};

// Creare dosar
export const createShipment = async (shipmentData) => {
    const response = await API.post('/shipments', shipmentData);
    return response.data;
};

// Actualizare dosar
export const updateShipment = async (id, shipmentData) => {
    const response = await API.put(`/shipments/${id}`, shipmentData);
    return response.data;
};

// Schimbare status
export const updateShipmentStatus = async (id, status) => {
    const response = await API.patch(`/shipments/${id}/status`, { status });
    return response.data;
};

// Stergere dosar
export const deleteShipment = async (id) => {
    const response = await API.delete(`/shipments/${id}`);
    return response.data;
};
