const STORAGE_KEY = 'inventario-alquileres';

export function obtenerAlquileres() {
  try {
    const alquileres = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return alquileres.map((alquiler) => {
      const fecha = alquiler.fecha || new Date().toISOString();
      const fechaLimite = alquiler.fechaLimite || calcularFechaLimite(fecha);
      const libros = Array.isArray(alquiler.libros)
        ? alquiler.libros
        : alquiler.libroId
          ? [{
            id: alquiler.libroId,
            nombre: alquiler.libroNombre,
            cantidad: alquiler.cantidad,
            cantidadDevuelta: alquiler.cantidadDevuelta || 0
          }]
          : [];
      return {
        ...alquiler,
        id: alquiler.id || `${libros[0]?.id || 'alquiler'}-${fecha}`,
        libros,
        fecha,
        fechaLimite,
        estado: alquiler.estado || 'activo'
      };
    });
  } catch {
    return [];
  }
}

export function guardarAlquiler(alquiler) {
  const alquileres = obtenerAlquileres();
  alquileres.unshift(alquiler);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alquileres));
}

export function actualizarAlquiler(id, cambios) {
  const alquileres = obtenerAlquileres().map((alquiler) =>
    alquiler.id === id ? { ...alquiler, ...cambios } : alquiler
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alquileres));
}

export function sincronizarAlquileresConLibros(libros) {
  const alquileres = obtenerAlquileres();
  const actualizados = alquileres.map((alquiler) => {
    const librosAlquilados = alquiler.libros.map((alquilerLibro) => {
      const libroId = Number(alquilerLibro.id || alquilerLibro.libroId);
      const libro = libros.find((item) => item.id === libroId);
      if (!libro) return alquilerLibro;

      return {
        ...alquilerLibro,
        id: libro.id,
        libroId: libro.id,
        nombre: libro.nombre,
        autor: libro.autor,
        activo: libro.activo,
        stock: libro.stock
      };
    });

    return {
      ...alquiler,
      libros: librosAlquilados,
      libroNombre: librosAlquilados.map((libro) => libro.nombre).filter(Boolean).join(', ')
    };
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(actualizados));
  return actualizados;
}

export function renderAlquileres(libros = []) {
  const alquileres = sincronizarAlquileresConLibros(libros);
  if (!alquileres.length) {
    return '<section class="card empty-panel"><p class="eyebrow">Préstamos</p><h2>No hay alquileres registrados</h2><p>Los alquileres aparecerán aquí con los datos del cliente.</p></section>';
  }

  return `
    <section class="card table-card">
      <div class="card-heading"><div><p class="eyebrow">Préstamos</p><h2>Libros alquilados</h2></div><div class="heading-actions"><button type="button" class="button button-ghost" id="refresh-rentals">Actualizar</button><span class="book-count compact"><strong>${alquileres.length}</strong><span>registros</span></span></div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Libro</th><th>Cliente</th><th>Alquiler</th><th>Entrega límite</th><th>Estado</th><th>Acción</th></tr></thead>
        <tbody>${alquileres.map((item) => `
          <tr>
            <td><strong>${escapeHtml(item.libroNombre)}</strong><small>${escapeHtml(item.libroAutor || 'Autor no disponible')}</small></td>
            <td>${escapeHtml(item.cliente.nombre)}<small>${escapeHtml(item.cliente.documento)}</small></td>
            <td>${formatearFecha(item.fecha)}<small>${escapeHtml(item.cliente.telefono)}</small></td>
            <td>${formatearFecha(item.fechaLimite)}</td>
            <td>${renderEstado(item)}</td>
            <td>${item.estado === 'activo' ? `<button class="icon-button return-book" type="button" data-id="${item.id}">Confirmar entrega</button>` : '<span class="returned">Cerrado</span>'}</td>
          </tr>`).join('')}</tbody>
      </table></div>
    </section>`;
}

function renderEstado(item) {
  if (item.estado !== 'activo') return '<span class="status returned">Entregado</span>';
  if (new Date(item.fechaLimite).getTime() < Date.now()) return '<span class="status overdue">Atrasado</span>';
  return '<span class="status active">En alquiler</span>';
}

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short'
  });
}

function calcularFechaLimite(fecha) {
  const fechaLimite = new Date(fecha);
  fechaLimite.setDate(fechaLimite.getDate() + 4);
  return fechaLimite.toISOString();
}

function escapeHtml(value = '') {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}
