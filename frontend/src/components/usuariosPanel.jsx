import React, { useEffect, useMemo, useState } from 'react';
import {
  activarDesactivarUsuario,
  actualizarUsuario,
  crearUsuario,
  obtenerEstadisticasUsuarios,
  obtenerUsuarios
} from '../services/usuarioService.js';
import StatisticsExportButton from './StatisticsExportButton.jsx';

function UsuarioForm({ usuario, currentUser, onClose, onSaved }) {
  const isOwnAccount = usuario && Number(usuario.id) === Number(currentUser.id);
  const [form, setForm] = useState({
    nombre: usuario?.nombre || '',
    documentoIdentidad: usuario?.documentoIdentidad || '',
    rol: usuario?.rol || 'cliente',
    email: usuario?.email || '',
    password: '',
    telefono: usuario?.telefono || ''
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (usuario) await actualizarUsuario(usuario.id, payload);
      else if (!payload.password) throw new Error('La contraseña es obligatoria para crear un usuario');
      else await crearUsuario(payload);
      await onSaved();
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-heading">
          <div><span className="section-kicker">Gestión de usuarios</span><h2>{usuario ? 'Editar usuario' : 'Nuevo usuario'}</h2></div>
          <button className="pill-button muted" type="button" onClick={onClose}>Cerrar</button>
        </div>
        {error && <div className="notice error">{error}</div>}
        <div className="form-grid">
          <label>Nombre completo<input name="nombre" value={form.nombre} onChange={change} required /></label>
          <label>Documento de identidad<input name="documentoIdentidad" value={form.documentoIdentidad} onChange={change} required /></label>
          <label>Correo electrónico<input type="email" name="email" value={form.email} onChange={change} required /></label>
          <label>Teléfono<input name="telefono" value={form.telefono} onChange={change} /></label>
          <label>Rol{isOwnAccount && <small>Tu propio rol no puede modificarse</small>}<select name="rol" value={form.rol} onChange={change} disabled={isOwnAccount}><option value="cliente">Cliente</option><option value="auxiliar">Auxiliar</option><option value="bibliotecario">Bibliotecario</option></select></label>
          <label>Contraseña{usuario && <small>Dejar vacía para conservarla</small>}<input type="password" name="password" value={form.password} onChange={change} minLength="8" required={!usuario} /></label>
        </div>
        <button className="pill-button primary full" disabled={saving}>{saving ? 'Guardando...' : 'Guardar usuario'}</button>
      </form>
    </div>
  );
}

export default function UsuariosPanel({ currentUser }) {
  const [usuarios, setUsuarios] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [formUser, setFormUser] = useState(undefined);

  const loadUsers = async () => {
    setLoading(true);
    try {
      setUsuarios(await obtenerUsuarios());
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadUsers(); }, []);

  const visibleUsers = useMemo(() => usuarios.filter((usuario) => (
    `${usuario.nombre} ${usuario.documentoIdentidad} ${usuario.email}`.toLowerCase().includes(search.toLowerCase())
  )), [usuarios, search]);

  const toggleUser = async (usuario) => {
    try {
      await activarDesactivarUsuario(usuario.id);
      await loadUsers();
      setNotice({ type: 'success', text: `Usuario ${usuario.activo ? 'desactivado' : 'activado'} correctamente.` });
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    }
  };

  return (
    <>
      <section className="catalog-panel users-panel">
        <div className="catalog-toolbar">
          <div><span className="section-kicker">Administración</span><h1 className="rental-title">Usuarios.</h1></div>
          <div className="panel-actions">
            <StatisticsExportButton title="Estadísticas de usuarios" fetchStatistics={obtenerEstadisticasUsuarios} fetchRecords={obtenerUsuarios} />
            <button className="pill-button primary" onClick={() => setFormUser(null)}>+ Nuevo usuario</button>
          </div>
        </div>
        {notice && <div className={`notice ${notice.type}`}>{notice.text}<button onClick={() => setNotice(null)}>×</button></div>}
        <div className="users-toolbar"><input className="search-pill" placeholder="Buscar por nombre, documento o correo..." value={search} onChange={(event) => setSearch(event.target.value)} /><span><strong className="counter-highlight">{usuarios.length}</strong> usuarios registrados</span></div>
        {loading ? <div className="empty-state">Cargando usuarios...</div> : (
          <div className="users-table-wrap">
            <table className="users-table">
              <thead><tr><th>Usuario</th><th>Documento</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {visibleUsers.map((usuario) => <tr key={usuario.id} className={!usuario.activo ? 'user-inactive' : ''}>
                  <td><strong>{usuario.nombre}</strong><small>{usuario.email}</small></td>
                  <td>{usuario.documentoIdentidad}<small>{usuario.telefono || 'Sin teléfono'}</small></td>
                  <td><span className={`role-badge ${usuario.rol}`}>{usuario.rol}</span></td>
                  <td><span className={`status-badge ${usuario.activo ? 'active' : 'inactive'}`}>{usuario.activo ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="user-actions"><button onClick={() => setFormUser(usuario)}>Editar</button><button disabled={usuario.id === currentUser.id} onClick={() => toggleUser(usuario)}>{usuario.activo ? 'Desactivar' : 'Activar'}</button></td>
                </tr>)}
              </tbody>
            </table>
            {!visibleUsers.length && <div className="empty-state">No encontramos usuarios con esos criterios.</div>}
          </div>
        )}
      </section>
      {formUser !== undefined && <UsuarioForm usuario={formUser} currentUser={currentUser} onClose={() => setFormUser(undefined)} onSaved={loadUsers} />}
    </>
  );
}
