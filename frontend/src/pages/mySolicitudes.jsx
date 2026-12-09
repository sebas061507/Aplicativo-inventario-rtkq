import React, { useEffect, useState } from 'react';
import { crearSolicitud, obtenerSolicitudes } from '../services/solicitudService';
import { getStorageJson, setSanitizedStorageItem } from '../utils/storage';

const DRAFTS_KEY_PREFIX = 'biblioteca-solicitudes-borrador-';

function normalizeDrafts(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((draft) => draft && Array.isArray(draft.libros) && draft.libros.length > 0)
    .map((draft) => ({
      ...draft,
      libros: draft.libros.filter((libro) => libro && libro.id != null)
    }))
    .filter((draft) => draft.libros.length > 0);
}

export function getSolicitudDrafts(userId) {
  return normalizeDrafts(getStorageJson(`${DRAFTS_KEY_PREFIX}${userId}`, []));
}

export function saveSolicitudDrafts(userId, drafts) {
  setSanitizedStorageItem(`${DRAFTS_KEY_PREFIX}${userId}`, drafts);
}

export function addSolicitudDraft(userId, books) {
  const drafts = getSolicitudDrafts(userId);
  const currentDraft = drafts[0] || {
    id: `borrador-${Date.now()}`,
    estado: 'no enviada',
    createdAt: new Date().toISOString(),
    libros: []
  };
  const mergedBooks = [...currentDraft.libros];

  books.forEach((book) => {
    const stock = Number(book.stock ?? book.cantidad ?? 0);
    const cantidad = Number(book.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > stock) {
      throw new Error('Cada cantidad debe ser un entero entre 1 y el stock disponible.');
    }
    const existingBook = mergedBooks.find((item) => item.id === book.id);
    if (existingBook) {
      if (existingBook.cantidad + cantidad > stock) {
        throw new Error(`La cantidad solicitada para "${book.nombre}" supera el stock disponible.`);
      }
      existingBook.cantidad += cantidad;
      existingBook.stock = stock;
      return;
    }
    mergedBooks.push({
      id: book.id,
      nombre: book.nombre,
      autor: book.autor,
      portada: book.portada,
      stock,
      cantidad
    });
  });

  const draft = { ...currentDraft, libros: mergedBooks };
  saveSolicitudDrafts(userId, [draft, ...drafts.slice(1)]);
  return draft;
}

