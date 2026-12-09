import { useEffect, useState } from "react";

import {
  libroApi,
  useGetLibrosQuery,
  useLazyGetLibrosQuery,
  useLazyGetEstadisticasLibrosQuery,
  useCreateLibroMutation,
  useUpdateLibroMutation,
  usePatchLibroMutation,
  useUploadPortadaMutation,
} from "../api/libroApi";

import {
  seleccionarLibro,
  limpiarLibroSeleccionado,
  activarEdicion,
  desactivarEdicion,
  cambiarFiltro,
} from "../features/slice/libroSlice";

import { useAppDispatch, useAppSelector } from "../app/hooks";

import type { Libro } from "../features/slice/libroSlice";
import type { UsuarioAutenticado } from "../api/authApi";
import { getApiErrorMessage } from "../api/errorMessage";
import StatisticsExportButton from "./statisticsExport";

type Props = {
  user?: UsuarioAutenticado;
  onOpenRental?: (books: Array<Libro & { stock: number; cantidad: number }>) => void;
};

type FormularioLibro = Omit<Libro, "id"> & {
  fecha_publicacion: string;
  stock: number;
};

const formularioInicial: FormularioLibro = {
  nombre: "",
  sinopsis: "",
  autor: "",
  fecha_publicacion: "",
  edicion: "",
  portada: "",
  activo: true,
  stock: 1,
};

function stockCounterClass(stock: number) {
  if (stock < 5) return "counter-highlight--stock-low";
  if (stock < 10) return "counter-highlight--stock-medium";
  if (stock > 12) return "counter-highlight--stock-high";
  return "counter-highlight--stock-normal";
}

function availableStock(libro: Libro) {
  return Number((libro as Libro & { stock?: number; cantidad?: number }).stock
    ?? (libro as Libro & { cantidad?: number }).cantidad
    ?? 0);
}

