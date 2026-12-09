import { useState } from 'react';
import { useGetLibrosQuery } from '../api/libroApi';
import type { Libro } from '../features/slice/libroSlice';

type CatalogoProps = {
  onLogin: () => void;
  onRequestRental: (books: Array<Libro & { stock: number; cantidad: number }>) => void;
  isAuthenticated?: boolean;
};

type LibroCatalogo = Libro & { stock?: number; cantidad?: number };

function availableStock(book: LibroCatalogo) {
  return Number(book.stock ?? book.cantidad ?? 0);
}

function stockCounterClass(stock: number) {
  if (stock < 5) return 'counter-highlight--stock-low';
  if (stock < 10) return 'counter-highlight--stock-medium';
  if (stock > 12) return 'counter-highlight--stock-high';
  return 'counter-highlight--stock-normal';
}

export default function LibrosPage({
  onLogin,
  onRequestRental,
  isAuthenticated = false,
}: CatalogoProps) {
  const { data: libros = [], isLoading, isError } = useGetLibrosQuery(undefined);
  const [seleccionados, setSeleccionados] = useState<Libro[]>([]);
  const [cantidades, setCantidades] = useState<Record<number, string | number>>({});

  const toggleLibro = (book: Libro) => {
    setSeleccionados((current) => current.some((item) => item.id === book.id)
      ? current.filter((item) => item.id !== book.id)
      : [...current, book]);
    setCantidades((current) => ({ ...current, [book.id]: current[book.id] || 1 }));
  };

  const request = (books: Libro[]) => {
    onRequestRental(books.map((book) => ({
      ...book,
      stock: availableStock(book),
      cantidad: Number(cantidades[book.id] || 1),
    })));
  };

  return (
    <main className={isAuthenticated ? 'inventory-shell' : 'catalog-home'}>
      {!isAuthenticated && (
        <header className="catalog-home-header">
          <div className="brand-pill"><span className="brand-seal">B</span> Biblioteca</div>
          <button className="pill-button muted" onClick={onLogin}>Acceder</button>
        </header>
      )}
      <section className={isAuthenticated ? 'hero' : 'catalog-home-hero'}>
        {isAuthenticated ? (
          <div>
            <span className="section-kicker">Colección · disponible</span>
            <h1>Tu biblioteca,<br /><em>en orden.</em></h1>
            <p>Explora los títulos disponibles y prepara tus solicitudes de alquiler.</p>
          </div>
        ) : (
          <>
            <span className="section-kicker">Colección abierta</span>
            <h1>Historias para<br /><em>quedarse.</em></h1>
            <p>Explora nuestro catálogo y encuentra tu próxima lectura.</p>
          </>
        )}
        {seleccionados.length > 0 && (
          <button className="pill-button primary" onClick={() => request(seleccionados)}>
            Guardar en mis solicitudes
            <span className="counter-highlight counter-highlight--gold">{seleccionados.length}</span>
          </button>
        )}
      </section>
      {isError && <div className="notice error" role="alert">No se pudo cargar el catálogo.</div>}
      <section className={isAuthenticated ? 'catalog-panel' : 'public-book-grid'}>
        {isAuthenticated && (
          <div className="catalog-toolbar">
            <div><span className="section-kicker">El catálogo</span><h2>Libros disponibles</h2></div>
          </div>
        )}
        <div className="book-grid">
        {libros.filter((book: Libro) => book.activo).map((book: Libro) => {
          const stock = availableStock(book);
          const selected = seleccionados.some((item) => item.id === book.id);
          return (
            <article className="book-card" key={book.id}>
              <div className="book-cover">
                {book.portada
                  ? <img src={book.portada.startsWith('/') ? `http://localhost:5000${book.portada}` : book.portada} alt={`Portada de ${book.nombre}`} />
                  : <span>✦</span>}
              </div>
              <div className="book-card-content">
                <span className="book-number">#{String(book.id).padStart(3, '0')}</span>
                <h3>{book.nombre}</h3>
                <p>{book.autor}</p>
                <div className="book-meta">
                  <span className={`counter-highlight ${stockCounterClass(stock)}`}>{stock} ejemplares</span>
                  <span>{book.edicion || 'Edición única'}</span>
                </div>
              </div>
              <label className="book-select">
                <input checked={selected} disabled={stock < 1} onChange={() => toggleLibro(book)} type="checkbox" />
                Asociar a solicitud
              </label>
              {selected && (
                <label className="book-quantity">
                  Cantidad
                  <input
                    max={stock}
                    min="1"
                    onChange={(event) => setCantidades({ ...cantidades, [book.id]: event.target.value })}
                    type="number"
                    value={cantidades[book.id] || 1}
                  />
                </label>
              )}
              <div className="book-actions">
                <button disabled={stock < 1} onClick={() => request([book])}>Solicitar alquiler</button>
              </div>
            </article>
          );
        })}
        {isLoading && <div className="empty-state">Cargando catálogo...</div>}
        {!isLoading && !isError && !libros.some((book: Libro) => book.activo) && (
          <div className="empty-state">No hay libros disponibles por el momento.</div>
        )}
        </div>
      </section>
    </main>
  );
}
