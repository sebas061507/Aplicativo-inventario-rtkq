/**
 * controlador de solicitudes de alquiler
 */

const solicitudAlquiler = require('../models/solicitudAlquiler');
const { Libro } = require('../models/libros');
const Alquiler = require('../models/alquiler');
const DetalleAlquiler = require('../models/detalleAlquiler');
const Usuario = require('../models/usuario');
const DetalleSolicitudAlquiler = require('../models/detalleSolicitudAlquiler');
const { sequelize } = require('../config/database');

function serializarAlquiler(alquiler) {
    const data = alquiler.toJSON();
    const {
        fechaDevolucion,
        fechaEsperadaDevolucion,
        ...alquilerData
    } = data;
    const fechaColombia = (value) => value
        ? new Date(new Date(value).getTime() - (5 * 60 * 60 * 1000)).toISOString().replace('Z', '-05:00')
        : null;

    return {
        ...alquilerData,
        fechaAlquiler: fechaColombia(data.fechaAlquiler),
        fechaDevolución: fechaColombia(fechaDevolucion),
        fechaEsperadaDevolución: fechaColombia(fechaEsperadaDevolucion),
        detalles: {
            libros: Array.isArray(data.detalles) ? data.detalles : []
        }
    };
}

function serializarSolicitud(solicitud) {
    const data = solicitud.toJSON ? solicitud.toJSON() : solicitud;
    const libros = Array.isArray(data.detalles)
        ? data.detalles
            .filter((detalle) => detalle.libro)
            .map((detalle) => ({ ...detalle.libro, cantidad: detalle.cantidad }))
        : [];

    return {
        ...data,
        detalles: { libros }
    };
}


const crearSolicitudALquiler = async (req, res) => {
    const { libroId, cantidad, libros } = req.body || {};
    if (!req.usuario) {
        return res.status(401).json({ error: 'Debes iniciar sesion o registrarte para enviar un solicitud de alquiler, al iniciar sesion se guardará automaticamente tu solicitud' });
    }
    const clienteId = req.usuario.rol === 'cliente' ? req.usuario.id : req.body.clienteId;

    let transaction = null;
    try {
        const items = Array.isArray(libros) && libros.length
            ? libros
            : [{ libroId, cantidad }];
        if (!clienteId || !items.length || items.some((item) => !item?.libroId || !item?.cantidad)) {
            return res.status(400).json({ error: 'Cliente y libros son obligatorios' });
        }

        const ids = items.map((item) => Number(item.libroId));
        if (new Set(ids).size !== ids.length) {
            return res.status(400).json({ error: 'No se puede repetir un libro en la solicitud' });
        }

        const librosEncontrados = await Libro.findAll({ where: { id: ids, activo: true } });
        if (librosEncontrados.length !== items.length) {
            return res.status(404).json({ error: 'Uno o más libros no existen o están inactivos' });
        }

        for (const item of items) {
            const libro = librosEncontrados.find((candidate) => candidate.id === Number(item.libroId));
            const quantity = Number(item.cantidad);
            if (!Number.isInteger(quantity) || quantity < 1 || quantity > Number(libro.stock ?? libro.cantidad)) {
                return res.status(400).json({ error: `Cantidad inválida o stock insuficiente para el libro ${libro.nombre}` });
            }
        }

        transaction = await sequelize.transaction();
        const nuevaSolicitud = await solicitudAlquiler.create({
            clienteId
        }, { transaction });
        await DetalleSolicitudAlquiler.bulkCreate(items.map((item) => ({
            solicitudId: nuevaSolicitud.id,
            libroId: item.libroId,
            cantidad: item.cantidad
        })), { transaction });
        await transaction.commit();

        const solicitudCreada = await solicitudAlquiler.findByPk(nuevaSolicitud.id, {
            include: [{ model: DetalleSolicitudAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro', attributes: ['id', 'nombre', 'autor', 'portada', 'stock'] }] }]
        });

        res.status(201).json(serializarSolicitud(solicitudCreada));
    } catch (error) {
        if (transaction && !transaction.finished) await transaction.rollback();
        console.error('Error al crear la solicitud de alquiler:', error);
        res.status(500).json({
            error: process.env.NODE_ENV === 'development'
                ? error.message
                : 'Error al crear la solicitud de alquiler'
        });
    }
}

const obtenerSolicitudes = async (req, res) => {
    try {
        const where = req.usuario.rol === 'cliente' ? { clienteId: req.usuario.id } : undefined;
        const solicitudes = await solicitudAlquiler.findAll({
            where,
            include: [
                { model: DetalleSolicitudAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] },
                { model: Usuario, as: 'cliente', attributes: { exclude: ['password'] } }
            ],
            order: [['createdAt', 'DESC']]
        });
        res.status(200).json(solicitudes.map(serializarSolicitud));
    }catch (error) {
        console.error('Error al obtener las solicitudes de alquiler:', error);
        res.status(500).json({ error: 'Error al obtener las solicitudes de alquiler'});
    }
}

const obtenerSolicitudPorId = async (req, res) => {
    const { id } = req.params;

    try {
        const solicitud = await solicitudAlquiler.findByPk(id, {
            include: [
                { model: DetalleSolicitudAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] },
                { model: Usuario, as: 'cliente', attributes: { exclude: ['password'] } }
            ]
        });

        if(!solicitud) {
            return res.status(404).json({ error: 'Solicitud no encontrada'});
        }
        if (req.usuario.rol === 'cliente' && solicitud.clienteId !== req.usuario.id) {
            return res.status(404).json({ error: 'Solicitud no encontrada' });
        }

        res.status(200).json(serializarSolicitud(solicitud));
    }catch (error) {
        console.error('Error al obtener la solicitud por id:', error);
        res.status(500).json({ error: 'Error al obtener la solicitud por id'});
    }
}

