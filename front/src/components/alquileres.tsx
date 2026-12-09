import { useState } from 'react';
import {
  useGetAlquileresQuery,
  useLazyGetAlquileresQuery,
  useLazyGetEstadisticasAlquileresQuery,
  useUpdateAlquilerMutation,
} from '../api/alquilerApi';
import { getApiErrorMessage } from '../api/errorMessage';
import type { UsuarioAutenticado } from '../api/authApi';
import type { Alquiler as AlquilerModel, DetalleAlquiler } from '../features/slice/alquilerSlice';
import StatisticsExportButton from './statisticsExport';

type Rental = AlquilerModel & {
  fechaEsperadaDevolución?: string;
  cliente?: RentalCustomer;
  Usuario?: RentalCustomer;
};

type RentalCustomer = {
  nombre?: string;
  documentoIdentidad?: string;
  documento?: string;
};

type ReturnBook = {
  libroId: number;
  nombre: string;
  cantidad: number;
  cantidadDevuelta: number;
};

function rentalBooks(rental: Rental): ReturnBook[] {
  return rental.detalles.libros.map((detail: DetalleAlquiler) => ({
    libroId: detail.libroId,
    nombre: detail.libro?.nombre || `Libro #${detail.libroId}`,
    cantidad: Number(detail.cantidad),
    cantidadDevuelta: Number(detail.cantidadDevuelta),
  }));
}

function rentalStatus(state: string) {
  if (state === 'alquilado') return 'EN ALQUILER';
  if (state === 'devuelto parcialmente') return 'DEVOLUCIÓN PARCIAL';
  return 'ENTREGADO';
}

function ReturnForm({
  rental,
  rol,
  onClose,
}: {
  rental: Rental;
  rol: UsuarioAutenticado['rol'];
  onClose: () => void;
}) {
  const books = rentalBooks(rental);
  const [quantities, setQuantities] = useState<Record<number, string>>(() => (
    Object.fromEntries(books.map((book) => [book.libroId, String(book.cantidadDevuelta)]))
  ));
  const [error, setError] = useState('');
  const [updateRental, { isLoading }] = useUpdateAlquilerMutation();

  const save = async (complete = false) => {
    setError('');
    const returnedBooks = books.map((book) => ({
      libroId: book.libroId,
      cantidadDevuelta: complete ? book.cantidad : Number(quantities[book.libroId]),
    }));
    const invalid = returnedBooks.some((book, index) => (
      !Number.isInteger(book.cantidadDevuelta)
      || book.cantidadDevuelta < books[index].cantidadDevuelta
      || book.cantidadDevuelta > books[index].cantidad
    ));
    if (invalid) {
      setError('Cada cantidad recibida debe estar entre la cantidad registrada y la alquilada.');
      return;
    }

    try {
      await updateRental({
        id: rental.id,
        actualizado: { devoluciones: returnedBooks },
        rol,
      }).unwrap();
      onClose();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo registrar la devolución.'));
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}>
        <div className="modal-heading">
          <div><span className="section-kicker">Recepción de libros</span><h2>Registrar devolución</h2></div>
          <button className="pill-button muted" onClick={onClose} type="button">Cerrar</button>
        </div>
        <p className="modal-description">Indica la cantidad total recibida hasta ahora de cada libro.</p>
        {error && <div className="notice error" role="alert">{error}</div>}
        <div className="form-grid rental-return-books">
          {books.map((book) => (
            <label className="wide" key={book.libroId}>
              <div className="rental-return-book-heading">
                <span className="rental-return-book-title">{book.nombre}</span>
                <span className="rental-return-book-counts">
                  <span className="counter-highlight counter-highlight--sage">{book.cantidad} alquilados</span>
                  <span className="counter-highlight counter-highlight--gold">{book.cantidad - book.cantidadDevuelta} pendientes</span>
                </span>
              </div>
              <input
                max={book.cantidad}
                min={book.cantidadDevuelta}
                onChange={(event) => setQuantities({ ...quantities, [book.libroId]: event.target.value })}
                required
                type="number"
                value={quantities[book.libroId]}
              />
            </label>
          ))}
        </div>
        <div className="request-modal-actions">
          <button
            className="pill-button muted"
            disabled={isLoading}
            onClick={() => void save(true)}
            type="button"
          >
            Devolución completa
          </button>
          <button className="pill-button primary" disabled={isLoading} type="submit">
            {isLoading ? 'Guardando...' : 'Guardar devolución'}
          </button>
        </div>
      </form>
    </div>
  );
}

