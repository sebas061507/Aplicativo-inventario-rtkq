import { useState, type FormEvent } from 'react';
import { useLoginMutation, type UsuarioAutenticado } from '../api/authApi';
import { getApiErrorMessage } from '../api/errorMessage';

type LoginProps = {
  onLogin: (user: UsuarioAutenticado) => void;
  onRegister: () => void;
};

export default function LoginPage({ onLogin, onRegister }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [login, { isLoading }] = useLoginMutation();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      const { token, usuario } = await login({ email, password }).unwrap();
      localStorage.setItem('token', token);
      onLogin(usuario);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo iniciar sesión.'));
    }
  };

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-mark">B</div>
        <span className="section-kicker">Biblioteca · acceso</span>
        <h1>Bienvenido<br /><em>de vuelta.</em></h1>
        <p>Ingresa para administrar tu colección y sus préstamos.</p>
        {error && <div className="notice error" role="alert">{error}</div>}
        <form onSubmit={submit} className="login-form">
          <label>
            Correo electrónico
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="tu@biblioteca.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label>
            Contraseña
            <input
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              required
              type="password"
              value={password}
            />
          </label>
          <button className="pill-button primary full" disabled={isLoading}>
            {isLoading ? 'Verificando...' : 'Entrar a la biblioteca'}
          </button>
          <button className="pill-button secondary full" onClick={onRegister} type="button">
            Crear cuenta
          </button>
        </form>
      </section>
    </main>
  );
}
