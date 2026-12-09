import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from '../services/config.js';

export default function RegistroPage({ onRegister }) {
  const [form, setForm] = useState({
    nombre: '',
    documentoIdentidad: '',
    email: '',
    telefono: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const updateField = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'No se pudo completar el registro.');
      localStorage.setItem('token', data.token);
      onRegister(data.usuario);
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
        <span className="section-kicker">Biblioteca · registro</span>
        <h1>Únete a la<br /><em>biblioteca.</em></h1>
        <p>Crea una cuenta de cliente para gestionar tus solicitudes y alquileres.</p>
        {error && <div className="notice error">{error}</div>}
        <form onSubmit={submit} className="login-form">
          <label>Nombre completo<input name="nombre" value={form.nombre} onChange={updateField} required /></label>
          <label>Documento de identidad<input name="documentoIdentidad" value={form.documentoIdentidad} onChange={updateField} required /></label>
          <label>Correo electrónico<input name="email" type="email" value={form.email} onChange={updateField} required /></label>
          <label>Teléfono<input name="telefono" type="tel" value={form.telefono} onChange={updateField} /></label>
          <label>Contraseña<input name="password" type="password" value={form.password} onChange={updateField} minLength="8" maxLength="100" required /></label>
          <button className="pill-button primary full" disabled={loading}>{loading ? 'Creando cuenta...' : 'Crear cuenta de cliente'}</button>
          <Link className="pill-button secondary full" to="/login">Ya tengo una cuenta</Link>
        </form>
      </section>
    </main>
  );
}
