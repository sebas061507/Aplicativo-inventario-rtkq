/**
 * formulario de libro
 */

const {useState, useEffect} = require("react");
const {crearLibro, actualizarLibro} = require("../services/librosService");

const FormularioLibro = ({ libroEditando, onLibroCreado, onLibroActualizado }) => {
    const [nombre, setNombre] = useState('');
    const [autor, setAutor] = useState('');
    const [sinopsis, setSinopsis] = useState('');
    const [fechaPublicacion, setFechaPublicacion] = useState('');
    const [edicion, setEdicion] = useState('');
    const [portada, setPortada] = useState('');
    const [stock, setStock] = useState(0);

    useEffect(() => {
        if (libroEditando) {
            setNombre(libroEditando.nombre);
            setAutor(libroEditando.autor);
            setFechaPublicacion(libroEditando.fecha_publicacion);
            setEdicion(libroEditando.edicion);
            setPortada(libroEditando.portada);
            setStock(libroEditando.stock);
        }
    }, [libroEditando]);

    return (
        <div>
            <h2>{libroEditando ? 'Editar Libro' : 'Crear Libro'}</h2>
            <form>
                <div>
                    <label>Nombre:</label>
                    <input
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                    />
                </div>
                <div>
                    <label>Autor:</label>
                    <input
                        type="text"
                        value={autor}
                        onChange={(e) => setAutor(e.target.value)}
                    />
                </div>
                <div>
                    <label>Fecha de Publicación:</label>
                    <input
                        type="date"
                        value={fechaPublicacion}
                        onChange={(e) => setFechaPublicacion(e.target.value)}
                    />
                </div>
                <div>
                    <label>Edición:</label>
                    <input
                        type="text"
                        value={edicion}
                        onChange={(e) => setEdicion(e.target.value)}
                    />
                </div>
                <div>
                    <label>Portada:</label>
                    <input
                        type="text"
                        value={portada}
                        onChange={(e) => setPortada(e.target.value)}
                    />
                </div>
                <div>
                    <label>Cantidad:</label>
                    <input
                        type="number"
                        value={stock}
                        onChange={(e) => setStock(Number(e.target.value))}
                    />
                </div>
            </form>
        </div>
    );
}