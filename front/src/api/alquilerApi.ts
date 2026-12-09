import { apiSlice } from './API.ts';
import { getRolePrefix, type RolUsuario } from './rolePrefix';

export type AlquilerActualizado = {
  devoluciones?: Array<{ libroId: number; cantidadDevuelta: number }>;
  cantidadDevuelta?: number;
  estado?: string;
};

export const alquilerApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getAlquileres: builder.query<any[], void>({
      query: () => '/alquileres',
      providesTags: ['Alquileres'],
    }),
    getAlquilerById: builder.query<any, number | string>({
      query: (id) => `/alquileres/${id}`,
      providesTags: ['Alquileres'],
    }),
    getEstadisticasAlquileres: builder.query<unknown, void>({
      query: () => '/bibliotecario/alquileres/estadisticas',
      providesTags: ['Alquileres'],
    }),
    createAlquiler: builder.mutation<any, Record<string, unknown>>({
      query: (nuevoAlquiler) => ({
        url: '/alquileres',
        method: 'POST',
        body: nuevoAlquiler,
      }),
      invalidatesTags: ['Alquileres', 'Libros'],
    }),
    updateAlquiler: builder.mutation<any, {
      id: number | string;
      actualizado: AlquilerActualizado;
      rol: RolUsuario;
    }>({
      query: ({ id, actualizado }) => ({
        url: `/alquileres/${id}`,
        method: 'PATCH',
        body: actualizado,
      }),
      invalidatesTags: ['Alquileres', 'Libros'],
    }),
    finishAlquiler: builder.mutation<any, number | string>({
      query: (id) => ({
        url: `/alquileres/${id}/terminar`,
        method: 'PUT',
      }),
      invalidatesTags: ['Alquileres'],
    }),
  }),
});

export const {
  useGetAlquileresQuery,
  useLazyGetAlquileresQuery,
  useGetAlquilerByIdQuery,
  useGetEstadisticasAlquileresQuery,
  useLazyGetEstadisticasAlquileresQuery,
  useCreateAlquilerMutation,
  useUpdateAlquilerMutation,
  useFinishAlquilerMutation,
} = alquilerApi;

export default apiSlice.reducer;
