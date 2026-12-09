/**
 * servicio de usuarios
 */

import { API_URL } from './config';

async function request(url, options = {}) {
  const token = localStorage.getItem('token');
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error || 'No se pudo completar la operación.');
  }

  return data;
}

const obtenerUsuarios = () => {
    return request(`${API_URL}/bibliotecario/usuarios`, { method: 'GET' });
}

const obtenerEstadisticasUsuarios = () => {
    return request(`${API_URL}/bibliotecario/usuarios/estadisticas`, { method: 'GET' });
}

const obtenerUsuarioPorId = (id) => {
    return request(`${API_URL}/bibliotecario/usuarios/${id}`, { method: 'GET' });
}

const crearUsuario = (usuario) => {
    return request(`${API_URL}/bibliotecario/usuarios`, {
        method: 'POST',
        body: JSON.stringify(usuario)
    })
}

const actualizarUsuario = (id, usuario) => {
    return request(`${API_URL}/bibliotecario/usuarios/${id}`, {
        method: 'PUT',
        body: JSON.stringify(usuario)
    })
}

const activarDesactivarUsuario = (id) => {
    return request(`${API_URL}/bibliotecario/usuarios/${id}/patch`, {
        method: 'PUT',
    })
}

export {
    obtenerUsuarios,
    obtenerEstadisticasUsuarios,
    obtenerUsuarioPorId,
    crearUsuario,
    actualizarUsuario,
    activarDesactivarUsuario
};