const aceptarSolicitud = async (req, res) => {
    const { id } = req.params;

    try {
        const solicitud = await solicitudAlquiler.findByPk(id, {
            include: [
                { model: DetalleSolicitudAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro', attributes: ['id', 'nombre', 'autor', 'portada', 'stock'] }] },
                { model: Usuario, as: 'cliente', attributes: ['id', 'nombre', 'documentoIdentidad', 'email', 'telefono'] }
            ]
        });

        if(!solicitud) {
            return res.status(404).json({ error: 'Solicitud no encontrada'});
        }

        if(solicitud.estado !== 'pendiente') {
            return res.status(400).json({ error: 'La solcitud ya fue procesada y no puede ser aceptada'})
        }

        solicitud.estado = 'aceptada';
        await solicitud.save();
        res.status(200).json({
            ...serializarSolicitud(solicitud),
            message: 'Solicitud de alquiler aceptada, puedes dirigirte a la biblioteca para recoger tu(s) libro(s) y confirmar el alquiler.'
        });
    } catch (error) {
        console.error('Error al aceptar la solicitud:', error);
        res.status(500).json({
            error: process.env.NODE_ENV === 'development'
                ? error.message
                : 'Error al aceptar la solicitud'
        });
    }
}

const rechazarSolicitud = async (req, res) => {
    const { id } = req.params;

    try {
        const solicitud = await solicitudAlquiler.findByPk(id);
    
        if(!solicitud) {
            return res.status(404).json({ error: 'Solicitud no encontrada'});
        }

        if(solicitud.estado !== 'pendiente') {
            return res.status(400).json({error: 'La solicitud ya fue procesada y no puede ser rechazada'})
        }

        solicitud.estado = 'rechazada';
        await solicitud.save();
        res.status(200).json(solicitud);
    } catch (error) {
        console.error('Error al rechazar la solicitud:', error);
        res.status(500).json({
            error: process.env.NODE_ENV === 'development'
                ? error.message
                : 'Error al rechazar la solicitud'
        });
    }
}

const crearAlquilerDesdeSolicitud = async (req, res) => {
    const { id } = req.params;
    let transaction;

    try {
        const solicitud = await solicitudAlquiler.findByPk(id, {
            include: [{
                model: DetalleSolicitudAlquiler,
                as: 'detalles',
                include: [{ model: Libro, as: 'libro' }]
            }]
        });

        if (!solicitud) {
            return res.status(404).json({ error: 'Solicitud no encontrada' });
        }
        if (solicitud.estado !== 'aceptada') {
            return res.status(400).json({ error: 'La solicitud debe estar aceptada para crear el alquiler' });
        }

        const items = solicitud.detalles?.length
            ? solicitud.detalles.map((detalle) => ({
                libroId: detalle.libroId,
                cantidad: detalle.cantidad
            }))
            : [];
        if (!items.length) {
            return res.status(400).json({ error: 'La solicitud no tiene libros asociados' });
        }
        const ids = items.map((item) => Number(item.libroId));
        const librosEncontrados = await Libro.findAll({ where: { id: ids, activo: true } });

        if (librosEncontrados.length !== items.length) {
            return res.status(400).json({ error: 'Uno o más libros de la solicitud no existen o están inactivos' });
        }
        for (const item of items) {
            const libro = librosEncontrados.find((candidate) => candidate.id === Number(item.libroId));
            if (Number(item.cantidad) > Number(libro.stock)) {
                return res.status(400).json({ error: `Stock insuficiente para el libro ${libro.nombre}` });
            }
        }

        const fechaAlquiler = new Date();
        const fechaEsperadaDevolucion = new Date(fechaAlquiler);
        fechaEsperadaDevolucion.setDate(fechaEsperadaDevolucion.getDate() + 15);

        transaction = await sequelize.transaction();
        const nuevoAlquiler = await Alquiler.create({
            fechaAlquiler,
            fechaEsperadaDevolucion,
            clienteId: solicitud.clienteId
        }, { transaction });

        await DetalleAlquiler.bulkCreate(items.map((item) => ({
            alquilerId: nuevoAlquiler.id,
            libroId: item.libroId,
            cantidad: item.cantidad
        })), { transaction });

        for (const item of items) {
            const libro = librosEncontrados.find((candidate) => candidate.id === Number(item.libroId));
            await libro.decrement('stock', { by: Number(item.cantidad), transaction });
            await libro.reload({ transaction });
            if (Number(libro.stock) === 0 && libro.activo) {
                await libro.update({ activo: false }, { transaction });
            }
        }

        solicitud.estado = 'terminada';
        solicitud.activo = false;
        await solicitud.save({ transaction });
        await transaction.commit();

        const alquilerCreado = await Alquiler.findByPk(nuevoAlquiler.id, {
            include: [{ model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] }]
        });
        res.status(201).json(serializarAlquiler(alquilerCreado));
    } catch (error) {
        if (transaction && !transaction.finished) await transaction.rollback();
        console.error('Error al crear el alquiler desde la solicitud:', error.message);
        res.status(500).json({
            success: false,
            message: 'Error al crear el alquiler desde la solicitud',
            error: error.message
        });
    }
};

