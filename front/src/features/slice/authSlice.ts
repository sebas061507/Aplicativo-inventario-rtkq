import {
  createSlice,
  type PayloadAction
} from "@reduxjs/toolkit";


export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  rol: string;
}


interface AuthState {
  usuario: Usuario | null;
  token: string | null;
}


const initialState: AuthState = {
  usuario: null,
  token: null,
};


const authSlice = createSlice({

  name: "auth",

  initialState,

  reducers: {

    setCredentials: (
      state,
      action: PayloadAction<{
        usuario: Usuario;
        token: string;
      }>
    ) => {

      state.usuario = action.payload.usuario;
      state.token = action.payload.token;

    },


    logout: (state) => {

      state.usuario = null;
      state.token = null;

    },

  },

});


export const {
  setCredentials,
  logout
} = authSlice.actions;


export default authSlice.reducer;