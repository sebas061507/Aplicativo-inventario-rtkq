import { useState, type FormEvent } from 'react';
import {
  useCreateSolicitudMutation,
  useGetSolicitudesQuery,
} from '../api/solicitudapi';
import { getApiErrorMessage } from '../api/errorMessage';
import type { Libro } from '../features/slice/libroSlice';

type LibroSolicitud = Libro & {
  stock: number;
  cantidad: number | string;
};

type BorradorSolicitud = {
  id: string;
  estado: 'no enviada';
  createdAt: string;
  libros: LibroSolicitud[];
};

const draftKey = (userId: number | string) => `biblioteca-solicitudes-borrador-${userId}`;

function readDrafts(userId: number | string): BorradorSolicitud[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(draftKey(userId)) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter((draft): draft is BorradorSolicitud => (
      Boolean(draft)
      && Array.isArray(draft.libros)
      && draft.libros.length > 0
      && draft.libros.every((book: LibroSolicitud) => book?.id != null)
    ));
  } catch {
    return [];
  }
}

function writeDrafts(userId: number | string, drafts: BorradorSolicitud[]) {
  localStorage.setItem(draftKey(userId), JSON.stringify(drafts));
}

function addSolicitudDraft(userId: number | string, books: LibroSolicitud[]) {
  const drafts = readDrafts(userId);
  const current = drafts[0] || {
    id: `borrador-${Date.now()}`,
    estado: 'no enviada' as const,
    createdAt: new Date().toISOString(),
    libros: [],
  };
  const merged = [...current.libros];

  books.forEach((book) => {
    const stock = Number(book.stock);
    const quantity = Number(book.cantidad);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > stock) {
      throw new Error('Cada cantidad debe ser un entero entre 1 y el stock disponible.');
    }
    const existing = merged.find((item) => item.id === book.id);
    if (existing) {
      if (Number(existing.cantidad) + quantity > stock) {
        throw new Error(`La cantidad solicitada para "${book.nombre}" supera el stock disponible.`);
      }
      existing.cantidad = Number(existing.cantidad) + quantity;
      existing.stock = stock;
      return;
    }
    merged.push({ ...book, stock, cantidad: quantity });
  });

  const result = { ...current, libros: merged };
  writeDrafts(userId, [result, ...drafts.slice(1)]);
  return result;
}

function SolicitudesHeader({
  kicker,
  title,
  onBack,
}: {
  kicker: string;
  title: string;
  onBack: () => void;
}) {
  return (
    <div className="catalog-toolbar">
      <div>
        <span className="section-kicker">{kicker}</span>
        <h1 className="rental-title">{title}</h1>
      </div>
      <button className="pill-button muted" onClick={onBack}>← Volver al catálogo</button>
    </div>
  );
}

