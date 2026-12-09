import { apiSlice } from './API.ts';
import type { Libro } from '../features/slice/libroSlice';

export const libroApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
      getLibros: builder.query<Libro[], void>({
        query: () => "/libros",
        providesTags:['Libros']
      }),
      getLibroById: builder.query({
        query: (id) => `/libros/${id}`,
        providesTags: ['Libros']
      }),
      createLibro: builder.mutation({
        query: (nuevoLibro) => ({
          url: '/bibliotecario/libros',
          method: 'POST',
          body: nuevoLibro,
        }),
        invalidatesTags:['Libros']
      }),
      updateLibro: builder.mutation({
        query: ({id, libroNow}) => ({
          url: `/bibliotecario/libros/${id}`,
          method: 'PUT',
          body: libroNow
        }),
        invalidatesTags: ['Libros']
      }),
      patchLibro: builder.mutation<
        { message: string; libro: { id: number; activo: boolean } },
        { id: number; activo: boolean }>
        ({
        query: ({ id, activo }) => ({
          url: `/bibliotecario/libros/${id}`,
          method: 'PATCH',
          body: { activo },
        }),
        invalidatesTags: ['Libros']
      }),
      uploadPortada: builder.mutation<{ portada: string }, File>({
        query: (file) => {
          const body = new FormData();
          body.append('portada', file);
          return {
            url: '/libros/portada',
            method: 'POST',
            body,
          };
        },
      }),
      getEstadisticasLibros: builder.query<unknown, void>({
        query: () => '/bibliotecario/libros/estadisticas',
        providesTags: ['Libros']
      })
    }),
})

export const {
  useGetLibrosQuery,
  useLazyGetLibrosQuery,
  useGetLibroByIdQuery,
  useLazyGetEstadisticasLibrosQuery,
  useCreateLibroMutation,
  useUpdateLibroMutation,
  usePatchLibroMutation,
  useUploadPortadaMutation,
  useGetEstadisticasLibrosQuery,
} = libroApi;

export default libroApi.reducer;
