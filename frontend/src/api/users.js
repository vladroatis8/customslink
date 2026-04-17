import API from './axios';

// Toti userii
export const getAllUsers = async () => {
    const response = await API.get('/users');
    return response.data;
};

// Doar clientii
export const getAllClients = async () => {
    const response = await API.get('/users/clients');
    return response.data;
};

// Un user specific
export const getUserById = async (id) => {
    const response = await API.get(`/users/${id}`);
    return response.data;
};

// User dupa authId
export const getUserByAuthId = async (authId) => {
    const response = await API.get(`/users/by-auth/${authId}`);
    return response.data;
};

// Creare user
export const createUser = async (userData) => {
    const response = await API.post('/users', userData);
    return response.data;
};

// Actualizare user
export const updateUser = async (id, userData) => {
    const response = await API.put(`/users/${id}`, userData);
    return response.data;
};

// Stergere user
export const deleteUser = async (id) => {
    const response = await API.delete(`/users/${id}`);
    return response.data;
};
