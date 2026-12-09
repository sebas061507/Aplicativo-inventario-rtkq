import { apiSlice } from './API.ts';
import { getRolePrefix } from './rolePrefix';

export const solicitudApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getSolicitudes: builder.query({
      query: (rol?: string) => `${getRolePrefix(rol)}/solicitudes`,
      providesTags: ['Solicitudes'],
    }),
    getSolicitudById: builder.query({
      query: ({ id, rol }: { id: number | string; rol?: string }) =>
        `${getRolePrefix(rol)}/solicitudes/${id}`,
      providesTags: ['Solicitudes'],
    }),
    getEstadisticasSolicitudes: builder.query<unknown, void>({
      query: () => '/bibliotecario/solicitudes/estadisticas',
      providesTags: ['Solicitudes'],
    }),
    createSolicitud: builder.mutation({
      query: ({ data, rol }: { data: any; rol?: string }) => ({
        url: `${getRolePrefix(rol)}/solicitudes`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Solicitudes'],
    }),
    aceptarSolicitud: builder.mutation({
      query: ({ id, rol }: { id: number | string; rol?: string }) => ({
        url: `${getRolePrefix(rol)}/solicitudes/${id}/aceptar`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Solicitudes'],
    }),
    rechazarSolicitud: builder.mutation({
      query: ({ id, rol, motivo }: { id: number | string; rol?: string; motivo?: string }) => ({
        url: `${getRolePrefix(rol)}/solicitudes/${id}/rechazar`,
        method: 'PATCH',
        body: motivo ? { motivo } : undefined,
      }),
      invalidatesTags: ['Solicitudes'],
    }),
    crearAlquilerDesdeSolicitud: builder.mutation({
      query: ({ id, rol, ...datos }: { id: number | string; rol?: string; [key: string]: any }) => ({
        url: `${getRolePrefix(rol)}/solicitudes/${id}/alquiler`,
        method: 'POST',
        body: datos,
      }),
      // Actualiza solicitudes, alquileres y stock de libros al mismo tiempo
      invalidatesTags: ['Solicitudes', 'Alquileres', 'Libros'],
    }),
  }),
});

export const {
  useGetSolicitudesQuery,
  useLazyGetSolicitudesQuery,
  useGetSolicitudByIdQuery,
  useGetEstadisticasSolicitudesQuery,
  useLazyGetEstadisticasSolicitudesQuery,
  useCreateSolicitudMutation,
  useAceptarSolicitudMutation,
  useRechazarSolicitudMutation,
  useCrearAlquilerDesdeSolicitudMutation,
} = solicitudApi;
