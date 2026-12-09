import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface Libro {
  id: number;
  nombre: string;
  sinopsis: string;
  autor: string;
  fecha_publicacion: string | null;
  edicion: string;
  portada: string;
  activo: boolean;
}

interface LibroState {
  libroSeleccionado: Libro | null;
  modoEdicion: boolean;
  filtro: string;
}

const initialState: LibroState = {
  libroSeleccionado: null,
  modoEdicion: false,
  filtro: "",
};

export const libroSlice = createSlice({
  name: "libros",

  initialState,

  reducers: {

    // Guardar el libro sobre el que está trabajando el usuario
    seleccionarLibro: (
      state,
      action: PayloadAction<Libro>
    ) => {
      state.libroSeleccionado = action.payload;
    },

    // Quitar el libro seleccionado
    limpiarLibroSeleccionado: (state) => {
      state.libroSeleccionado = null;
    },

    // Activar modo edición
    activarEdicion: (state) => {
      state.modoEdicion = true;
    },

    // Desactivar modo edición
    desactivarEdicion: (state) => {
      state.modoEdicion = false;
    },

    // Guardar el texto utilizado para filtrar/buscar libros
    cambiarFiltro: (
      state,
      action: PayloadAction<string>
    ) => {
      state.filtro = action.payload;
    },

  },
});

export const {
  seleccionarLibro,
  limpiarLibroSeleccionado,
  activarEdicion,
  desactivarEdicion,
  cambiarFiltro,
} = libroSlice.actions;

export default libroSlice.reducer;