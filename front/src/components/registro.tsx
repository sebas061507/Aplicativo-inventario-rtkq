import { useState, type FormEvent } from 'react';
import { useRegisterMutation, type UsuarioAutenticado } from '../api/authApi';
import { getApiErrorMessage } from '../api/errorMessage';

type RegistroProps = {
  onRegister: (user: UsuarioAutenticado) => void;
  onLogin: () => void;
};

type FormularioRegistro = {
  nombre: string;
  documentoIdentidad: string;
  email: string;
  telefono: string;
  password: string;
};

export default function RegistroPage({ onRegister, onLogin }: RegistroProps) {
  const [form, setForm] = useState<FormularioRegistro>({
    nombre: '',
    documentoIdentidad: '',
    email: '',
    telefono: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [register, { isLoading }] = useRegisterMutation();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      const { token, usuario } = await register(form).unwrap();
      localStorage.setItem('token', token);
      onRegister(usuario);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo completar el registro.'));
    }
  };

  const updateField = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-mark">B</div>
        <span className="section-kicker">Biblioteca · registro</span>
        <h1>Únete a la<br /><em>biblioteca.</em></h1>
        <p>Crea una cuenta de cliente para gestionar tus solicitudes y alquileres.</p>
        {error && <div className="notice error" role="alert">{error}</div>}
        <form onSubmit={submit} className="login-form">
          <label>Nombre completo<input autoComplete="name" name="nombre" onChange={updateField} required value={form.nombre} /></label>
          <label>Documento de identidad<input name="documentoIdentidad" onChange={updateField} required value={form.documentoIdentidad} /></label>
          <label>Correo electrónico<input autoComplete="email" name="email" onChange={updateField} required type="email" value={form.email} /></label>
          <label>Teléfono<input autoComplete="tel" name="telefono" onChange={updateField} type="tel" value={form.telefono} /></label>
          <label>Contraseña<input autoComplete="new-password" maxLength={100} minLength={8} name="password" onChange={updateField} required type="password" value={form.password} /></label>
          <button className="pill-button primary full" disabled={isLoading}>
            {isLoading ? 'Creando cuenta...' : 'Crear cuenta de cliente'}
          </button>
          <button className="pill-button secondary full" onClick={onLogin} type="button">
            Ya tengo una cuenta
          </button>
        </form>
      </section>
    </main>
  );
}
