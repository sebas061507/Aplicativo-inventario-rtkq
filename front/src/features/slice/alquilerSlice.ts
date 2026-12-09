import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export interface DetalleAlquiler {
  id: number;
  alquilerId: number;
  libroId: number;
  cantidad: number;
  cantidadDevuelta: number;
  libro?: {
    id: number;
    nombre: string;
  };
}

export interface Alquiler {
  id: number;
  clienteId: number;
  fechaAlquiler: string;
  fechaDevolucion: string | null;
  fechaEsperadaDevolucion: string;
  activo: boolean;
  estado: string;
  detalles: {
    libros: DetalleAlquiler[];
  };
}

interface AlquilerState {
    alquilerSeleccionado: Alquiler | null;
    modoEdicion: boolean;
    filtro: string;
}

const initialState: AlquilerState = {
    alquilerSeleccionado: null,
    modoEdicion: false,
    filtro: "",
}

export const alquilerSlice = createSlice({
    name: 'alquileres',
    initialState,
    reducers: {
        seleccionarAlquiler: (
            state, action: PayloadAction<Alquiler>
        ) => {
            state.alquilerSeleccionado = action.payload;
        },

        limpiarAlquilerSeleccionado: (state) => {
            state.alquilerSeleccionado = null;
        },

        activarEdicion: (state) => {
            state.modoEdicion = true;
        },

        desactivarEdicion: (state) => {
            state.modoEdicion = false;
        },
    
        cambiarFiltro: (
            state,
            action: PayloadAction<string>
        ) => {
            state.filtro = action.payload;
        },
        
    }
});

export const {
    seleccionarAlquiler,
    limpiarAlquilerSeleccionado,
    activarEdicion,
    desactivarEdicion,
    cambiarFiltro,
} = alquilerSlice.actions;

export default alquilerSlice.reducer;