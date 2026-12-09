import { API_URL } from './config';

const api = `${API_URL}/libros`;

const authHeaders = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || 'No se pudo completar la operación.');
  return data;
}

export function obtenerLibros() {
  return request(api);
}

export function obtenerEstadisticasLibros() {
  return request(`${API_URL}/bibliotecario/libros/estadisticas`);
}

export function crearLibro(libro) {
  return request(api, { method: 'POST', body: JSON.stringify(libro) });
}

export function actualizarLibro(id, libro) {
  return request(`${api}/${id}`, { method: 'PUT', body: JSON.stringify(libro) });
}

export function activarDesactivarLibro(id) {
  return request(`${api}/${id}`, { method: 'PATCH' });
}

export async function subirPortada(file) {
  const formData = new FormData();
  formData.append('portada', file);
  const response = await fetch(`${api}/portada`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || 'No se pudo subir la portada.');
  return data.portada;
}
