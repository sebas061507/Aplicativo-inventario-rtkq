import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../services/config.js';

function LoginPage({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'No se pudo iniciar sesión.');
      localStorage.setItem('token', data.token);
      onLogin(data.usuario);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-mark">B</div>
        <span className="section-kicker">Biblioteca · acceso</span>
        <h1>Bienvenido<br /><em>de vuelta.</em></h1>
        <p>Ingresa para administrar tu colección y sus préstamos.</p>
        {error && <div className="notice error">{error}</div>}
        <form onSubmit={submit} className="login-form">
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@biblioteca.com" required /></label>
          <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" required /></label>
          <button className="pill-button primary full" disabled={loading}>{loading ? 'Verificando...' : 'Entrar a la biblioteca'}</button>
          <Link className="pill-button secondary full" to="/registro">Crear cuenta</Link>
          <button className="pill-button tertiary full" type="button">¿Olvidaste tu contraseña?</button>
        </form>
      </section>
    </main>
  );
}

export default LoginPage;