export const Libros = ({ user, onOpenRental }: Props) => {
  const dispatch = useAppDispatch();
  const { libroSeleccionado, modoEdicion, filtro } = useAppSelector(
    (state) => state.libros,
  );
  const {
    data: libros = [],
    isLoading,
    isError,
  } = useGetLibrosQuery(undefined);

  const [createLibro, { isLoading: creando }] = useCreateLibroMutation();
  const [updateLibro, { isLoading: actualizando }] = useUpdateLibroMutation();
  const [patchLibro, { isLoading: cambiandoEstado }] = usePatchLibroMutation();
  const [uploadPortada] = useUploadPortadaMutation();
  const [loadStatistics] = useLazyGetEstadisticasLibrosQuery();
  const [loadRecords] = useLazyGetLibrosQuery();

  const [formulario, setFormulario] = useState<FormularioLibro>(formularioInicial);
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [error, setError] = useState("");
  const [selectedBooks, setSelectedBooks] = useState<Libro[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const canManageBooks = !user || user.rol === "bibliotecario";

  useEffect(() => () => {
    if (coverPreview.startsWith("blob:")) URL.revokeObjectURL(coverPreview);
  }, [coverPreview]);

  const activos = libros.filter((libro: Libro) => libro.activo).length;
  const totalEjemplares = libros.reduce(
    (total: number, libro: Libro) => total + availableStock(libro),
    0,
  );
  const librosFiltrados = libros.filter((libro: Libro) => {
    const coincideTexto = `${libro.nombre} ${libro.autor}`
      .toLowerCase()
      .includes(filtro.toLowerCase());
    const coincideEstado = filtroEstado === "todos"
      || (filtroEstado === "activos" ? libro.activo : !libro.activo);
    return coincideTexto && coincideEstado;
  });

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = event.target;
    setFormulario((actual) => ({
      ...actual,
      [name]: name === "stock" ? Number(value) : value,
    }));
  };

  const abrirCreacion = () => {
    dispatch(limpiarLibroSeleccionado());
    dispatch(desactivarEdicion());
    setFormulario(formularioInicial);
    setCoverFile(null);
    setCoverPreview("");
    setError("");
    setMostrarFormulario(true);
  };

  const handleSeleccionar = (libro: Libro) => {
    dispatch(seleccionarLibro(libro));
    dispatch(activarEdicion());
    setFormulario({
      nombre: libro.nombre,
      sinopsis: libro.sinopsis ?? "",
      autor: libro.autor,
      fecha_publicacion: libro.fecha_publicacion?.slice(0, 10) ?? "",
      edicion: libro.edicion ?? "",
      portada: libro.portada ?? "",
      activo: libro.activo,
      stock: availableStock(libro),
    });
    setCoverFile(null);
    setCoverPreview(libro.portada?.startsWith("/")
      ? `http://localhost:5000${libro.portada}`
      : libro.portada ?? "");
    setError("");
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    setMostrarFormulario(false);
    dispatch(limpiarLibroSeleccionado());
    dispatch(desactivarEdicion());
    setFormulario(formularioInicial);
    setCoverFile(null);
    setCoverPreview("");
    setError("");
  };

  const handleGuardar = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    try {
      const portada = coverFile
        ? (await uploadPortada(coverFile).unwrap()).portada
        : formulario.portada;
      if (modoEdicion && libroSeleccionado) {
        await updateLibro({
          id: libroSeleccionado.id,
          libroNow: { ...formulario, portada },
        }).unwrap();
      } else {
        await createLibro({ ...formulario, portada }).unwrap();
      }
      cerrarFormulario();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "No se pudo guardar el libro."));
    }
  };

  const handleCambiarEstado = async (libro: Libro) => {
    setError("");
    try {
      const resultado = await patchLibro({
        id: libro.id,
        activo: !libro.activo,
      }).unwrap();
      dispatch(libroApi.util.updateQueryData("getLibros", undefined, (cache) => {
        const libroActualizado = cache.find((item) => item.id === libro.id);
        if (libroActualizado) libroActualizado.activo = resultado.libro.activo;
      }));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "No se pudo cambiar el estado del libro."));
    }
  };

  const toggleSelectedBook = (book: Libro) => {
    setSelectedBooks((current) => current.some((item) => item.id === book.id)
      ? current.filter((item) => item.id !== book.id)
      : [...current, book]);
  };

  const startRental = (books: Libro[]) => {
    onOpenRental?.(books.map((book) => ({
      ...book,
      stock: availableStock(book),
      cantidad: 1,
    })));
  };

  return (
    <main className="inventory-shell">
      <section className="hero">
        <div>
          <span className="section-kicker">Colección · Inventario</span>
          <h1>Libros,<br /><em>en orden.</em></h1>
          <p>Administra cada título, sus ejemplares y su disponibilidad.</p>
        </div>
        <div className="hero-actions">
          {canManageBooks && (
            <StatisticsExportButton
              loadStatistics={() => loadStatistics().unwrap()}
              loadRecords={() => loadRecords(undefined).unwrap()}
              title="Estadísticas de libros"
            />
          )}
          {canManageBooks && (
            <button className="pill-button primary add-book" onClick={abrirCreacion}>
              + Nuevo libro
            </button>
          )}
          {selectedBooks.length > 0 && (
            <button className="pill-button secondary" onClick={() => startRental(selectedBooks)}>
              Alquilar seleccionados
              <span className="counter-highlight counter-highlight--gold">{selectedBooks.length}</span>
            </button>
          )}
        </div>
      </section>

      <section className="stats-row">
        <div className="stat-pill">
          <span>Libros registrados</span>
          <strong>{libros.length}</strong>
        </div>
        <div className="stat-pill">
          <span>Libros activos</span>
          <strong>{activos}</strong>
        </div>
        <div className="stat-pill">
          <span>Ejemplares</span>
          <strong>{totalEjemplares}</strong>
        </div>
      </section>

      {error && <div className="notice error">{error}</div>}
      {isError && (
        <div className="notice error">No se pudieron cargar los libros.</div>
      )}

      <section className="catalog-panel">
        <div className="catalog-toolbar">
          <div>
            <span className="section-kicker">El catálogo</span>
            <h2>Todos los libros</h2>
          </div>
          <div className="toolbar-controls">
            <input
              className="search-pill"
              type="search"
              placeholder="Buscar título o autor..."
              value={filtro}
              onChange={(event) => dispatch(cambiarFiltro(event.target.value))}
            />
            <div className="filter-pills">
              {["todos", "activos", "inactivos"].map((estado) => (
                <button
                  key={estado}
                  className={filtroEstado === estado ? "selected" : ""}
                  onClick={() => setFiltroEstado(estado)}
                >
                  {estado}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="empty-state">Abriendo el catálogo...</div>
        ) : (
          <div className="book-grid">
            {librosFiltrados.map((libro: Libro) => {
              const stock = availableStock(libro);
              return (
                <article
                  className={`book-card ${libro.activo ? "" : "inactive"}`}
                  key={libro.id}
                >
                  <div className="book-cover">
                    {libro.portada ? (
                      <img
                        src={libro.portada.startsWith("/")
                          ? `http://localhost:5000${libro.portada}`
                          : libro.portada}
                        alt={`Portada de ${libro.nombre}`}
                      />
                    ) : (
                      <span>✦</span>
                    )}
                    <b>{libro.activo ? "ACTIVO" : "INACTIVO"}</b>
                  </div>
                  <div className="book-card-content">
                    <span className="book-number">
                      #{String(libro.id).padStart(3, "0")}
                    </span>
                    <h3>{libro.nombre}</h3>
                    <p>{libro.autor}</p>
                    <div className="book-meta">
                      <span className={`counter-highlight ${stockCounterClass(stock)}`}>
                        {stock} ejemplares
                      </span>
                      <span>{libro.edicion || "Edición única"}</span>
                    </div>
                  </div>
                  {onOpenRental && (
                    <label className="book-select">
                      <input
                        checked={selectedBooks.some((item) => item.id === libro.id)}
                        disabled={!libro.activo || stock < 1}
                        onChange={() => toggleSelectedBook(libro)}
                        type="checkbox"
                      />
                      Seleccionar
                    </label>
                  )}
                  <div className="book-actions">
                    {onOpenRental && (
                      <button disabled={!libro.activo || stock < 1} onClick={() => startRental([libro])}>
                        Alquilar
                      </button>
                    )}
                    {canManageBooks && (
                      <>
                        <button onClick={() => handleSeleccionar(libro)}>Editar</button>
                        <button
                          disabled={cambiandoEstado}
                          onClick={() => handleCambiarEstado(libro)}
                        >
                          {cambiandoEstado
                            ? "Actualizando…"
                            : libro.activo ? "Desactivar" : "Activar"}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
            {!librosFiltrados.length && !isLoading && (
              <div className="empty-state">
                No encontramos libros con esos criterios.
              </div>
            )}
          </div>
        )}
      </section>

      {mostrarFormulario && (
        <div className="modal-backdrop">
          <section
            aria-labelledby="book-form-title"
            aria-modal="true"
            className="modal-card"
            role="dialog"
          >
            <div className="modal-heading">
              <div>
                <span className="section-kicker">
                  {modoEdicion ? "Actualizar registro" : "Nuevo registro"}
                </span>
                <h2 id="book-form-title">
                  {modoEdicion ? "Editar libro" : "Crear libro"}
                </h2>
              </div>
              <button
                aria-label="Cerrar formulario"
                className="pill-button muted"
                onClick={cerrarFormulario}
                type="button"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleGuardar}>
              <div className="form-grid">
                <label>
                  Nombre
                  <input
                    maxLength={150}
                    name="nombre"
                    onChange={handleChange}
                    required
                    value={formulario.nombre}
                  />
                </label>
                <label>
                  Autor
                  <input
                    maxLength={100}
                    name="autor"
                    onChange={handleChange}
                    required
                    value={formulario.autor}
                  />
                </label>
                <label className="wide">
                  Sinopsis
                  <textarea
                    maxLength={500}
                    name="sinopsis"
                    onChange={handleChange}
                    value={formulario.sinopsis}
                  />
                </label>
                <label>
                  Fecha de publicación
                  <input
                    name="fecha_publicacion"
                    onChange={handleChange}
                    required
                    type="date"
                    value={formulario.fecha_publicacion}
                  />
                </label>
                <label>
                  Ejemplares
                  <input
                    max="255"
                    min="0"
                    name="stock"
                    onChange={handleChange}
                    required
                    type="number"
                    value={formulario.stock}
                  />
                </label>
                <label>
                  Edición
                  <input
                    maxLength={50}
                    name="edicion"
                    onChange={handleChange}
                    value={formulario.edicion}
                  />
                </label>
                <label className="wide">
                  Portada
                  <input
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0] || null;
                      setCoverFile(file);
                      setCoverPreview(file ? URL.createObjectURL(file) : "");
                    }}
                    type="file"
                  />
                  <small>JPG, PNG, GIF o WebP</small>
                  {coverPreview && (
                    <img className="form-cover-preview" src={coverPreview} alt="Vista previa de portada" />
                  )}
                </label>
              </div>
              <div className="request-modal-actions">
                <button
                  className="pill-button primary"
                  disabled={creando || actualizando}
                  type="submit"
                >
                  {creando || actualizando
                    ? "Guardando..."
                    : modoEdicion
                      ? "Actualizar libro"
                      : "Crear libro"}
                </button>
                <button
                  className="pill-button muted"
                  onClick={cerrarFormulario}
                  type="button"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default Libros;
