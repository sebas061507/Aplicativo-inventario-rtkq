import { createSlice, type PayloadAction } from '@reduxjs/toolkit'


export type EstadoSolicitud =
  | 'pendiente'
  | 'aceptada'
  | 'rechazada'
  | 'terminada';

export interface Solicitud {
    id: number,
    clienteId: number,
    activo: boolean,
    estado: EstadoSolicitud,
}
interface SolicitudState {
    solicitudSeleccionada: Solicitud | null,
    modoEdicion: boolean;
    filtro: string
}
const initialState: SolicitudState = {
    solicitudSeleccionada: null,
    modoEdicion: false,
    filtro: "",
}

export const solicitudSlice = createSlice({
    name: 'solicitudes',
    initialState,
    reducers: {
        seleccionarSolicitud: (
            state,
            action: PayloadAction<Solicitud>
        ) => {
            state.solicitudSeleccionada = action.payload;
        },

        limpiarSolicitudSeleccionada: (state) => {
            state.solicitudSeleccionada = null;
        },

        activarEdicion: (state) => {
            state.modoEdicion = true;
        },

        desactivarEdicion: (state) => {
            state.modoEdicion = false;
        }
    }
})