const obtenerEstadisticasSolicitudes = async (req, res) => {
    try{
        const solicitudes = await solicitudAlquiler.findAll({
            include: [
                { model: DetalleSolicitudAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] },
                { model: Usuario, as: 'cliente', attributes: { exclude: ['password'] } }
            ],
            order: [['createdAt', 'DESC']]
        });
        const registros = solicitudes.map(serializarSolicitud);

        res.json({
            success: true,
            data: {
                resumen: {
                    Total: registros.length,
                    Pendientes: registros.filter((solicitud) => solicitud.estado === 'pendiente').length,
                    Aceptadas: registros.filter((solicitud) => solicitud.estado === 'aceptada').length,
                    Rechazadas: registros.filter((solicitud) => solicitud.estado === 'rechazada').length,
                    Terminadas: registros.filter((solicitud) => solicitud.estado === 'terminada').length,
                    Activas: registros.filter((solicitud) => solicitud.activo).length,
                    Inactivas: registros.filter((solicitud) => !solicitud.activo).length
                },
                registros
            }
        });
    } catch (error) {
        console.error('Error al obtener estadísticas de solicitudes:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener estadísticas de solicitudes',
            error: error.message
        });
    }
};

module.exports = {
    crearSolicitudALquiler,
    obtenerSolicitudes,
    obtenerSolicitudPorId,
    aceptarSolicitud,
    rechazarSolicitud,
    crearAlquilerDesdeSolicitud,
    obtenerEstadisticasSolicitudes
};