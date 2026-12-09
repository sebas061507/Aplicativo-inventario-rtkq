import { apiSlice } from './API.ts';

export type Usuario = {
  id: number;
  nombre: string;
  documentoIdentidad: string;
  email: string;
  telefono?: string;
  rol: string;
  activo: boolean;
};

export type DatosUsuario = {
  nombre: string;
  documentoIdentidad: string;
  rol: string;
  email: string;
  password?: string;
  telefono?: string;
};

export const usuarioApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getUsuarios: builder.query<Usuario[], void>({
      query: () => '/bibliotecario/usuarios',
      providesTags: ['Usuarios'],
    }),
    getClientes: builder.query<Usuario[], void>({
      query: () => '/auxiliar/clientes',
      providesTags: ['Usuarios'],
    }),
    getUsuarioById: builder.query<Usuario, number | string>({
      query: (id) => `/bibliotecario/usuarios/${id}`,
      providesTags: ['Usuarios'],
    }),
    getEstadisticasUsuarios: builder.query<unknown, void>({
      query: () => '/bibliotecario/usuarios/estadisticas',
      providesTags: ['Usuarios'],
    }),
    createUsuario: builder.mutation<Usuario, DatosUsuario>({
      query: (nuevoUsuario) => ({
        url: '/bibliotecario/usuarios',
        method: 'POST',
        body: nuevoUsuario,
      }),
      invalidatesTags: ['Usuarios'],
    }),
    updateUsuario: builder.mutation<Usuario, { id: number | string; actualizado: DatosUsuario }>({
      query: ({ id, actualizado }) => ({
        url: `/bibliotecario/usuarios/${id}`,
        method: 'PUT',
        body: actualizado,
      }),
      invalidatesTags: ['Usuarios'],
    }),
    patchUsuario: builder.mutation<{ message: string }, number | string>({
      query: (id) => ({
        url: `/bibliotecario/usuarios/${id}`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Usuarios'],
    }),
  }),
});

export const {
  useGetUsuariosQuery,
  useGetClientesQuery,
  useLazyGetUsuariosQuery,
  useGetUsuarioByIdQuery,
  useGetEstadisticasUsuariosQuery,
  useLazyGetEstadisticasUsuariosQuery,
  useCreateUsuarioMutation,
  useUpdateUsuarioMutation,
  usePatchUsuarioMutation,
} = usuarioApi;

export default apiSlice.reducer;
