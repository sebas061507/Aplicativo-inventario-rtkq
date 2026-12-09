import React, { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  activarDesactivarLibro,
  actualizarLibro,
  crearLibro,
  obtenerLibros,
  subirPortada
} from './services/libroService.js';
import LoginPage from './pages/loginPage.jsx';
import LibrosPage from './pages/librosPage.jsx';
import { obtenerUsuarios } from './services/usuarioService.js';
import { actualizarAlquiler, crearAlquiler, obtenerAlquileres } from './services/alquilerService.js';
import MySolicitudes, { SavedSolicitudes, SolicitudForm } from './pages/mySolicitudes.jsx';
import Solicitudes from './pages/bibliotecario/solicitudes.jsx';
import UsuariosPage from './pages/bibliotecario/usuarios.jsx';
import RegistroPage from './pages/registroPage.jsx';
import InventarioPage from './pages/InventarioPage.jsx';
import MyAlquileres from './pages/MyAlquileres.jsx';

const API_ORIGIN = 'http://localhost:5000';

function portadaUrl(portada) {
  return portada?.startsWith('/') ? `${API_ORIGIN}${portada}` : portada;
}

function availableStock(book) {
  return Number(book.stock ?? book.cantidad ?? 0);
}

const RENTALS_KEY = 'inventario-alquileres';

