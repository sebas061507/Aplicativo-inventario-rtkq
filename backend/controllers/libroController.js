/**
 * Controlador de libros
 */

const { sincronizarInventarioJson } = require('../utils/inventarioJson');
const { getPagination, setPaginationHeaders } = require('../utils/pagination');
const { Libro } = require('../models/libros');

const subirPortada = (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'Debe adjuntar una imagen' });
    }

    res.status(201).json({
        portada: `/uploads/productos/${encodeURIComponent(req.file.filename)}`
    });
};

const createLibro = async (req, res) => {
    const {
        nombre,
        autor,
        sinopsis,
        fecha_publicacion,
        edicion,
        portada,
        stock
    } = req.body;

    try {
        const libro = await Libro.create({
            nombre,
            autor,
            sinopsis,
            fecha_publicacion,
            edicion,
            portada,
            stock
        });

        await sincronizarInventarioJson();
        res.status(201).json(libro);
    } catch (error) {
        console.error('Error al crear el libro:', error.message);
        res.status(500).json({ error: 'Error al crear el libro' });
    }
}

const getLibros = async (req, res) => {
    try {
        const pagination = getPagination(req.query);
        if (pagination.error) {
            return res.status(400).json({ error: pagination.error });
        }

        const options = { order: [['id', 'ASC']] };
        if (pagination.requested) {
            options.limit = pagination.limit;
            options.offset = pagination.offset;
        }
        const [libros, total] = await Promise.all([
            Libro.findAll(options),
            pagination.requested ? Libro.count() : Promise.resolve(null)
        ]);
        if (pagination.requested) {
            setPaginationHeaders(res, pagination, total);
        }
        res.status(200).json(libros);
    } catch (error) {
        console.error('Error al obtener los libros:', error.message);
        res.status(500).json({ error: 'Error al obtener los libros'});
    }
}

const getLibroById = async (req, res) => {
    const { id } = req.params;
    try {
        const libro = await Libro.findOne({ where: { id, activo: true } });
        if (!libro) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        res.status(200).json(libro);
    } catch (error) {
        console.error('Error al obtener el libro por ID:', error.message);
        res.status(500).json({ error: 'Error al obtener el libro por ID' });
    }
}

const updateLibro = async (req, res) => {
    const { id } = req.params;
    const {
        nombre,
        autor,
        sinopsis,
        fecha_publicacion,
        edicion,
        portada,
        stock
    } = req.body;
    try {
        const libro = await Libro.findByPk(id);
        if (!libro) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        await libro.update({
            nombre,
            autor,
            sinopsis,
            fecha_publicacion,
            edicion,
            portada,
            stock,
            activo: libro.activo && Number(stock) > 0
        }, { hooks: false });
        await sincronizarInventarioJson();
        res.status(200).json(libro);
    } catch (error) {
        console.error('Error al actualizar el libro:', error);
        if (error.name === 'SequelizeValidationError') {
            return res.status(400).json({
                error: error.errors.map((validationError) => validationError.message).join('. ')
            });
        }
        res.status(500).json({ error: 'Error al actualizar el libro' });
    }
    
}

const activarDesactivarLibro = async (req, res) => {
    const { id } = req.params;
    const { activo } = req.body;

    if (typeof activo !== 'boolean') {
        return res.status(400).json({ error: 'El estado activo debe ser booleano' });
    }

    try {
        const libro = await Libro.findOne({ where: { id } });

        if (!libro) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }

        await libro.update({ activo }, { hooks: false });
        await sincronizarInventarioJson();

        res.status(200).json({
            message: activo
                ? 'Libro activado correctamente'
                : 'Libro desactivado correctamente',
            libro
        });
    } catch (error) {
        console.error('Error al cambiar el estado del libro:', error.message);
        res.status(500).json({ error: 'Error al cambiar el estado del libro' });
    }
};

const obtenerEstadisticasLibros = async (req, res) => {

    try {
        const libros = await Libro.findAll({ order: [['id', 'ASC']] });
        const registros = libros.map((libro) => libro.toJSON());

        res.json({
            success: true,
            data: {
                resumen: {
                    Total: registros.length,
                    Activos: registros.filter((libro) => libro.activo).length,
                    Inactivos: registros.filter((libro) => !libro.activo).length
                },
                registros
            }
        });
        }catch (error) {
            console.error('Error al obtener estadísticas de libros:', error);
            res.status(500).json({
                success: false,
                message: 'Error al obtener estadisticas de libros',
                error: error.message
            });
    }
};

module.exports ={
    subirPortada,
    createLibro,
    getLibros,
    getLibroById,
    updateLibro,
    activarDesactivarLibro,
    obtenerEstadisticasLibros,
    obtenerEstadisticasAlquileres: obtenerEstadisticasLibros
}