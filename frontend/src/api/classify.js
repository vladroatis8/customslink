import API from './axios';


 // Trimite o descriere de marfa la classification-service prin Java proxy.

export const classifyTaric = async (description) => {
    const response = await API.post('/documents/classify-taric', { description });
    return response.data;
};

// Trimite inputurile calculatorului la classification-service prin Java proxy.
export const calculateTariff = async (payload) => {
    const response = await API.post('/documents/calculate-tariff', payload);
    return response.data;
};