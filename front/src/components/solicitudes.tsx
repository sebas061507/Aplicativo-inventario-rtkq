import { useState } from 'react';
import {
  useAceptarSolicitudMutation,
  useCrearAlquilerDesdeSolicitudMutation,
  useLazyGetEstadisticasSolicitudesQuery,
  useLazyGetSolicitudesQuery,
  useGetSolicitudesQuery,
  useRechazarSolicitudMutation,
} from '../api/solicitudapi';
import { getApiErrorMessage } from '../api/errorMessage';
import StatisticsExportButton from './statisticsExport';

type Props = {
  rol: 'auxiliar' | 'bibliotecario';
  onBack: () => void;
  onNotice: (message: string) => void;
  onCreateRental: () => void | Promise<void>;
  canExport?: boolean;
};

const labels: Record<string, string> = {
  pendiente: 'Pendiente',
  aceptada: 'Aceptada',
  rechazada: 'Rechazada',
  terminada: 'Alquiler creado',
};

export default function Solicitudes({ rol, onBack, onNotice, onCreateRental, canExport = false }: Props) {
  const { data: solicitudes = [], isLoading, isError } = useGetSolicitudesQuery(rol);
  const [aceptar] = useAceptarSolicitudMutation();
  const [rechazar] = useRechazarSolicitudMutation();
  const [crearAlquiler] = useCrearAlquilerDesdeSolicitudMutation();
  const [loadStatistics] = useLazyGetEstadisticasSolicitudesQuery();
  const [loadRecords] = useLazyGetSolicitudesQuery();
  const [error, setError] = useState('');
  const [creatingRentalId, setCreatingRentalId] = useState<number | null>(null);
  const [updatingSolicitudId, setUpdatingSolicitudId] = useState<number | null>(null);

  const update = async (id: number, action: typeof aceptar | typeof rechazar, message: string) => {
    setError('');
    setUpdatingSolicitudId(id);
    try {
      await action({ id, rol }).unwrap();
      onNotice(message);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo actualizar la solicitud.'));
    } finally {
      setUpdatingSolicitudId(null);
    }
  };

  const createRental = async (solicitud: { id: number }) => {
    setCreatingRentalId(solicitud.id);
    setError('');
    try {
      await crearAlquiler({ id: solicitud.id, rol }).unwrap();
      await onCreateRental();
      onNotice('Alquiler creado correctamente desde la solicitud.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'No se pudo crear el alquiler desde la solicitud.'));
    } finally {
      setCreatingRentalId(null);
    }
  };

  return (
    <section className="catalog-panel rental-page">
      <div className="catalog-toolbar">
        <div><span className="section-kicker">Gestión de solicitudes</span><h1 className="rental-title">Solicitudes de alquiler.</h1></div>
        <div className="panel-actions">
          {canExport && (
            <StatisticsExportButton
              loadStatistics={() => loadStatistics().unwrap()}
              loadRecords={() => loadRecords(rol).unwrap()}
              title="Estadísticas de solicitudes"
            />
          )}
          {onBack && <button className="pill-button muted" onClick={onBack}>← Volver al inventario</button>}
        </div>
      </div>
      {error && <div className="notice error" role="alert">{error}</div>}
      {isError && <div className="notice error" role="alert">No se pudieron cargar las solicitudes.</div>}
      <div className="rental-list">
        {solicitudes.map((solicitud: any) => (
          <article className="rental-card" key={solicitud.id}>
            <div>
              <span className="book-number">SOLICITUD <span className="counter-highlight">{solicitud.id}</span></span>
              <h3>Libros solicitados</h3>
              <ul className="rental-book-list">
                {(solicitud.detalles?.libros || solicitud.libros || []).map((book: any) => (
                  <li key={book.id}>
                    <span className="rental-book-title">{book.nombre}</span>
                    <span className="counter-highlight counter-highlight--request">{book.cantidad} ejemplar(es)</span>
                  </li>
                ))}
              </ul>
              <p>{solicitud.cliente?.nombre || `Cliente #${solicitud.clienteId}`}</p>
            </div>
            <div className="rental-details">
              <span className={`request-status ${solicitud.estado}`}>
                {labels[solicitud.estado] || solicitud.estado}
              </span>
              {solicitud.estado === 'pendiente' && (
                <>
                  <button
                    className="pill-button primary"
                    disabled={updatingSolicitudId === solicitud.id}
                    onClick={() => void update(solicitud.id, aceptar, 'Solicitud aceptada correctamente.')}
                  >
                    {updatingSolicitudId === solicitud.id ? 'Actualizando...' : 'Aceptar'}
                  </button>
                  <button
                    className="pill-button muted"
                    disabled={updatingSolicitudId === solicitud.id}
                    onClick={() => void update(solicitud.id, rechazar, 'Solicitud rechazada correctamente.')}
                  >
                    {updatingSolicitudId === solicitud.id ? 'Actualizando...' : 'Rechazar'}
                  </button>
                </>
              )}
              {solicitud.estado === 'aceptada' && (
                <button
                  className="pill-button secondary"
                  disabled={creatingRentalId === solicitud.id}
                  onClick={() => void createRental(solicitud)}
                >
                  {creatingRentalId === solicitud.id ? 'Creando...' : 'Crear alquiler'}
                </button>
              )}
            </div>
          </article>
        ))}
        {isLoading && <div className="empty-state">Cargando solicitudes...</div>}
        {!isLoading && !isError && !solicitudes.length && (
          <div className="empty-state">No hay solicitudes registradas.</div>
        )}
      </div>
    </section>
  );
}
