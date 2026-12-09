/**
 * servicio de solicitudes de alquiler
 */

import api from '../services/apiClient';

const solicitudApi = '/solicitudes';

const errorMessage = (error) => (
  error.response?.data?.error
  || error.response?.data?.message
  || error.message
  || 'No se pudo completar la solicitud.'
);

export async function obtenerSolicitudes() {
  try {
    const response = await api.get(solicitudApi);
    return response.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}

export async function obtenerEstadisticasSolicitudes() {
  try {
    const response = await api.get('/bibliotecario/solicitudes/estadisticas');
    return response.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}

export async function crearSolicitud({ libroId, cantidad, libros }) {
  const items = Array.isArray(libros) && libros.length ? libros : [{ libroId, cantidad }];
  if (!items.length || items.some((item) => !Number.isInteger(Number(item.libroId)) || !Number.isInteger(Number(item.cantidad)) || Number(item.cantidad) < 1)) {
    throw new Error('Los libros y cantidades de la solicitud no son válidos.');
  }
  try {
    const response = await api.post(solicitudApi, {
      libros: items.map((item) => ({
        libroId: Number(item.libroId),
        cantidad: Number(item.cantidad)
      }))
    });
    return response.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}

export async function aceptarSolicitud(id) {
  try {
    const response = await api.patch(`${solicitudApi}/${id}/aceptar`);
    return response.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}

export async function rechazarSolicitud(id) {
  try {
    const response = await api.patch(`${solicitudApi}/${id}/rechazar`);
    return response.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}

export async function crearAlquilerDesdeSolicitud(id) {
  try {
    const response = await api.post(`${solicitudApi}/${id}/alquiler`);
    return response.data;
  } catch (error) {
    throw new Error(errorMessage(error));
  }
}