type Props = {
  user: UsuarioAutenticado;
  onBack: () => void;
  canExport?: boolean;
};

export default function MyAlquileres({ user, onBack, canExport = false }: Props) {
  const { data: rentals = [], isLoading, isError } = useGetAlquileresQuery(undefined);
  const [loadStatistics] = useLazyGetEstadisticasAlquileresQuery();
  const [loadRecords] = useLazyGetAlquileresQuery();
  const [returningRental, setReturningRental] = useState<Rental | null>(null);
  const isClient = user.rol === 'cliente';

  return (
    <>
      <section className="catalog-panel rental-page">
        <div className="catalog-toolbar">
          <div>
            <span className="section-kicker">Préstamos</span>
            <h1 className="rental-title">{isClient ? 'Mis alquileres.' : 'Libros alquilados.'}</h1>
          </div>
          <div className="panel-actions">
            {canExport && (
              <StatisticsExportButton
                loadStatistics={() => loadStatistics().unwrap()}
                loadRecords={() => loadRecords(undefined).unwrap()}
                title="Estadísticas de alquileres"
              />
            )}
            <button className="pill-button muted" onClick={onBack}>
              {isClient ? 'Volver al catálogo' : '← Volver al inventario'}
            </button>
          </div>
        </div>
        {isError && <div className="notice error" role="alert">No se pudieron cargar los alquileres.</div>}
        <div className="rental-list">
          {rentals.map((rental: Rental) => {
            const books = rentalBooks(rental);
            const returned = books.reduce((total, book) => total + book.cantidadDevuelta, 0);
            const quantity = books.reduce((total, book) => total + book.cantidad, 0);
            const finished = rental.estado === 'devuelto' || returned >= quantity;
            const dueDateValue = rental.fechaEsperadaDevolucion || rental.fechaEsperadaDevolución;
            const dueDate = dueDateValue
              ? new Date(dueDateValue).toLocaleDateString('es-CO')
              : '—';
            return (
              <article className="rental-card" key={rental.id}>
                <div>
                  <span className="book-number">{rentalStatus(rental.estado)}</span>
                  <h3>Libros:</h3>
                  <ul className="rental-book-list">
                    {books.map((book) => (
                      <li key={book.libroId}>
                        <span className="rental-book-title">{book.nombre}</span>
                        <span className="counter-highlight counter-highlight--sage">{book.cantidad} ejemplar(es)</span>
                      </li>
                    ))}
                  </ul>
                  {!isClient && (
                    <p>
                      {rental.cliente?.nombre || rental.Usuario?.nombre}
                      {' · '}
                      {rental.cliente?.documentoIdentidad
                        || rental.Usuario?.documentoIdentidad
                        || rental.cliente?.documento
                        || rental.Usuario?.documento}
                    </p>
                  )}
                </div>
                <div className="rental-details">
                  <span className="counter-highlight counter-highlight--gold">{returned}/{quantity} devueltos</span>
                  <span>Entrega: {dueDate}</span>
                  {!isClient && !finished && (
                    <>
                      <button className="pill-button primary" onClick={() => setReturningRental(rental)}>Registrar devolución</button>
                      <button
                        className="pill-button secondary"
                        onClick={() => setReturningRental(rental)}
                      >
                        Devolución completa
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
          {isLoading && <div className="empty-state">Cargando alquileres...</div>}
          {!isLoading && !isError && !rentals.length && (
            <div className="empty-state">
              {isClient ? 'Todavía no tienes alquileres registrados.' : 'Todavía no hay alquileres registrados.'}
            </div>
          )}
        </div>
      </section>
      {returningRental && (
        <ReturnForm
          rental={returningRental}
          rol={user.rol}
          onClose={() => setReturningRental(null)}
        />
      )}
    </>
  );
}
