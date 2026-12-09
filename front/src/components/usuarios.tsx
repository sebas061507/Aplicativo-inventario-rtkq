import { useState, type FormEvent } from 'react';
import {
  useCreateUsuarioMutation,
  useGetEstadisticasUsuariosQuery,
  useGetUsuariosQuery,
  useLazyGetUsuariosQuery,
  useLazyGetEstadisticasUsuariosQuery,
  usePatchUsuarioMutation,
  useUpdateUsuarioMutation,
  type DatosUsuario,
  type Usuario,
} from '../api/usuarioApi';
import { getApiErrorMessage } from '../api/errorMessage';
import type { UsuarioAutenticado } from '../api/authApi';
import StatisticsExportButton from './statisticsExport';

type Props = { currentUser: UsuarioAutenticado };

function UsuarioForm({
  usuario,
  currentUser,
  onClose,
}: {
  usuario: Usuario | null;
  currentUser: UsuarioAutenticado;
  onClose: () => void;
}) {
  const ownAccount = usuario !== null && Number(usuario.id) === Number(currentUser.id);
  const [form, setForm] = useState<DatosUsuario>({
    nombre: usuario?.nombre || '',
    documentoIdentidad: usuario?.documentoIdentidad || '',
    rol: usuario?.rol || 'cliente',
    email: usuario?.email || '',
    password: '',
    telefono: usuario?.telefono || '',
  });
  const [error, setError] = useState('');
  const [createUser, { isLoading: creating }] = useCreateUsuarioMutation();
  const [updateUser, { isLoading: updating }] = useUpdateUsuarioMutation();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const payload = { ...form };
    if (!payload.password) delete payload.password;
    try {
      if (usuario) {
        await updateUser({ id: usuario.id, actualizado: payload }).unwrap();
      } else {
        if (!payload.password) {
          setError('La contraseña es obligatoria para crear un usuario.');
          return;
        }
        await createUser(payload).unwrap();
      }
      onClose();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo guardar el usuario.'));
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-heading">
          <div><span className="section-kicker">Gestión de usuarios</span><h2>{usuario ? 'Editar usuario' : 'Nuevo usuario'}</h2></div>
          <button className="pill-button muted" onClick={onClose} type="button">Cerrar</button>
        </div>
        {error && <div className="notice error" role="alert">{error}</div>}
        <div className="form-grid">
          <label>Nombre completo<input name="nombre" onChange={(event) => setForm({ ...form, nombre: event.target.value })} required value={form.nombre} /></label>
          <label>Documento de identidad<input name="documentoIdentidad" onChange={(event) => setForm({ ...form, documentoIdentidad: event.target.value })} required value={form.documentoIdentidad} /></label>
          <label>Correo electrónico<input name="email" onChange={(event) => setForm({ ...form, email: event.target.value })} required type="email" value={form.email} /></label>
          <label>Teléfono<input name="telefono" onChange={(event) => setForm({ ...form, telefono: event.target.value })} value={form.telefono} /></label>
          <label>
            Rol
            {ownAccount && <small>Tu propio rol no puede modificarse</small>}
            <select disabled={ownAccount} name="rol" onChange={(event) => setForm({ ...form, rol: event.target.value })} value={form.rol}>
              <option value="cliente">Cliente</option>
              <option value="auxiliar">Auxiliar</option>
              <option value="bibliotecario">Bibliotecario</option>
            </select>
          </label>
          <label>
            Contraseña
            {usuario && <small>Dejar vacía para conservarla</small>}
            <input autoComplete="new-password" minLength={8} name="password" onChange={(event) => setForm({ ...form, password: event.target.value })} required={!usuario} type="password" value={form.password || ''} />
          </label>
        </div>
        <button className="pill-button primary full" disabled={creating || updating}>
          {creating || updating ? 'Guardando...' : 'Guardar usuario'}
        </button>
      </form>
    </div>
  );
}

