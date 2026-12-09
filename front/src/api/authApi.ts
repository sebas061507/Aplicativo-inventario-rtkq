import { apiSlice } from './API.ts';

export type UsuarioAutenticado = {
  id: number;
  nombre: string;
  documentoIdentidad: string;
  email: string;
  telefono?: string;
  rol: 'cliente' | 'auxiliar' | 'bibliotecario';
  activo?: boolean;
};

type AuthResponse = {
  token: string;
  usuario: UsuarioAutenticado;
};

export type DatosRegistro = {
  nombre: string;
  documentoIdentidad: string;
  email: string;
  telefono: string;
  password: string;
};

export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponse, { email: string; password: string }>({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
    }),
    register: builder.mutation<AuthResponse, DatosRegistro>({
      query: (user) => ({
        url: '/auth/register',
        method: 'POST',
        body: user,
      }),
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation } = authApi;
