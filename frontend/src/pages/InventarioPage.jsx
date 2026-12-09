import React from 'react';
import StatisticsExportButton from '../components/StatisticsExportButton.jsx';
import { obtenerEstadisticasLibros, obtenerLibros } from '../services/libroService.js';

function stockCounterClass(stock) {
  if (stock < 5) return 'counter-highlight--stock-low';
  if (stock < 10) return 'counter-highlight--stock-medium';
  if (stock > 12) return 'counter-highlight--stock-high';
  return 'counter-highlight--stock-normal';
}

function availableStock(book) {
  return Number(book.stock ?? book.cantidad ?? 0);
}

export default function InventarioPage({
  user,
  books,
  loading,
  notice,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  selectedBooks,
  selectedRequestBooks,
  requestQuantities,
  onRequestQuantityChange,
  onToggleBook,
  onToggleRequestBook,
  onCreateBook,
  onOpenRental,
  onOpenEdit,
  onToggleStatus,
  onSaveSelectedRequests
}) {
  const isClient = user.rol === 'cliente';
  const visibleBooks = books.filter((book) => {
    const matchesSearch = `${book.nombre} ${book.autor}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = isClient
      ? book.activo
      : (filter === 'todos' || (filter === 'activos' ? book.activo : !book.activo));
    return matchesSearch && matchesStatus;
  });
  const activeCount = books.filter((book) => book.activo).length;
  const totalCopies = books.reduce((total, book) => total + Number(book.stock || 0), 0);

  return (
    <>
      <section className="hero">
        <div><span className="section-kicker">Colección · 2026</span><h1>Tu biblioteca,<br /><em>en orden.</em></h1><p>Un espacio para cuidar cada historia y encontrarla cuando la necesites.</p></div>
        <div className="hero-actions">
          {user.rol === 'bibliotecario' && <StatisticsExportButton title="Estadísticas de libros" fetchStatistics={obtenerEstadisticasLibros} fetchRecords={obtenerLibros} />}
          {!isClient && <button className="pill-button primary add-book" onClick={onCreateBook}>+ Nuevo libro</button>}
          {!isClient && selectedBooks.length > 0 && <button className="pill-button secondary" onClick={() => onOpenRental(selectedBooks)}>Alquilar seleccionados <span className="counter-highlight counter-highlight--gold">{selectedBooks.length}</span></button>}
          {isClient && selectedRequestBooks.length > 0 && <button className="pill-button secondary" onClick={onSaveSelectedRequests}>Guardar en mis solicitudes <span className="counter-highlight counter-highlight--gold">{selectedRequestBooks.length}</span></button>}
        </div>
      </section>

      <section className="stats-row">
        {!isClient && <div className="stat-pill"><span>Libros registrados</span><strong>{books.length}</strong></div>}
        <div className="stat-pill"><span>{isClient ? 'Libros disponibles' : 'Disponibles'}</span><strong>{activeCount}</strong></div>
        {!isClient && <div className="stat-pill"><span>Ejemplares</span><strong>{totalCopies}</strong></div>}
      </section>

      {notice && <div className={`notice ${notice.type}`}>{notice.text}</div>}

      <section className="catalog-panel">
        <div className="catalog-toolbar">
          <div><span className="section-kicker">El catálogo</span><h2>Todos los libros</h2></div>
          <div className="toolbar-controls">
            <input className="search-pill" placeholder="Buscar título o autor..." value={search} onChange={(event) => onSearchChange(event.target.value)} />
            {!isClient && <div className="filter-pills">{['todos', 'activos', 'inactivos'].map((item) => <button key={item} className={filter === item ? 'selected' : ''} onClick={() => onFilterChange(item)}>{item}</button>)}</div>}
          </div>
        </div>
        {loading ? <div className="empty-state">Abriendo el catálogo...</div> : (
          <div className="book-grid">
            {visibleBooks.map((book) => (
              <article className={`book-card ${book.activo ? '' : 'inactive'}`} key={book.id}>
                <div className="book-cover">{book.portada ? <img src={book.portada.startsWith('/') ? `http://localhost:5000${book.portada}` : book.portada} alt={`Portada de ${book.nombre}`} /> : <span>✦</span>}<b>{book.activo ? 'ACTIVO' : 'INACTIVO'}</b></div>
                <div className="book-card-content"><span className="book-number">#{String(book.id).padStart(3, '0')}</span><h3>{book.nombre}</h3><p>{book.autor}</p><div className="book-meta"><span className={`counter-highlight ${stockCounterClass(availableStock(book))}`}>{availableStock(book)} ejemplares</span><span>{book.edicion || 'Edición única'}</span></div></div>
                {isClient ? (
                  <>
                    <label className="book-select"><input type="checkbox" checked={selectedRequestBooks.some((item) => item.id === book.id)} onChange={() => onToggleRequestBook(book)} disabled={!book.activo || availableStock(book) < 1} /> Asociar a solicitud</label>
                    {selectedRequestBooks.some((item) => item.id === book.id) && <label className="book-quantity">Cantidad<input type="number" min="1" max={availableStock(book)} value={requestQuantities[book.id] || 1} onChange={(event) => onRequestQuantityChange(book.id, event.target.value)} /></label>}
                  </>
                ) : <label className="book-select"><input type="checkbox" checked={selectedBooks.some((item) => item.id === book.id)} onChange={() => onToggleBook(book)} disabled={!book.activo || availableStock(book) < 1} /> Seleccionar</label>}
                <div className="book-actions">
                  <button onClick={() => onOpenRental([book])} disabled={!book.activo || availableStock(book) < 1}>{isClient ? 'Solicitar alquiler' : 'Alquilar'}</button>
                  {!isClient && <><button onClick={() => onOpenEdit(book)} disabled={!book.activo}>Editar</button><button onClick={() => onToggleStatus(book)}>{book.activo ? 'Desactivar' : 'Activar'}</button></>}
                </div>
              </article>
            ))}
            {!visibleBooks.length && <div className="empty-state">No encontramos libros con esos criterios.</div>}
          </div>
        )}
      </section>
    </>
  );
}
