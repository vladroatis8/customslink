import axios from 'axios';

// baseURL gol = same-origin: cererile merg catre serverul de unde s-a incarcat pagina.
// Asta permite accesul de pe orice device din retea (cross-machine deployment).
const API = axios.create({
    baseURL: ''
});

// La fiecare request, adaugă token-ul JWT în header
API.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Dacă primim 401 (neautorizat), ștergem token-ul și redirectăm la login
API.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('role');
            localStorage.removeItem('userId');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default API;
