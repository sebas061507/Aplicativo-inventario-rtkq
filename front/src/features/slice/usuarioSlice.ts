import { createSlice, type PayloadAction} from '@reduxjs/toolkit'

export interface Usuario{
    id: number,
    nombre: string,
    documentoIdentidad: string,
    rolId: number,
    email: string,
    password: string,
    telefono: number,
    activo: boolean
}

interface UsuarioState {
    usuarioSeleccionado: Usuario | null,
    modoEdicion: boolean,
    filtro: string
}

const initialState: UsuarioState = {
    usuarioSeleccionado: null,
    modoEdicion: false,
    filtro: ""
}

export const usuarioSlice = createSlice({
    name: 'Usuarios',
    initialState,

    reducers: {
        seleccionarUsuario: (
            state, action: PayloadAction<Usuario>
        ) => {
            state.usuarioSeleccionado = action.payload;
        },

        limpiarUsuarioSeleccionado: (state) => {
            state.usuarioSeleccionado = null;
        },

        activarEdicion: (state) => {
            state.modoEdicion = true;
        },

        desactivarEdicion: (state) => {
            state.modoEdicion = false;
        },

        cambiaFiltro: (
            state,
            action: PayloadAction<string>
        ) => {
            state.filtro = action.payload;
        },
    },
});

export const {
    seleccionarUsuario,
    limpiarUsuarioSeleccionado,
    activarEdicion,
    desactivarEdicion,
    cambiaFiltro,
} = usuarioSlice.actions;

export default usuarioSlice.reducer;