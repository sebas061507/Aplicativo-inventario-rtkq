import { useEffect, useState } from 'react';
import './App.css';
import { apiSlice } from './api/API.ts';
import type { UsuarioAutenticado } from './api/authApi';
import LibrosPage from './components/catalogo';
import LoginPage from './components/login';
import MyAlquileres from './components/alquileres';
import MySolicitudes, { SavedSolicitudes, SolicitudForm } from './components/misSolicitudes';
import LibrosInventario from './components/librosInventario';
import RentalForm from './components/formularioAlquiler';
import RegistroPage from './components/registro';
import Solicitudes from './components/solicitudes';
import UsuariosPage from './components/usuarios';
import { useAppDispatch } from './app/hooks';
import type { Libro } from './features/slice/libroSlice';

type SolicitudBook = Libro & { stock: number; cantidad: number };
type Path = '/catalogo' | '/login' | '/registro' | '/inventario' | '/alquileres' | '/solicitudes' | '/solicitudes/guardadas' | '/usuarios';

function getStoredUser(): UsuarioAutenticado | null {
  try {
    const stored = localStorage.getItem('biblioteca-user');
    return stored ? JSON.parse(stored) as UsuarioAutenticado : null;
  } catch {
    return null;
  }
}

function normalizePath(pathname: string): Path {
  const knownPaths: Path[] = [
    '/catalogo',
    '/login',
    '/registro',
    '/inventario',
    '/alquileres',
    '/solicitudes',
    '/solicitudes/guardadas',
    '/usuarios',
  ];
  return knownPaths.includes(pathname as Path) ? pathname as Path : '/catalogo';
}

function getActivePath(path: Path, user: UsuarioAutenticado | null): Path {
  if (!user && !['/catalogo', '/login', '/registro'].includes(path)) return '/login';
  if (user && (path === '/login' || path === '/registro')) return '/inventario';
  if (path === '/usuarios' && user?.rol !== 'bibliotecario') return '/inventario';
  if (path === '/solicitudes/guardadas' && user?.rol !== 'cliente') return '/solicitudes';
  return path;
}

