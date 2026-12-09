/**
 * pagina de catalogo de libros
 */

import React, { useEffect, useState } from 'react';
import { obtenerLibros } from '../services/libroService.js';

function stockCounterClass(stock) {
    if (stock < 5) return 'counter-highlight--stock-low';
    if (stock < 10) return 'counter-highlight--stock-medium';
    if (stock > 12) return 'counter-highlight--stock-high';
    return 'counter-highlight--stock-normal';
}

const LibrosPage = ({ onLogin, onRequestRental }) => {
    const [libros, setLibros] = useState([]);
    const [seleccionados, setSeleccionados] = useState([]);
    const [cantidades, setCantidades] = useState({});
    const [error, setError] = useState('');

    useEffect(() => {
        obtenerLibros().then(setLibros).catch((requestError) => setError(requestError.message));
    }, []);

    const toggleLibro = (libro) => {
        setSeleccionados((actuales) => actuales.some((item) => item.id === libro.id)
            ? actuales.filter((item) => item.id !== libro.id)
            : [...actuales, libro]);
        setCantidades((actuales) => ({ ...actuales, [libro.id]: actuales[libro.id] || 1 }));
    };

    const solicitarSeleccionados = () => {
        onRequestRental(seleccionados.map((libro) => ({ ...libro, stock: Number(libro.stock ?? libro.cantidad ?? 0), cantidad: Number(cantidades[libro.id] || 1) })));
    };

    return (
        <main className="catalog-home">
            <header className="catalog-home-header">
                <div className="brand-pill"><span className="brand-seal">B</span> Biblioteca</div>
                <button className="pill-button muted" onClick={onLogin}>Acceder</button>
            </header>
            <section className="catalog-home-hero">
                <span className="section-kicker">Colección abierta</span>
                <h1>Historias para<br /><em>quedarse.</em></h1>
                <p>Explora nuestro catálogo y encuentra tu próxima lectura.</p>
                {seleccionados.length > 0 && <button className="pill-button primary" onClick={solicitarSeleccionados}>Guardar en mis solicitudes <span className="counter-highlight counter-highlight--gold">{seleccionados.length}</span></button>}
            </section>
            {error && <div className="notice error">{error}</div>}
            <section className="public-book-grid">
                {libros.filter((libro) => libro.activo).map((libro) => {
                    const stock = Number(libro.stock ?? libro.cantidad ?? 0);
                    return (
                    <article className="book-card" key={libro.id}>
                        <div className="book-cover">{libro.portada ? <img src={libro.portada.startsWith('/') ? `http://localhost:5000${libro.portada}` : libro.portada} alt={`Portada de ${libro.nombre}`} /> : <span>✦</span>}</div>
                        <div className="book-card-content"><span className="book-number">#{String(libro.id).padStart(3, '0')}</span><h3>{libro.nombre}</h3><p>{libro.autor}</p><div className="book-meta"><span className={`counter-highlight ${stockCounterClass(stock)}`}>{stock} ejemplares</span><span>{libro.edicion || 'Edición única'}</span></div></div>
                        <label className="book-select"><input type="checkbox" checked={seleccionados.some((item) => item.id === libro.id)} onChange={() => toggleLibro(libro)} disabled={stock < 1} /> Asociar a solicitud</label>
                        {seleccionados.some((item) => item.id === libro.id) && <label className="book-quantity">Cantidad<input type="number" min="1" max={stock} value={cantidades[libro.id] || 1} onChange={(event) => setCantidades({ ...cantidades, [libro.id]: event.target.value })} /></label>}
                        <div className="book-actions"><button onClick={() => onRequestRental([{ ...libro, stock, cantidad: 1 }])} disabled={stock < 1}>Solicitar alquiler</button></div>
                    </article>
                    );
                })}
                {!libros.length && !error && <div className="empty-state">Cargando catálogo...</div>}
            </section>
        </main>
    );
}

export default LibrosPage;