export function SolicitudForm({
  libros,
  userId,
  onClose,
  onSaved,
}: {
  libros: LibroSolicitud[];
  userId: number | string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [items, setItems] = useState(libros);
  const [error, setError] = useState('');
  const [createSolicitud, { isLoading }] = useCreateSolicitudMutation();

  const validate = () => items.every((book) => (
    Number.isInteger(Number(book.cantidad))
    && Number(book.cantidad) >= 1
    && Number(book.cantidad) <= Number(book.stock)
  ));

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    setError('');
    if (!validate()) {
      setError('Cada cantidad debe ser un entero entre 1 y el stock disponible.');
      return;
    }
    try {
      await createSolicitud({
        data: { libros: items.map((book) => ({ libroId: book.id, cantidad: Number(book.cantidad) })) },
        rol: 'cliente',
      }).unwrap();
      onSaved('Solicitud enviada correctamente.');
      onClose();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo enviar la solicitud.'));
    }
  };

  const save = () => {
    setError('');
    if (!validate()) {
      setError('Cada cantidad debe ser un entero entre 1 y el stock disponible.');
      return;
    }
    try {
      addSolicitudDraft(userId, items);
      onSaved('Solicitud guardada en Mis solicitudes. Todavía no ha sido enviada.');
      onClose();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo guardar la solicitud.'));
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section aria-labelledby="request-form-title" aria-modal="true" className="modal-card" role="dialog">
        <div className="modal-heading">
          <div><span className="section-kicker">Solicitud de alquiler</span><h2 id="request-form-title">Libros seleccionados</h2></div>
          <button className="pill-button muted" onClick={onClose} type="button">Cerrar</button>
        </div>
        <p className="modal-description">Revisa las cantidades y decide si quieres guardarla o enviarla ahora.</p>
        {error && <div className="notice error" role="alert">{error}</div>}
        <div className="request-items">
          {items.map((book) => (
            <label className="request-item" key={book.id}>
              <span>{book.nombre}</span>
              <input
                max={book.stock}
                min="1"
                onChange={(event) => setItems((current) => current.map((item) => (
                  item.id === book.id ? { ...item, cantidad: event.target.value } : item
                )))}
                required
                type="number"
                value={book.cantidad}
              />
            </label>
          ))}
        </div>
        <div className="request-modal-actions">
          <button className="pill-button muted" disabled={isLoading} onClick={save} type="button">Guardar solicitud</button>
          <button className="pill-button primary" disabled={isLoading} onClick={() => void send()} type="button">
            {isLoading ? 'Enviando...' : 'Enviar solicitud'}
          </button>
        </div>
      </section>
    </div>
  );
}

export function SavedSolicitudes({
  userId,
  onBack,
}: {
  userId: number | string;
  onBack: () => void;
}) {
  const [drafts, setDrafts] = useState<BorradorSolicitud[]>(() => readDrafts(userId));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [createSolicitud, { isLoading }] = useCreateSolicitudMutation();
  const draft = drafts[0];

  const saveDrafts = (next: BorradorSolicitud[], message = '') => {
    writeDrafts(userId, next);
    setDrafts(next);
    if (message) setNotice(message);
  };

  const updateQuantity = (bookId: number, quantity: string) => {
    if (!draft || (quantity !== '' && !/^\d+$/.test(quantity))) return;
    saveDrafts([{
      ...draft,
      libros: draft.libros.map((book) => (
        book.id === bookId ? { ...book, cantidad: quantity } : book
      )),
    }]);
  };

  const sendAll = async () => {
    if (!draft?.libros.length) return;
    setError('');
    setNotice('');
    const invalid = draft.libros.find((book) => (
      !Number.isInteger(Number(book.cantidad))
      || Number(book.cantidad) < 1
      || Number(book.cantidad) > Number(book.stock)
    ));
    if (invalid) {
      setError(`La cantidad de "${invalid.nombre}" debe ser un entero entre 1 y ${invalid.stock}.`);
      return;
    }
    try {
      await createSolicitud({
        data: { libros: draft.libros.map((book) => ({ libroId: book.id, cantidad: Number(book.cantidad) })) },
        rol: 'cliente',
      }).unwrap();
      saveDrafts([], 'Todas las solicitudes guardadas fueron enviadas.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo enviar la solicitud.'));
    }
  };

  return (
    <section className="catalog-panel rental-page">
      <SolicitudesHeader kicker="Solicitudes guardadas" title="Prepara tu pedido." onBack={onBack} />
      {error && <div className="notice error" role="alert">{error}</div>}
      {notice && <div className="notice success">{notice}</div>}
      {draft ? (
        <article className="rental-card saved-request-card">
          <div>
            <span className="book-number">BORRADOR · NO ENVIADA</span>
            <h3>{draft.libros.length} libro(s) guardado(s)</h3>
            <p>Revisa tu selección antes de enviarla.</p>
            <div className="saved-book-list">
              {draft.libros.map((book) => (
                <div className="saved-book-row" key={book.id}>
                  <span>{book.nombre}</span>
                  <label className="saved-book-quantity">
                    Cantidad
                    <input
                      disabled={isLoading}
                      max={book.stock}
                      min="1"
                      onBlur={() => {
                        if (!Number.isInteger(Number(book.cantidad))
                          || Number(book.cantidad) < 1
                          || Number(book.cantidad) > Number(book.stock)) {
                          setError(`La cantidad de "${book.nombre}" debe estar entre 1 y ${book.stock}.`);
                          updateQuantity(book.id, '1');
                        }
                      }}
                      onChange={(event) => updateQuantity(book.id, event.target.value)}
                      type="number"
                      value={book.cantidad}
                    />
                  </label>
                  <button
                    className="pill-button muted"
                    disabled={isLoading}
                    onClick={() => saveDrafts(draft.libros.length > 1
                      ? [{ ...draft, libros: draft.libros.filter((item) => item.id !== book.id) }]
                      : [])}
                    type="button"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="rental-details">
            <span className="request-status no-enviada">No enviada</span>
            <button className="pill-button muted" disabled={isLoading} onClick={() => saveDrafts([], 'Se vaciaron las solicitudes guardadas.')} type="button">Vaciar</button>
            <button className="pill-button primary" disabled={isLoading} onClick={() => void sendAll()} type="button">
              {isLoading ? 'Enviando...' : 'Enviar solicitud con todo'}
            </button>
          </div>
        </article>
      ) : (
        <div className="empty-state">No tienes solicitudes guardadas.</div>
      )}
    </section>
  );
}

const estadoLabel: Record<string, string> = {
  pendiente: 'Pendiente',
  aceptada: 'Aceptada',
  rechazada: 'Rechazada',
  terminada: 'Alquiler creado',
};

export default function MySolicitudes({
  onBack,
}: {
  onBack: () => void;
}) {
  const { data: solicitudes = [], isLoading, isError } = useGetSolicitudesQuery('cliente');

  return (
    <section className="catalog-panel rental-page">
      <SolicitudesHeader kicker="Mis solicitudes" title="Pide tu próxima lectura." onBack={onBack} />
      {isError && <div className="notice error" role="alert">No se pudieron cargar tus solicitudes.</div>}
      <div className="rental-list">
        {solicitudes.map((solicitud: any) => (
          <article className="rental-card" key={solicitud.id}>
            <div>
              <span className="book-number">SOLICITUD #{solicitud.id}</span>
              <h3>Libros solicitados</h3>
              <ul className="rental-book-list">
                {(solicitud.detalles?.libros || solicitud.libros || []).map((book: any) => (
                  <li key={book.id}>
                    <span className="rental-book-title">{book.nombre}</span>
                    <span className="counter-highlight counter-highlight--request">{book.cantidad} ejemplar(es)</span>
                  </li>
                ))}
              </ul>
              {solicitud.estado === 'aceptada' && (
                <div className="notice success request-accepted-message">
                  Solicitud aceptada. Puedes recoger los libros y confirmar el alquiler en la biblioteca.
                </div>
              )}
            </div>
            <div className="rental-details">
              <span className={`request-status ${solicitud.estado}`}>{estadoLabel[solicitud.estado] || solicitud.estado}</span>
              <span>{solicitud.createdAt ? new Date(solicitud.createdAt).toLocaleDateString('es-CO') : ''}</span>
            </div>
          </article>
        ))}
        {isLoading && <div className="empty-state">Cargando tus solicitudes...</div>}
        {!isLoading && !isError && !solicitudes.length && (
          <div className="empty-state">Todavía no tienes solicitudes enviadas.</div>
        )}
      </div>
    </section>
  );
}
