import { useState, type FormEvent } from 'react';
import { useCreateAlquilerMutation } from '../api/alquilerApi';
import { useGetClientesQuery, useGetUsuariosQuery, type Usuario } from '../api/usuarioApi';
import { getApiErrorMessage } from '../api/errorMessage';
import type { UsuarioAutenticado } from '../api/authApi';
import type { Libro } from '../features/slice/libroSlice';

type LibroAlquiler = Libro & {
  stock?: number;
  cantidad?: number;
};

type Props = {
  books: Array<LibroAlquiler & { cantidad?: number }>;
  user: UsuarioAutenticado;
  initialClientId?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
};

function stockOf(book: LibroAlquiler) {
  return Number(book.stock ?? book.cantidad ?? 0);
}

export default function RentalForm({ books, user, initialClientId, onClose, onSaved }: Props) {
  const isClient = user.rol === 'cliente';
  const hasRequestClient = Number.isInteger(Number(initialClientId));
  const [quantities, setQuantities] = useState<Record<number, string>>(() => (
    Object.fromEntries(books.map((book) => [book.id, String(book.cantidad || 1)]))
  ));
  const { data: users = [], isLoading: loadingUsers } = useGetUsuariosQuery(undefined, {
    skip: isClient || user.rol !== 'bibliotecario' || hasRequestClient,
  });
  const {
    data: auxiliaryClients = [],
    isError: auxiliaryClientsError,
    error: auxiliaryClientsRequestError,
    isLoading: loadingAuxiliaryClients,
  } = useGetClientesQuery(undefined, {
    skip: isClient || user.rol !== 'auxiliar' || hasRequestClient,
  });
  const clients = user.rol === 'auxiliar'
    ? auxiliaryClients
    : users.filter((candidate: Usuario) => candidate.rol === 'cliente' && candidate.activo);
  const loadingClientOptions = loadingUsers || loadingAuxiliaryClients;
  const [document, setDocument] = useState(isClient ? user.documentoIdentidad : '');
  const [selectedClient, setSelectedClient] = useState<Usuario | UsuarioAutenticado | null>(
    isClient ? user : null,
  );
  const [clientOptionsOpen, setClientOptionsOpen] = useState(false);
  const [error, setError] = useState('');
  const [createRental, { isLoading }] = useCreateAlquilerMutation();
  const matchingClients = clients.filter((client) => (
    `${client.documentoIdentidad} ${client.nombre}`.toLowerCase().includes(document.trim().toLowerCase())
  ));

  const totalQuantity = Object.values(quantities)
    .reduce((total, quantity) => total + Number(quantity || 0), 0);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const items = books.map((book) => ({
      libroId: book.id,
      cantidad: Number(quantities[book.id]),
    }));
    const clientId = isClient
      ? user.id
      : hasRequestClient
        ? initialClientId
        : selectedClient?.id;
    if (!clientId || items.some((item, index) => (
      !Number.isInteger(item.cantidad) || item.cantidad < 1 || item.cantidad > stockOf(books[index])
    ))) {
      setError('Selecciona un cliente y cantidades válidas para todos los libros.');
      return;
    }

    try {
      await createRental({ clienteId: clientId, libros: items }).unwrap();
      onSaved('Alquiler registrado correctamente.');
      onClose();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo registrar el alquiler.'));
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-heading">
          <div>
            <span className="section-kicker">{hasRequestClient ? 'Solicitud aceptada' : 'Nuevo préstamo'}</span>
            <h2>{hasRequestClient ? 'Confirmar alquiler' : 'Alquilar libros'}</h2>
          </div>
          <button className="pill-button muted" onClick={onClose} type="button">Cerrar</button>
        </div>
        <p className="modal-description">
          <span className="counter-highlight">{books.length} libros</span> seleccionados ·
          <span className="counter-highlight counter-highlight--sage">{totalQuantity} ejemplares</span>
        </p>
        {error && <div className="notice error" role="alert">{error}</div>}
        <div className="form-grid">
          {!isClient && !hasRequestClient && (
            <div className="wide rental-client-picker">
              <label htmlFor="rental-client-document">Buscar cliente por documento</label>
              <div className="rental-client-combobox">
              <input
                id="rental-client-document"
                aria-controls="rental-client-options"
                aria-expanded={clientOptionsOpen}
                aria-autocomplete="list"
                role="combobox"
                autoComplete="off"
                onFocus={() => setClientOptionsOpen(true)}
                onBlur={() => setTimeout(() => setClientOptionsOpen(false), 100)}
                onChange={(event) => {
                  const value = event.target.value;
                  setDocument(value);
                  setClientOptionsOpen(true);
                  setSelectedClient(clients.find(
                    (client) => client.documentoIdentidad.trim().toLowerCase() === value.trim().toLowerCase(),
                  ) || null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setClientOptionsOpen(false);
                  if (event.key === 'Enter' && matchingClients.length > 0) {
                    event.preventDefault();
                    const client = matchingClients[0];
                    setDocument(client.documentoIdentidad.trim());
                    setSelectedClient(client);
                    setClientOptionsOpen(false);
                  }
                }}
                placeholder={loadingClientOptions ? 'Cargando clientes...' : 'Escribe o selecciona un documento'}
                required
                value={document}
              />
              {clientOptionsOpen && !loadingClientOptions && (
                <div className="rental-client-options" id="rental-client-options" role="listbox">
                  {user.rol === 'auxiliar' && auxiliaryClientsError ? (
                    <div className="rental-client-empty" role="alert">
                      {getApiErrorMessage(auxiliaryClientsRequestError, 'No se pudo cargar la lista de clientes.')}
                    </div>
                  ) : matchingClients.length ? matchingClients.map((client) => (
                    <button
                      aria-selected={selectedClient?.id === client.id}
                      className="rental-client-option"
                      key={client.id}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setDocument(client.documentoIdentidad.trim());
                        setSelectedClient(client);
                        setClientOptionsOpen(false);
                      }}
                      role="option"
                      type="button"
                    >
                      <span>{client.documentoIdentidad.trim()}</span>
                      <span>{client.nombre}</span>
                    </button>
                  )) : (
                    <div className="rental-client-empty">No se encontraron clientes.</div>
                  )}
                </div>
              )}
              </div>
            </div>
          )}
          <label>Nombre<input readOnly value={selectedClient?.nombre || (hasRequestClient ? `Cliente #${initialClientId}` : '')} /></label>
          <label>Documento<input readOnly value={selectedClient?.documentoIdentidad || ''} /></label>
          <label>Correo<input readOnly value={selectedClient?.email || ''} /></label>
          <label>Teléfono<input readOnly value={selectedClient?.telefono || ''} /></label>
          <div className="wide rental-selected-books">
            {books.map((book) => (
              <label key={book.id}>
                {book.nombre} · {stockOf(book)} disponibles
                <input
                  max={stockOf(book)}
                  min="1"
                  onChange={(event) => setQuantities({ ...quantities, [book.id]: event.target.value })}
                  readOnly={hasRequestClient}
                  required
                  type="number"
                  value={quantities[book.id]}
                />
              </label>
            ))}
          </div>
        </div>
        <button className="pill-button primary full" disabled={isLoading}>
          {isLoading ? 'Creando...' : 'Crear alquiler'}
        </button>
      </form>
    </div>
  );
}
