import React from 'react';
import StatisticsExportButton from '../components/StatisticsExportButton.jsx';
import { obtenerAlquileres, obtenerEstadisticasAlquileres } from '../services/alquilerService.js';

export default function MyAlquileres({ rentals, isClient, canExport, onBack, onReturn, onCompleteReturn }) {
  return (
    <section className="catalog-panel rental-page">
      <div className="catalog-toolbar">
        <div><span className="section-kicker">Préstamos</span><h1 className="rental-title">{isClient ? 'Mis alquileres.' : 'Libros alquilados.'}</h1></div>
        <div className="panel-actions">
          {canExport && <StatisticsExportButton title="Estadísticas de alquileres" fetchStatistics={obtenerEstadisticasAlquileres} fetchRecords={obtenerAlquileres} />}
          <button className="pill-button muted" onClick={onBack}>{isClient ? 'Volver al catálogo' : '← Volver al inventario'}</button>
        </div>
      </div>
      <div className="rental-list">
        {rentals.map((rental) => (
          <article className="rental-card" key={rental.id}>
            <div>
              <span className="book-number">{rental.estado === 'activo' ? 'EN ALQUILER' : rental.estado === 'devuelto parcialmente' ? 'DEVOLUCIÓN PARCIAL' : 'ENTREGADO'}</span>
              <h3>Libros:</h3>
              <ul className="rental-book-list">
                {rental.libros.map((book) => <li key={book.libroId}><span className="rental-book-title">{book.nombre}</span><span className="counter-highlight counter-highlight--sage">{book.cantidad} ejemplar(es)</span></li>)}
              </ul>
              <p>{rental.cliente?.nombre} · {rental.cliente?.documento}</p>
            </div>
            <div className="rental-details">
              <span className="counter-highlight counter-highlight--gold">{rental.cantidadDevuelta || 0}/{rental.cantidad} devueltos</span>
              <span>Entrega: {new Date(rental.fechaLimite).toLocaleDateString('es-CO')}</span>
              {!isClient && rental.estado !== 'entregado' && <>
                <button className="pill-button primary" onClick={() => onReturn(rental)}>Registrar devolución</button>
                <button className="pill-button secondary" onClick={() => onCompleteReturn(rental)}>Devolución completa</button>
              </>}
            </div>
          </article>
        ))}
        {!rentals.length && <div className="empty-state">{isClient ? 'Todavía no tienes alquileres registrados.' : 'Todavía no hay alquileres registrados.'}</div>}
      </div>
    </section>
  );
}
