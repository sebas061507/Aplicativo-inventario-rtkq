/**
 * servicio de autenticacion
 */

import api from './apiClient.js';
import {
  getStorageJson,
  getStorageString,
  setSanitizedStorageItem,
  setSanitizedStorageString,
} from '../utils/storage';
const { request } = require('./requestService');

const authService = {

    register: async (userData) => {
        try {
            const response = await api.post('/register', userData);
            const authData = response.data?.data || response.data;

            if(response.data?.success && authData) {
                if(authData.token) {
                    setSanitizedStorageString('token', authData.token);
                }

                if(authData.refreshToken) {
                    setSanitizedStorageString('refreshToken', authData.refreshToken);
                }

                if(authData.usuario) {
                    setSanitizedStorageItem('user', authData.usuario);
                }

                return authData;
            }
        }catch(error) {
            throw error.response?.data || { success: false, message: 'Error de conexión'};
        }
    },

    login: async(email, password) => {
        try {
            const response = await api.post('/login', {email, password});
            const authData = response.data.data || response.data;  

            if (authData.token) {
                setSanitizedStorageString('token', authData.token);
            }
            if (authData.refreshToken) {
                setSanitizedStorageString('refreshToken', authData.refreshToken);
            }
            if (authData.usuario) {
                setSanitizedStorageItem('user', authData.usuario);
            }
            return authData;
        }catch(error) {
            throw error.response?.data || { success: false, message: 'Error de conexión'};
        }
    },
    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
    },

    getProfile: async () => {
        try {
        const response = await api.get('/auth/me');
        return response.data.data || response.data;
        } catch (error) {
        throw error.response?.data || { success: false, message: 'Error de conexión' };
        }
    },

    updateProfile: async (userData) => {
        try {
        const response = await api.put('/auth/me', userData);
        
        // Actualizar usuario en localStorage
        if (response.data.success) {
            setSanitizedStorageItem('user', response.data.data.usuario);
        }
        
        return response.data.data;
        } catch (error) {
        throw error.response?.data || { success: false, message: 'Error de conexión' };
        }
    },

    changePassword: async (currentPassword, newPassword) => {
        try {
        const response = await api.put('/auth/change-password', {
            passwordActual: currentPassword,
            passwordNueva: newPassword,
        });
        return response.data;
        } catch (error) {
        throw error.response?.data || { success: false, message: 'Error de conexión' };
        }
    },

    getCurrentUser: () => {
        return getStorageJson('user');
    },

    isAuthenticated: () => {
        return !!getStorageString('token');
    },

    isBibliotecario: () => {
        const user = authService.getCurrentUser();
        return user?.rol === 'bibliotecario';
    },

    isCliente: () => {
        const user = authService.getCurrentUser();
        return user?.rol === 'cliente';
    }
}

export default authService;