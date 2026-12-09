/**
 * ============================================
 * CONFIGURACIÓN DE AXIOS - API CLIENT
 * ============================================
 * Este archivo configura Axios para hacer peticiones HTTP al backend
 * Axios es una librería para hacer peticiones HTTP de forma sencilla
 */

// Importar axios
import axios from 'axios';
import { API_URL } from './config';
import { getStorageString, setSanitizedStorageString } from '../utils/storage';

let refreshPromise = null;

/**
 * URL base del backend API
 * Todas las peticiones se harán a esta URL base
 * Ejemplo: http://localhost:5000/api/productos
 */

/**
 * Crear instancia de axios con configuración base
 * Esta instancia se usará en todos los servicios de la aplicación
 */
const apiClient = axios.create({
  baseURL: API_URL,              // URL base del backend
  timeout: 30000,                // Timeout aumentado a 30 segundos
  headers: {
    'Content-Type': 'application/json', // Tipo de contenido por defecto
  },
  // Permitir cuerpos y respuestas muy grandes (Infinity admite transferencias grandes)
  maxContentLength: Infinity,
  maxBodyLength: Infinity,
});

/**
 * INTERCEPTOR DE PETICIONES (Request Interceptor)
 * Se ejecuta ANTES de enviar cada petición al servidor
 * Útil para agregar el token JWT automáticamente a cada petición
 */
apiClient.interceptors.request.use(
  (config) => {
    // Obtener el token del localStorage
    const token = getStorageString('token');
    
    // Si existe un token, agregarlo al header Authorization
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => {
    // Manejar error antes de enviar la petición
    console.error('❌ Error en petición:', error);
    return Promise.reject(error);
  }
);

/**
 * INTERCEPTOR DE RESPUESTAS (Response Interceptor)
 * Se ejecuta DESPUÉS de recibir una respuesta del servidor
 * Útil para manejar errores globalmente (ej: token expirado)
 */
apiClient.interceptors.response.use(
  (response) => {
    // Si la respuesta es exitosa (status 2xx), simplemente retornarla
    return response;
  },
  async (error) => {
    // Manejar errores de respuesta (status 4xx, 5xx)
    
    if (error.response) {
      // El servidor respondió con un código de error
      const { status, data } = error.response;
      
      // Token expirado o inválido (401 Unauthorized)
      if (status === 401 && error.config && !error.config._retry && !error.config.url?.endsWith('/auth/refresh')) {
        const refreshToken = getStorageString('refreshToken');
        if (refreshToken) {
          error.config._retry = true;
          refreshPromise ||= apiClient.post('/auth/refresh', { refreshToken })
            .then((refreshResponse) => {
              const tokens = refreshResponse.data?.data || refreshResponse.data;
              setSanitizedStorageString('token', tokens.token);
              if (tokens.refreshToken) {
                setSanitizedStorageString('refreshToken', tokens.refreshToken);
              }
              return tokens.token;
            })
            .finally(() => {
              refreshPromise = null;
            });

          try {
            const token = await refreshPromise;
            error.config.headers.Authorization = `Bearer ${token}`;
            return apiClient.request(error.config);
          } catch (refreshError) {
            console.error('⚠️ No se pudo renovar la sesión:', refreshError.message);
          }
        }

        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
      
      // Acceso denegado (403 Forbidden)
      if (status === 403) {
        console.error('⛔ Acceso denegado');
      }
      
      // Recurso no encontrado (404 Not Found)
      if (status === 404) {
        console.error('🔍 Recurso no encontrado');
      }
      
      // Error del servidor (500 Internal Server Error)
      if (status === 500) {
        console.error('💥 Error interno del servidor');
      }
      
      // Mostrar mensaje de error
      console.error('❌ Error:', data.message || 'Error desconocido');
    } else if (error.request) {
      // La petición se hizo pero no hubo respuesta
      console.error('📡 No se pudo conectar con el servidor');
      console.error('Verifica que el backend esté corriendo en', API_URL);
    } else {
      // Error al configurar la petición
      console.error('⚙️ Error al configurar la petición:', error.message);
    }
    
    return Promise.reject(error);
  }
);

/**
 * Función helper para subir archivos (multipart/form-data)
 * Útil para subir imágenes de productos
 * 
 * @param {string} url - URL del endpoint
 * @param {FormData} formData - Datos del formulario con archivos
 * @returns {Promise} - Promesa con la respuesta del servidor
 */
export const uploadFile = (url, formData) => {
  return apiClient.post(url, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
};

/**
 * Función helper para descargar archivos
 * 
 * @param {string} url - URL del archivo
 * @returns {Promise} - Promesa con los datos del archivo
 */
export const downloadFile = (url) => {
  return apiClient.get(url, {
    responseType: 'blob', // Tipo de respuesta para archivos
  });
};


// Exportar la instancia configurada de axios
export default apiClient;