export default function UsuariosPage({ currentUser }: Props) {
  const { data: usuarios = [], isLoading, isError } = useGetUsuariosQuery();
  const { data: statistics } = useGetEstadisticasUsuariosQuery();
  const [loadStatistics] = useLazyGetEstadisticasUsuariosQuery();
  const [loadRecords] = useLazyGetUsuariosQuery();
  const [patchUser] = usePatchUsuarioMutation();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [formUser, setFormUser] = useState<Usuario | null | undefined>(undefined);

  const visibleUsers = usuarios.filter((user) => (
    `${user.nombre} ${user.documentoIdentidad} ${user.email}`.toLowerCase().includes(search.toLowerCase())
  ));

  const toggleUser = async (user: Usuario) => {
    setNotice(null);
    try {
      await patchUser(user.id).unwrap();
      setNotice({ type: 'success', text: `Usuario ${user.activo ? 'desactivado' : 'activado'} correctamente.` });
    } catch (error) {
      setNotice({ type: 'error', text: getApiErrorMessage(error, 'No se pudo cambiar el estado del usuario.') });
    }
  };

  const summary = statistics && typeof statistics === 'object' && 'data' in statistics
    ? (statistics as { data?: { resumen?: Record<string, number> } }).data?.resumen
    : undefined;

  return (
    <>
      <section className="catalog-panel users-panel">
        <div className="catalog-toolbar">
          <div><span className="section-kicker">Administración</span><h1 className="rental-title">Usuarios.</h1></div>
          <div className="panel-actions">
            <StatisticsExportButton
              loadStatistics={() => loadStatistics().unwrap()}
              loadRecords={() => loadRecords().unwrap()}
              title="Estadísticas de usuarios"
            />
            <button className="pill-button primary" onClick={() => setFormUser(null)}>+ Nuevo usuario</button>
          </div>
        </div>
        {notice && <div className={`notice ${notice.type}`} role="status">{notice.text}</div>}
        {isError && <div className="notice error" role="alert">No se pudieron cargar los usuarios.</div>}
        <div className="stats-row">
          <div className="stat-pill"><span>Usuarios</span><strong>{summary?.Total ?? usuarios.length}</strong></div>
          <div className="stat-pill"><span>Activos</span><strong>{summary?.Activos ?? usuarios.filter((user) => user.activo).length}</strong></div>
        </div>
        <div className="users-toolbar">
          <input className="search-pill" onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nombre, documento o correo..." value={search} />
          <span><strong className="counter-highlight">{usuarios.length}</strong> usuarios registrados</span>
        </div>
        {isLoading ? <div className="empty-state">Cargando usuarios...</div> : (
          <div className="users-table-wrap">
            <table className="users-table">
              <thead><tr><th>Usuario</th><th>Documento</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {visibleUsers.map((user) => (
                  <tr className={!user.activo ? 'user-inactive' : ''} key={user.id}>
                    <td><strong>{user.nombre}</strong><small>{user.email}</small></td>
                    <td>{user.documentoIdentidad}<small>{user.telefono || 'Sin teléfono'}</small></td>
                    <td><span className={`role-badge ${user.rol}`}>{user.rol}</span></td>
                    <td><span className={`status-badge ${user.activo ? 'active' : 'inactive'}`}>{user.activo ? 'Activo' : 'Inactivo'}</span></td>
                    <td className="user-actions">
                      <button onClick={() => setFormUser(user)}>Editar</button>
                      <button disabled={user.id === currentUser.id} onClick={() => void toggleUser(user)}>{user.activo ? 'Desactivar' : 'Activar'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visibleUsers.length && <div className="empty-state">No encontramos usuarios con esos criterios.</div>}
          </div>
        )}
      </section>
      {formUser !== undefined && (
        <UsuarioForm
          currentUser={currentUser}
          onClose={() => setFormUser(undefined)}
          usuario={formUser}
        />
      )}
    </>
  );
}
