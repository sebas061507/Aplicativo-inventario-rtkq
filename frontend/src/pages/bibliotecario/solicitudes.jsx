import React, { useEffect, useState } from 'react';
import { aceptarSolicitud, crearAlquilerDesdeSolicitud, obtenerEstadisticasSolicitudes, obtenerSolicitudes, rechazarSolicitud } from '../../services/solicitudService';
import StatisticsExportButton from '../../components/StatisticsExportButton.jsx';

const labels = { pendiente: 'Pendiente', aceptada: 'Aceptada', rechazada: 'Rechazada', terminada: 'Alquiler creado' };

export default function Solicitudes({ onBack, onNotice, onCreateRental, canExport }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [error, setError] = useState('');
  const [creatingRentalId, setCreatingRentalId] = useState(null);

  const load = () => obtenerSolicitudes()
    .then((data) => {
      setSolicitudes(data);
      setError('');
    })
    .catch((requestError) => setError(requestError.message));
  useEffect(() => { load(); }, []);

  const update = async (solicitud, action) => {
    try {
      await action(solicitud.id);
      await load();
      onNotice(`Solicitud ${solicitud.estado === 'pendiente' ? 'actualizada' : 'procesada'} correctamente.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const createRental = async (solicitud) => {
    setCreatingRentalId(solicitud.id);
    setError('');
    try {
      await crearAlquilerDesdeSolicitud(solicitud.id);
      await onCreateRental();
      await load();
      onNotice('Alquiler creado correctamente desde la solicitud.');
    } catch (requestError) {
      try {
        const solicitudesActualizadas = await obtenerSolicitudes();
        setSolicitudes(solicitudesActualizadas);
        const solicitudActualizada = solicitudesActualizadas.find((item) => item.id === solicitud.id);
        if (solicitudActualizada?.estado === 'terminada') {
          setError('');
          await onCreateRental();
          onNotice('El alquiler ya estaba creado; se actualizó el estado de la solicitud.');
        } else {
          setError(requestError.message);
        }
      } catch {
        setError(requestError.message);
      }
    } finally {
      setCreatingRentalId(null);
    }
  };

  return (
    <section className="catalog-panel rental-page">
      <div className="catalog-toolbar">
        <div><span className="section-kicker">Gestión de solicitudes</span><h1 className="rental-title">Solicitudes de alquiler.</h1></div>
        <div className="panel-actions">
          {canExport && <StatisticsExportButton title="Estadísticas de solicitudes" fetchStatistics={obtenerEstadisticasSolicitudes} fetchRecords={obtenerSolicitudes} />}
          <button className="pill-button muted" onClick={onBack}>← Volver al inventario</button>
        </div>
      </div>
      {error && <div className="notice error">{error}</div>}
      <div className="rental-list">
        {solicitudes.map((solicitud) => (
          <article className="rental-card" key={solicitud.id}>
            <div><span className="book-number">SOLICITUD <span className="counter-highlight">{solicitud.id}</span></span><h3>Libros solicitados</h3><ul className="rental-book-list">{(solicitud.detalles?.libros || solicitud.libros || []).map((libro) => <li key={libro.id}><span className="rental-book-title">{libro.nombre}</span><span className="counter-highlight counter-highlight--request">{libro.cantidad} ejemplar(es)</span></li>)}</ul><p>{solicitud.cliente?.nombre || `Cliente #${solicitud.clienteId}`}</p></div>
            <div className="rental-details"><span className={`request-status ${solicitud.estado}`}>{labels[solicitud.estado] || solicitud.estado}</span>{solicitud.estado === 'pendiente' && <><button className="pill-button primary" onClick={() => update(solicitud, aceptarSolicitud)}>Aceptar</button><button className="pill-button muted" onClick={() => update(solicitud, rechazarSolicitud)}>Rechazar</button></>}{solicitud.estado === 'aceptada' && <button className="pill-button secondary" disabled={creatingRentalId === solicitud.id} onClick={() => createRental(solicitud)}>{creatingRentalId === solicitud.id ? 'Creando...' : 'Crear alquiler'}</button>}</div>
          </article>
        ))}
        {!solicitudes.length && !error && <div className="empty-state">No hay solicitudes registradas.</div>}
      </div>
    </section>
  );
}