export default function App() {
  const dispatch = useAppDispatch();
  const [user, setUser] = useState<UsuarioAutenticado | null>(getStoredUser);
  const [path, setPath] = useState<Path>(() => normalizePath(window.location.pathname));
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingRequest, setPendingRequest] = useState<SolicitudBook[] | null>(null);
  const [requestBooks, setRequestBooks] = useState<SolicitudBook[] | null>(null);
  const [rentalBooks, setRentalBooks] = useState<SolicitudBook[] | null>(null);

  const navigate = (nextPath: Path, replace = false) => {
    if (replace) window.history.replaceState(null, '', nextPath);
    else window.history.pushState(null, '', nextPath);
    setPath(nextPath);
  };

  useEffect(() => {
    const handlePopState = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activePath = getActivePath(path, user);

  useEffect(() => {
    if (activePath !== path) window.history.replaceState(null, '', activePath);
  }, [activePath, path]);

  const authenticate = (authenticatedUser: UsuarioAutenticado) => {
    localStorage.setItem('biblioteca-user', JSON.stringify(authenticatedUser));
    localStorage.setItem('rol', authenticatedUser.rol);
    setUser(authenticatedUser);
    setNotice(null);
    navigate('/inventario', true);
    if (pendingRequest?.length) {
      setRequestBooks(pendingRequest);
      setPendingRequest(null);
    }
  };

  const requestRental = (books: SolicitudBook[]) => {
    if (books.some((book) => (
      !Number.isInteger(book.cantidad)
      || book.cantidad < 1
      || book.cantidad > book.stock
    ))) {
      setNotice({ type: 'error', text: 'Cada cantidad debe ser un entero entre 1 y el stock disponible.' });
      return;
    }
    if (!user) {
      setPendingRequest(books);
      navigate('/login');
      return;
    }
    if (user.rol !== 'cliente') {
      setNotice({ type: 'error', text: 'Solo los clientes pueden crear solicitudes de alquiler.' });
      return;
    }
    setRequestBooks(books);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('rol');
    localStorage.removeItem('biblioteca-user');
    dispatch(apiSlice.util.resetApiState());
    setUser(null);
    setNotice(null);
    setPendingRequest(null);
    setRequestBooks(null);
    setRentalBooks(null);
    navigate('/catalogo', true);
  };

  const isClient = user?.rol === 'cliente';
  const canManageUsers = user?.rol === 'bibliotecario';

  if (!user && activePath === '/login') {
    return <LoginPage onLogin={authenticate} onRegister={() => navigate('/registro')} />;
  }
  if (!user && activePath === '/registro') {
    return <RegistroPage onRegister={authenticate} onLogin={() => navigate('/login')} />;
  }
  if (!user) {
    return (
      <LibrosPage
        onLogin={() => navigate('/login')}
        onRequestRental={requestRental}
      />
    );
  }

  let pageContent;
  switch (activePath) {
    case '/alquileres':
      pageContent = <MyAlquileres canExport={canManageUsers} user={user} onBack={() => navigate('/inventario')} />;
      break;
    case '/solicitudes':
      pageContent = isClient
        ? <MySolicitudes onBack={() => navigate('/inventario')} />
        : <Solicitudes
          rol={user.rol === 'auxiliar' ? 'auxiliar' : 'bibliotecario'}
          onBack={() => navigate('/inventario')}
          onCreateRental={() => navigate('/alquileres')}
          onNotice={(text) => setNotice({ type: 'success', text })}
          canExport={canManageUsers}
        />;
      break;
    case '/solicitudes/guardadas':
      pageContent = <SavedSolicitudes userId={user.id} onBack={() => navigate('/inventario')} />;
      break;
    case '/usuarios':
      pageContent = canManageUsers
        ? <UsuariosPage currentUser={user} />
        : <LibrosInventario onOpenRental={setRentalBooks} user={user} />;
      break;
    case '/catalogo':
    case '/inventario':
      pageContent = isClient
        ? <LibrosPage isAuthenticated onLogin={() => navigate('/login')} onRequestRental={requestRental} />
        : <LibrosInventario onOpenRental={setRentalBooks} user={user} />;
      break;
    default:
      pageContent = <LibrosInventario onOpenRental={setRentalBooks} user={user} />;
  }

  return (
    <div className="vintage-app">
      <header className="topbar">
        <button className="brand-pill" onClick={() => navigate('/inventario')} type="button">
          <span className="brand-seal">B</span> Biblioteca <span className="brand-dot" />
        </button>
        <nav className="pill-nav" aria-label="Navegación principal">
          <button className={activePath === '/inventario' ? 'active' : ''} onClick={() => navigate('/inventario')} type="button">
            {isClient ? 'Catálogo' : 'Inventario'}
          </button>
          <button className={activePath === '/alquileres' ? 'active' : ''} onClick={() => navigate('/alquileres')} type="button">
            {isClient ? 'Mis alquileres' : 'Alquileres'}
          </button>
          <button className={activePath === '/solicitudes' ? 'active' : ''} onClick={() => navigate('/solicitudes')} type="button">
            {isClient ? 'Mis solicitudes' : 'Solicitudes'}
          </button>
          {isClient && (
            <button className={activePath === '/solicitudes/guardadas' ? 'active' : ''} onClick={() => navigate('/solicitudes/guardadas')} type="button">
              Guardadas
            </button>
          )}
          {canManageUsers && (
            <button className={activePath === '/usuarios' ? 'active' : ''} onClick={() => navigate('/usuarios')} type="button">
              Usuarios
            </button>
          )}
        </nav>
        <button className="staff-pill logout-pill" onClick={logout} type="button">
          {user.nombre || 'Usuario'} · Salir <span className="online-dot" />
        </button>
      </header>
      {notice && (
        <div className={`notice ${notice.type}`} role="status">
          {notice.text}
          <button aria-label="Cerrar aviso" onClick={() => setNotice(null)} type="button">×</button>
        </div>
      )}
      {pageContent}
      {requestBooks && (
        <SolicitudForm
          libros={requestBooks}
          onClose={() => setRequestBooks(null)}
          onSaved={(text) => {
            setRequestBooks(null);
            setNotice({ type: 'success', text });
            navigate('/solicitudes');
          }}
          userId={user.id}
        />
      )}
      {rentalBooks && (
        <RentalForm
          books={rentalBooks}
          onClose={() => setRentalBooks(null)}
          onSaved={(text) => setNotice({ type: 'success', text })}
          user={user}
        />
      )}
    </div>
  );
}
