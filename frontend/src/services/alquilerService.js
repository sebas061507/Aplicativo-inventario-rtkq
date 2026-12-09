import api from './apiClient';

async function request(url, options = {}) {
    try {
        const response = await api.request({
            url,
            ...options
        });
        return response.data;
    } catch (error) {
        throw new Error(
            error.response?.data?.error
            || error.response?.data?.message
            || error.message
            || 'No se pudo completar la operación.'
        );
    }
}

const obtenerAlquileres = () => request('/alquileres', { method: 'GET' });
const obtenerEstadisticasAlquileres = () => request('/bibliotecario/alquileres/estadisticas', { method: 'GET' });
const obtenerAlquilerPorId = (id) => request(`/alquileres/${id}`, { method: 'GET' });
const crearAlquiler = (alquiler) => request('/alquileres', {
    method: 'POST',
    data: alquiler
});
const actualizarAlquiler = (id, alquiler) => request(`/alquileres/${id}`, {
    method: 'PATCH',
    data: alquiler
});
const terminarAlquiler = (id) => request(`/alquileres/${id}/terminar`, { method: 'POST' });

export {
    obtenerAlquileres,
    obtenerEstadisticasAlquileres,
    obtenerAlquilerPorId,
    crearAlquiler,
    actualizarAlquiler,
    terminarAlquiler
};
