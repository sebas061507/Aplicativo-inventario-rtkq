export function renderNav(activeView) {
  return `
    <nav class="navbar">
      <a class="brand" href="#inventario" data-view="inventario">
        <span class="brand-mark">B</span><span>Biblioteca</span>
      </a>
      <div class="nav-links">
        <a href="#inventario" data-view="inventario" class="${activeView === 'inventario' ? 'active' : ''}">Inventario</a>
        <a href="#alquilados" data-view="alquilados" class="${activeView === 'alquilados' ? 'active' : ''}">Alquileres</a>
      </div>
    </nav>`;
}
