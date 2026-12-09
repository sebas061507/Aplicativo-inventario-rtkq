import { apiSlice } from './API.ts';

export type Rol = {
  id: number;
  rol: string;
  activo: boolean;
};

export const rolesApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getRoles: builder.query<Rol[], void>({
      query: () => '/bibliotecario/roles',
      providesTags: ['Roles'],
    }),
    getRolById: builder.query<Rol, number | string>({
      query: (id) => `/bibliotecario/roles/${id}`,
      providesTags: ['Roles'],
    }),
    createRol: builder.mutation<Rol, { rol: string }>({
      query: (nuevoRol) => ({
        url: '/bibliotecario/roles',
        method: 'POST',
        body: nuevoRol,
      }),
      invalidatesTags: ['Roles'],
    }),
    updateRol: builder.mutation<Rol, { id: number | string; rol: string }>({
      query: ({ id, rol }) => ({
        url: `/bibliotecario/roles/${id}`,
        method: 'PUT',
        body: { rol },
      }),
      invalidatesTags: ['Roles'],
    }),
    patchRol: builder.mutation<{ message: string; rol: Rol }, number | string>({
      query: (id) => ({
        url: `/bibliotecario/roles/${id}`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Roles'],
    }),
  }),
});

export const {
  useGetRolesQuery,
  useGetRolByIdQuery,
  useCreateRolMutation,
  useUpdateRolMutation,
  usePatchRolMutation,
} = rolesApi;