export function SolicitudForm({ libros, userId, onClose, onSaved }) {
  const [items, setItems] = useState(Array.isArray(libros) ? libros : []);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const sendRequest = async () => {
    setError('');
    if (items.some((libro) => !Number.isInteger(Number(libro.cantidad)) || Number(libro.cantidad) < 1 || Number(libro.cantidad) > Number(libro.stock))) {
      setError('Cada cantidad debe ser un entero entre 1 y el stock disponible.');
      return;
    }
    setSaving(true);
    try {
      await crearSolicitud({ libros: items.map((libro) => ({ libroId: libro.id, cantidad: Number(libro.cantidad) })) });
      onSaved('Solicitud enviada correctamente.');
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const saveRequest = () => {
    if (items.some((libro) => !Number.isInteger(Number(libro.cantidad)) || Number(libro.cantidad) < 1 || Number(libro.cantidad) > Number(libro.stock))) {
      setError('Cada cantidad debe ser un entero entre 1 y el stock disponible.');
      return;
    }
    try {
      addSolicitudDraft(userId, items);
      onSaved('Solicitud guardada en Mis solicitudes. Todavía no ha sido enviada.');
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card">
        <div className="modal-heading">
          <div><span className="section-kicker">Solicitud de alquiler</span><h2>Libros seleccionados</h2></div>
          <button className="pill-button muted" type="button" onClick={onClose}>Cerrar</button>
        </div>
        <p className="modal-description">Revisa las cantidades y decide si quieres guardarla o enviarla ahora.</p>
        {error && <div className="notice error">{error}</div>}
        <div className="request-items">
          {items.map((libro) => <label className="request-item" key={libro.id}>
            <span>{libro.nombre}</span>
            <input
              type="number"
              min="1"
              max={libro.stock}
              value={libro.cantidad}
              onChange={(event) => setItems((currentItems) => currentItems.map((item) => item.id === libro.id ? { ...item, cantidad: event.target.value } : item))}
              required
            />
          </label>)}
        </div>
        <div className="request-modal-actions">
          <button className="pill-button muted" type="button" onClick={saveRequest} disabled={saving}>Guardar solicitud</button>
          <button className="pill-button primary" type="button" onClick={sendRequest} disabled={saving}>{saving ? 'Enviando...' : 'Enviar solicitud'}</button>
        </div>
      </section>
    </div>
  );
}

function estadoLabel(estado) {
  return { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'Rechazada', terminada: 'Alquiler creado' }[estado] || estado;
}

function SolicitudesHeader({ title, kicker, onBack }) {
  return (
    <div className="catalog-toolbar">
      <div><span className="section-kicker">{kicker}</span><h1 className="rental-title">{title}</h1></div>
      <button className="pill-button muted" onClick={onBack}>← Volver al catálogo</button>
    </div>
  );
}

export function SavedSolicitudes({ onBack }) {
  const [drafts, setDrafts] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const user = getStorageJson('biblioteca-user', null);
    if (!user?.id) {
      setError('No se pudo identificar al usuario actual.');
      return;
    }
    setUserId(user.id);
    setDrafts(getSolicitudDrafts(user.id));
  }, []);

  const currentDraft = drafts[0];

  const updateDraft = (updatedDrafts, message = '') => {
    saveSolicitudDrafts(userId, updatedDrafts);
    setDrafts(updatedDrafts);
    if (message) setNotice(message);
  };

  const removeBook = (bookId) => {
    if (!currentDraft) return;
    const remainingBooks = currentDraft.libros.filter((book) => book.id !== bookId);
    updateDraft(remainingBooks.length ? [{ ...currentDraft, libros: remainingBooks }] : []);
  };

  const changeBookQuantity = (bookId, value) => {
    if (!currentDraft || (value !== '' && !/^\d+$/.test(value))) return;
    const updatedBooks = currentDraft.libros.map((book) => (
      book.id === bookId ? { ...book, cantidad: value } : book
    ));
    updateDraft([{ ...currentDraft, libros: updatedBooks }]);
  };

  const validateBookQuantity = (book) => {
    const quantity = Number(book.cantidad);
    const stock = Number(book.stock);
    if (Number.isInteger(quantity) && quantity > 0 && quantity <= stock) return;
    setError(`La cantidad de "${book.nombre}" debe ser un entero entre 1 y ${stock}.`);
    const restoredBooks = currentDraft.libros.map((item) => (
      item.id === book.id ? { ...item, cantidad: 1 } : item
    ));
    updateDraft([{ ...currentDraft, libros: restoredBooks }]);
  };

  const clearDraft = () => {
    updateDraft([], 'Se vaciaron las solicitudes guardadas.');
  };

  const sendAll = async () => {
    if (!currentDraft?.libros.length) return;
    setError('');
    setNotice('');
    const invalidBook = currentDraft.libros.find((book) => {
      const quantity = Number(book.cantidad);
      return !Number.isInteger(quantity) || quantity < 1 || quantity > Number(book.stock);
    });
    if (invalidBook) {
      setError(`La cantidad de "${invalidBook.nombre}" debe ser un entero entre 1 y ${invalidBook.stock}.`);
      return;
    }
    setSending(true);
    try {
      await crearSolicitud({
        libros: currentDraft.libros.map((libro) => ({ libroId: libro.id, cantidad: Number(libro.cantidad) }))
      });
      updateDraft([], 'Todas las solicitudes guardadas fueron enviadas.');
    } catch (requestError) {
      setError(`No se pudo enviar la solicitud: ${requestError.message}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="catalog-panel rental-page">
      <SolicitudesHeader kicker="Solicitudes guardadas" title="Prepara tu pedido." onBack={onBack} />
      {error && <div className="notice error">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}
      {currentDraft ? (
        <article className="rental-card saved-request-card">
          <div>
            <span className="book-number">BORRADOR · NO ENVIADA</span>
            <h3>{currentDraft.libros.length} libro(s) guardado(s)</h3>
            <p>Revisa tu selección antes de enviarla.</p>
            <div className="saved-book-list">
              {currentDraft.libros.map((libro) => (
                <div className="saved-book-row" key={libro.id}>
                  <span>{libro.nombre}</span>
                  <label className="saved-book-quantity">
                    Cantidad
                    <input
                      type="number"
                      min="1"
                      max={libro.stock}
                      value={libro.cantidad}
                      onChange={(event) => changeBookQuantity(libro.id, event.target.value)}
                      onBlur={() => validateBookQuantity(libro)}
                      disabled={sending}
                    />
                  </label>
                  <button className="pill-button muted" type="button" onClick={() => removeBook(libro.id)} disabled={sending}>Eliminar</button>
                </div>
              ))}
            </div>
          </div>
          <div className="rental-details">
            <span className="request-status no-enviada">No enviada</span>
            <button className="pill-button muted" type="button" onClick={clearDraft} disabled={sending}>Vaciar</button>
            <button className="pill-button primary" type="button" onClick={sendAll} disabled={sending}>
              {sending ? 'Enviando...' : 'Enviar solicitud con todo'}
            </button>
          </div>
        </article>
      ) : (
        <div className="empty-state">No tienes solicitudes guardadas.</div>
      )}
    </section>
  );
}

export default function MySolicitudes({ onBack }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const user = getStorageJson('biblioteca-user', null);
    if (!user?.id) {
      setError('No se pudo identificar al usuario actual.');
      return;
    }
    obtenerSolicitudes()
      .then((data) => setSolicitudes(Array.isArray(data) ? data : []))
      .catch((requestError) => setError(requestError.message));
  }, []);

  return (
    <section className="catalog-panel rental-page">
      <SolicitudesHeader kicker="Mis solicitudes" title="Pide tu próxima lectura." onBack={onBack} />
      {error && <div className="notice error">{error}</div>}
      <div className="rental-list">
        {solicitudes.map((solicitud) => (
          <article className="rental-card" key={solicitud.id}>
            <div><span className="book-number">SOLICITUD #{solicitud.id}</span><h3>Libros solicitados</h3><ul className="rental-book-list">{(solicitud.detalles?.libros || solicitud.libros || []).map((libro) => <li key={libro.id}><span className="rental-book-title">{libro.nombre}</span><span className="counter-highlight counter-highlight--request">{libro.cantidad} ejemplar(es)</span></li>)}</ul>{solicitud.estado === 'aceptada' && <div className="notice success request-accepted-message">Solicitud de alquiler aceptada, puedes dirigirte a la biblioteca para recoger tu(s) libro(s) y confirmar el alquiler.</div>}</div>
            <div className="rental-details"><span className={`request-status ${solicitud.estado}`}>{estadoLabel(solicitud.estado)}</span><span>{new Date(solicitud.createdAt).toLocaleDateString('es-CO')}</span></div>
          </article>
        ))}
        {!solicitudes.length && !error && <div className="empty-state">Todavía no tienes solicitudes enviadas.</div>}
      </div>
    </section>
  );
}