function readRentals() {
  try {
    return JSON.parse(localStorage.getItem(RENTALS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveRentals(rentals) {
  localStorage.setItem(RENTALS_KEY, JSON.stringify(rentals));
}

function AuthenticatedLayout({ user, notice, onDismissNotice, onLogout, rentalCount }) {
  const isClient = user.rol === 'cliente'
  const esAuxiliar = user.rol === 'auxiliar';
  return (
    <div className="vintage-app">
      <header className="topbar">
        <Link className="brand-pill" to="/inventario"><span className="brand-seal">B</span> Biblioteca <span className="brand-dot" /></Link>
        <nav className="pill-nav">
          <NavLink to="/inventario">{isClient ? 'Catálogo' : 'Inventario'}</NavLink>
          <NavLink to="/alquileres">{isClient ? 'Mis alquileres' : 'Alquileres'} </NavLink>
          <NavLink to="/solicitudes">{isClient ? 'Mis solicitudes' : 'Solicitudes'}</NavLink>
          {isClient && <NavLink to="/solicitudes/guardadas">Guardadas</NavLink>}
          {!isClient && !esAuxiliar && <NavLink to="/usuarios">Usuarios</NavLink>}
        </nav>
        <button className="staff-pill logout-pill" onClick={onLogout}>{user.nombre || 'Usuario'} · Salir <span className="online-dot" /></button>
      </header>
      {notice && <div className={`notice ${notice.type}`}>{notice.text}<button onClick={onDismissNotice}>×</button></div>}
      <main className="inventory-shell"><Outlet /></main>
    </div>
  );
}

function RequireAuth({ user }) {
  const location = useLocation();
  return user
    ? <Outlet />
    : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

function LoginRequiredModal({ onLogin, onClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card login-required-modal">
        <div className="modal-heading">
          <div><span className="section-kicker">Solicitud de alquiler</span><h2>Necesitas iniciar sesión.</h2></div>
          <button className="pill-button muted" type="button" onClick={onClose}>Cerrar</button>
        </div>
        <p className="modal-description">Debes iniciar sesion o registrarte para guardar tu solicitud de alquiler. Al iniciar sesion se guardará automaticamente en Mis solicitudes, sin enviarla todavía.</p>
        <button className="pill-button primary full" type="button" onClick={onLogin}>Iniciar sesión</button>
      </section>
    </div>
  );
}

function itemsTotal(quantities) {
  return Object.values(quantities).reduce((total, quantity) => total + Number(quantity || 0), 0);
}

function rentalItems(rental) {
  const detailBooks = rental.detalles && !Array.isArray(rental.detalles)
    ? rental.detalles.libros
    : rental.detalles;
  if (Array.isArray(detailBooks) && detailBooks.length) {
    return detailBooks.map((detail) => ({
      libroId: detail.libroId || detail.libro?.id,
      nombre: detail.libro?.nombre || detail.nombre || `Libro #${detail.libroId}`,
      cantidad: Number(detail.cantidad || 0),
      cantidadDevuelta: Number(detail.cantidadDevuelta || 0)
    }));
  }

  if (Array.isArray(rental.libros) && rental.libros.length) {
    return rental.libros.map((book) => ({
      libroId: book.id || book.libroId,
      nombre: book.nombre || book.libro?.nombre || `Libro #${book.id || book.libroId}`,
      cantidad: Number(book.cantidad || 0),
      cantidadDevuelta: Number(book.cantidadDevuelta || 0)
    }));
  }

  return [];
}

function normalizeRental(rental) {
  const items = rentalItems(rental);
  return {
    ...rental,
    libros: items,
    libroNombre: items.map((item) => item.nombre).join(', '),
    fecha: rental.fechaAlquiler,
    fechaLimite: rental.fechaEsperadaDevolución,
    estado: rental.estado === 'alquilado' ? 'activo' : rental.estado === 'devuelto' ? 'entregado' : rental.estado,
    cantidad: items.reduce((total, item) => total + item.cantidad, 0),
    cantidadDevuelta: items.reduce((total, item) => total + item.cantidadDevuelta, 0)
  };
}

function ReturnForm({ rental, onClose, onSaved }) {
  const books = rentalItems(rental);
  const [quantities, setQuantities] = useState(() => Object.fromEntries(
    books.map((book) => [book.libroId, book.cantidadDevuelta])
  ));
  const [error, setError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const returnedBooks = books.map((book) => ({
      ...book,
      cantidadDevuelta: Number(quantities[book.libroId])
    }));
    const invalid = returnedBooks.some((book, index) => (
      !Number.isInteger(book.cantidadDevuelta)
      || book.cantidadDevuelta < books[index].cantidadDevuelta
      || book.cantidadDevuelta > book.cantidad
    ));

    if (invalid) {
      setError('Cada cantidad recibida debe estar entre la cantidad ya registrada y la alquilada.');
      return;
    }

    onSaved(returnedBooks);
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-heading">
          <div><span className="section-kicker">Recepción de libros</span><h2>Registrar devolución</h2></div>
          <button className="pill-button muted" type="button" onClick={onClose}>Cerrar</button>
        </div>
        <p className="modal-description">Indica cuántos ejemplares recibiste de cada libro.</p>
        {error && <div className="notice error">{error}</div>}
        <div className="form-grid rental-return-books">
          {books.map((book) => <label className="wide" key={book.libroId}>
            <div className="rental-return-book-heading">
              <span className="rental-return-book-title">{book.nombre}</span>
              <span className="rental-return-book-counts">
                <span className="counter-highlight counter-highlight--sage">{book.cantidad} alquilados</span>
                <span className="counter-highlight counter-highlight--gold">{book.cantidad - book.cantidadDevuelta} pendientes</span>
              </span>
            </div>
            <input
              type="number"
              min={book.cantidadDevuelta}
              max={book.cantidad}
              value={quantities[book.libroId]}
              onChange={(event) => setQuantities({ ...quantities, [book.libroId]: event.target.value })}
              required
            />
          </label>)}
        </div>
        <div className="request-modal-actions">
          <button className="pill-button muted" type="button" onClick={() => { onSaved(books.map((book) => ({ ...book, cantidadDevuelta: book.cantidad }))); onClose(); }}>Devolución completa</button>
          <button className="pill-button primary">Guardar devolución</button>
        </div>
      </form>
    </div>
  );
}

function RentalForm({ books, user, initialClient, initialClientId, onClose, onSaved }) {
  const isClient = user?.rol === 'cliente';
  const hasRequestClient = Number.isInteger(Number(initialClientId));
  const [quantities, setQuantities] = useState(() => Object.fromEntries(books.map((book) => [book.id, book.cantidad || 1])));
  const [clientes, setClientes] = useState(isClient ? [user] : initialClient ? [initialClient] : []);
  const [documentoBusqueda, setDocumentoBusqueda] = useState(isClient ? user.documentoIdentidad : initialClient?.documentoIdentidad || '');
  const [clienteSeleccionado, setClienteSeleccionado] = useState(isClient ? user : initialClient || { id: Number(initialClientId) });
  const [error, setError] = useState('');
  const [loadingClientes, setLoadingClientes] = useState(!isClient && !hasRequestClient);

  useEffect(() => {
    if (isClient || hasRequestClient) return;
    obtenerUsuarios()
      .then((usuarios) => setClientes(usuarios.filter((cliente) => cliente.rol === 'cliente' && cliente.activo)))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoadingClientes(false));
  }, [hasRequestClient, isClient]);

  const selectClient = (event) => {
    const documento = event.target.value;
    setDocumentoBusqueda(documento);
    setClienteSeleccionado(clientes.find((cliente) => cliente.documentoIdentidad === documento) || null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const items = books.map((book) => ({ libroId: book.id, cantidad: Number(quantities[book.id]) }));
    const clienteId = hasRequestClient ? Number(initialClientId) : clienteSeleccionado?.id;
    if (!clienteId || items.some((item, index) => !Number.isInteger(item.cantidad) || item.cantidad < 1 || item.cantidad > books[index].stock)) {
      setError('Selecciona un cliente y cantidades válidas para todos los libros.');
      return;
    }
    const fecha = new Date();
    const limite = new Date(fecha);
    limite.setDate(limite.getDate() + 4);
    try {
      await crearAlquiler({
        fechaAlquiler: fecha.toISOString(),
        fechaEsperadaDevolucion: limite.toISOString(),
        clienteId,
        libros: items
      });
    } catch (requestError) {
      setError(requestError.message);
      return;
    }
    const rental = {
      id: crypto.randomUUID(),
      libros: books.map((book, index) => ({ ...book, cantidad: items[index].cantidad })),
      libroNombre: books.map((book) => book.nombre).join(', '),
      cantidad: items.reduce((total, item) => total + item.cantidad, 0),
      cantidadDevuelta: 0,
      fecha: fecha.toISOString(),
      fechaLimite: limite.toISOString(),
      estado: 'activo',
      clienteId,
      cliente: {
        nombre: clienteSeleccionado.nombre,
        documento: clienteSeleccionado.documentoIdentidad,
        telefono: clienteSeleccionado.telefono
      }
    };
    saveRentals([rental, ...readRentals()]);
    onSaved('Alquiler registrado correctamente.');
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-heading"><div><span className="section-kicker">{hasRequestClient ? 'Solicitud aceptada' : 'Nuevo préstamo'}</span><h2>{hasRequestClient ? 'Confirmar alquiler' : 'Alquilar libro'}</h2></div><button className="pill-button muted" type="button" onClick={onClose}>Cerrar</button></div>
        <p className="modal-description"><span className="counter-highlight">{books.length} libros</span> seleccionados · <span className="counter-highlight counter-highlight--sage">{itemsTotal(quantities)} ejemplares</span></p>
        {error && <div className="notice error">{error}</div>}
        <div className="form-grid">
          {!hasRequestClient && <label className="wide">Buscar cliente por documento
            <input
              list="clientes-documentos"
              value={documentoBusqueda}
              onChange={selectClient}
              placeholder={loadingClientes ? 'Cargando clientes...' : 'Escribe el documento'}
              readOnly={isClient}
              required
            />
            <datalist id="clientes-documentos">
              {clientes.map((cliente) => <option key={cliente.id} value={cliente.documentoIdentidad}>{cliente.nombre}</option>)}
            </datalist>
          </label>}
          <label>Nombre<input value={clienteSeleccionado?.nombre || ''} readOnly /></label>
          <label>Documento<input value={clienteSeleccionado?.documentoIdentidad || clienteSeleccionado?.documento || ''} readOnly /></label>
          <label>Correo<input value={clienteSeleccionado?.email || ''} readOnly /></label>
          <label>Teléfono<input value={clienteSeleccionado?.telefono || ''} readOnly /></label>
          <div className="wide rental-selected-books">
            {books.map((book) => <label key={book.id}>{book.nombre} · {book.stock} disponibles
              <input type="number" min="1" max={book.stock} value={quantities[book.id]} onChange={(event) => setQuantities({ ...quantities, [book.id]: event.target.value })} readOnly={hasRequestClient} required />
            </label>)}
          </div>
        </div>
        <button className="pill-button primary full">Crear alquiler</button>
      </form>
    </div>
  );
}

function LibroForm({ libro, onClose, onSaved }) {
  const [form, setForm] = useState({
    nombre: libro?.nombre || '',
    autor: libro?.autor || '',
    fecha_publicacion: libro?.fecha_publicacion?.slice(0, 10) || '',
    edicion: libro?.edicion || '',
    stock: libro?.stock ?? 0,
    sinopsis: libro?.sinopsis || ''
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(portadaUrl(libro?.portada));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const selectCover = (event) => {
    const selected = event.target.files?.[0] || null;
    setFile(selected);
    setPreview(selected ? URL.createObjectURL(selected) : portadaUrl(libro?.portada));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const portada = file ? await subirPortada(file) : libro?.portada;
      const payload = { ...form, stock: Number(form.stock), portada };
      if (libro) await actualizarLibro(libro.id, payload);
      else await crearLibro(payload);
      await onSaved();
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal-card" onSubmit={submit}>
        <div className="modal-heading">
          <div>
            <span className="section-kicker">{libro ? 'Actualizar ficha' : 'Nueva ficha'}</span>
            <h2>{libro ? 'Editar libro' : 'Agregar libro'}</h2>
          </div>
          <button className="pill-button muted" type="button" onClick={onClose}>Cerrar</button>
        </div>
        {error && <div className="notice error">{error}</div>}
        <div className="form-grid">
          <label>Título<input name="nombre" value={form.nombre} onChange={updateField} required maxLength="150" /></label>
          <label>Autor<input name="autor" value={form.autor} onChange={updateField} required maxLength="100" /></label>
          <label>Fecha de publicación<input name="fecha_publicacion" type="date" value={form.fecha_publicacion} onChange={updateField} required /></label>
          <label>Edición<input name="edicion" value={form.edicion} onChange={updateField} maxLength="50" /></label>
          <label>Stock<input name="stock" type="number" min="0" value={form.stock} onChange={updateField} required /></label>
          <label className="wide">Portada
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={selectCover} />
            <small>JPG, PNG, GIF o WebP</small>
            {preview && <img className="form-cover-preview" src={preview} alt="Vista previa de portada" />}
          </label>
          <label className="wide">Sinopsis<textarea name="sinopsis" value={form.sinopsis} onChange={updateField} maxLength="500" /></label>
        </div>
        <button className="pill-button primary full" disabled={saving}>{saving ? 'Guardando...' : 'Guardar libro'}</button>
      </form>
    </div>
  );
}

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('biblioteca-user') || 'null'); } catch { return null; }
  });
  const [libros, setLibros] = useState([]);
  const [modalBook, setModalBook] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('todos');
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rentals, setRentals] = useState(readRentals);
  const [rentalBook, setRentalBook] = useState(null);
  const [returningRental, setReturningRental] = useState(null);
  const [requestBooks, setRequestBooks] = useState(null);
  const [pendingRequestBooks, setPendingRequestBooks] = useState(null);
  const [loginRequiredBook, setLoginRequiredBook] = useState(null);
  const [selectedBooks, setSelectedBooks] = useState([]);
  const [selectedRequestBooks, setSelectedRequestBooks] = useState([]);
  const [requestQuantities, setRequestQuantities] = useState({});
  const isClient = user?.rol === 'cliente';

  const loadBooks = async () => {
    setLoading(true);
    try {
      setLibros(await obtenerLibros());
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const loadRentals = async () => {
    try {
      const backendRentals = await obtenerAlquileres();
      if (!Array.isArray(backendRentals)) {
        throw new Error('La respuesta de alquileres no tiene un formato válido.');
      }
      const normalizedRentals = backendRentals.map(normalizeRental);
      setRentals(normalizedRentals);
      saveRentals(normalizedRentals);
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    }
  };

  useEffect(() => {
    loadBooks();
  }, [user]);

  useEffect(() => {
    if (user && location.pathname === '/alquileres') loadRentals();
  }, [user, location.pathname]);

  const refreshAfterRequestRental = async () => {
    await Promise.all([loadBooks(), loadRentals()]);
  };

  const userRentals = isClient
    ? rentals.filter((rental) => rental.clienteId === user.id)
    : rentals;

  const requestRental = (books) => {
    const normalizedBooks = (Array.isArray(books) ? books : [books]).map((book) => ({
      ...book,
      stock: availableStock(book),
      cantidad: Number(book.cantidad || 1)
    }));
    if (normalizedBooks.some((book) => !Number.isInteger(book.cantidad) || book.cantidad < 1 || book.cantidad > book.stock)) {
      setNotice({ type: 'error', text: 'Cada cantidad debe ser un entero entre 1 y el stock disponible.' });
      return false;
    }
    setNotice(null);
    if (!user) {
      setPendingRequestBooks(normalizedBooks);
      setLoginRequiredBook(normalizedBooks[0]);
      return true;
    }
    setRequestBooks(normalizedBooks);
    return true;
  };

  const openCreate = () => { setModalBook(null); setModalOpen(true); };
  const openEdit = (book) => { setModalBook(book); setModalOpen(true); };
  const toggleBookSelection = (book) => {
    setSelectedBooks((current) => current.some((item) => item.id === book.id)
      ? current.filter((item) => item.id !== book.id)
      : [...current, book]);
  };
  const toggleRequestBookSelection = (book) => {
    setSelectedRequestBooks((current) => current.some((item) => item.id === book.id)
      ? current.filter((item) => item.id !== book.id)
      : [...current, book]);
    setRequestQuantities((current) => ({ ...current, [book.id]: current[book.id] || 1 }));
  };
  const saveSelectedRequestBooks = () => {
    const books = selectedRequestBooks.map((book) => ({
      ...book,
      cantidad: Number(requestQuantities[book.id] || 1)
    }));
    if (requestRental(books)) {
      setSelectedRequestBooks([]);
    }
  };
  const openRental = (books) => {
    setRentalBook(books);
  };

  const toggleStatus = async (book) => {
    try {
      await activarDesactivarLibro(book.id);
      await loadBooks();
      setNotice({ type: 'success', text: `Libro ${book.activo ? 'desactivado' : 'activado'} correctamente.` });
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    }
  };

  const completeRental = (message) => {
    setNotice({ type: 'success', text: message });
  };

  const returnRental = async (rental, returnedBooks) => {
    const completa = returnedBooks.every((book) => book.cantidadDevuelta === book.cantidad);
    if (Number.isInteger(Number(rental.id))) {
      try {
        await actualizarAlquiler(rental.id, {
          devoluciones: returnedBooks.map(({ libroId, cantidadDevuelta: received }) => ({
            libroId,
            cantidadDevuelta: received
          }))
        });
      } catch (error) {
        setNotice({ type: 'error', text: error.message });
        return;
      }
    }
    await Promise.all([loadBooks(), loadRentals()]);
    setNotice({ type: 'success', text: completa ? 'Alquiler terminado correctamente.' : 'Devolución parcial registrada.' });
  };

  const completeReturn = (rental) => {
    returnRental(rental, rentalItems(rental).map((book) => ({
      ...book,
      cantidadDevuelta: book.cantidad
    })));
  };

  const completeAuthentication = (authenticatedUser) => {
    localStorage.setItem('biblioteca-user', JSON.stringify(authenticatedUser));
    setUser(authenticatedUser);
    if (pendingRequestBooks?.length) {
      setRequestBooks(pendingRequestBooks);
      setPendingRequestBooks(null);
    }
    navigate('/inventario', { replace: true });
  };

  const handleBookRental = (books) => isClient ? requestRental(books) : openRental(books);

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/catalogo" replace />} />
        <Route path="/catalogo" element={<LibrosPage onLogin={() => navigate('/login')} onRequestRental={requestRental} />} />
        <Route path="/login" element={user ? <Navigate to="/inventario" replace /> : <LoginPage onLogin={completeAuthentication} />} />
        <Route path="/registro" element={user ? <Navigate to="/inventario" replace /> : <RegistroPage onRegister={completeAuthentication} />} />
        <Route element={<RequireAuth user={user} />}>
          <Route element={<AuthenticatedLayout
            user={user}
            notice={notice}
            onDismissNotice={() => setNotice(null)}
            rentalCount={userRentals.filter((item) => item.estado === 'activo').length}
            onLogout={() => {
              localStorage.removeItem('biblioteca-user');
              localStorage.removeItem('token');
              setUser(null);
              navigate('/catalogo', { replace: true });
            }}
          />}>
            <Route path="/inventario" element={<InventarioPage
              user={user}
              books={libros}
              loading={loading}
              search={search}
              onSearchChange={setSearch}
              filter={filter}
              onFilterChange={setFilter}
              selectedBooks={selectedBooks}
              selectedRequestBooks={selectedRequestBooks}
              requestQuantities={requestQuantities}
              onRequestQuantityChange={(bookId, value) => setRequestQuantities((current) => ({ ...current, [bookId]: value }))}
              onToggleBook={toggleBookSelection}
              onToggleRequestBook={toggleRequestBookSelection}
              onCreateBook={openCreate}
              onOpenRental={handleBookRental}
              onOpenEdit={openEdit}
              onToggleStatus={toggleStatus}
              onSaveSelectedRequests={saveSelectedRequestBooks}
            />} />
            <Route path="/solicitudes" element={isClient
              ? <MySolicitudes onBack={() => navigate('/inventario')} />
              : <Solicitudes canExport={user?.rol === 'bibliotecario'} onBack={() => navigate('/inventario')} onNotice={(text) => setNotice({ type: 'success', text })} onCreateRental={refreshAfterRequestRental} />} />
            <Route path="/solicitudes/guardadas" element={isClient
              ? <SavedSolicitudes onBack={() => navigate('/inventario')} />
              : <Navigate to="/solicitudes" replace />} />
            <Route path="/alquileres" element={<MyAlquileres
              rentals={userRentals}
              isClient={isClient}
              canExport={user?.rol === 'bibliotecario'}
              onBack={() => navigate('/inventario')}
              onReturn={setReturningRental}
              onCompleteReturn={completeReturn}
            />} />
            <Route path="/usuarios" element={user?.rol === 'bibliotecario'
              ? <UsuariosPage currentUser={user} />
              : <Navigate to="/inventario" replace />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to={user ? '/inventario' : '/catalogo'} replace />} />
      </Routes>
      {loginRequiredBook && !user && <LoginRequiredModal
        onClose={() => setLoginRequiredBook(null)}
        onLogin={() => { setLoginRequiredBook(null); navigate('/login'); }}
      />}
      {modalOpen && <LibroForm libro={modalBook} onClose={() => setModalOpen(false)} onSaved={loadBooks} />}
      {rentalBook && <RentalForm books={rentalBook} user={user} initialClient={rentalBook[0]?.cliente} initialClientId={rentalBook[0]?.clienteId} onClose={() => setRentalBook(null)} onSaved={async () => { await Promise.all([loadBooks(), loadRentals()]); completeRental('Alquiler registrado correctamente.'); setSelectedBooks([]); }} />}
      {returningRental && <ReturnForm rental={returningRental} onClose={() => setReturningRental(null)} onSaved={(returnedBooks) => returnRental(returningRental, returnedBooks)} />}
      {requestBooks && <SolicitudForm
        libros={requestBooks}
        userId={user.id}
        onClose={() => setRequestBooks(null)}
        onSaved={(text) => {
          setRequestBooks(null);
          setSelectedRequestBooks([]);
          setNotice({ type: 'success', text });
          navigate('/solicitudes');
        }}
      />}
    </>
  );
}

export default App;
