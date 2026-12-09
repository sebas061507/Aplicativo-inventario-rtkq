/**
 * controlador de alquiler
 */

const Alquiler = require('../models/alquiler');
const { Libro } = require('../models/libros');
const Usuario = require('../models/usuario');
const DetalleAlquiler = require('../models/detalleAlquiler');
const { sequelize } = require('../config/database');
const { getPagination, setPaginationHeaders } = require('../utils/pagination');

function fechaColombia(value) {
    if (!value) return null;
    const fecha = new Date(value);
    if (Number.isNaN(fecha.getTime())) return value;
    return new Date(fecha.getTime() - (5 * 60 * 60 * 1000))
        .toISOString()
        .replace('Z', '-05:00');
}

function serializarAlquiler(alquiler) {
    const data = alquiler.toJSON ? alquiler.toJSON() : alquiler;
    const detalles = Array.isArray(data.detalles) ? data.detalles : [];
    const {
        fechaDevolucion,
        fechaEsperadaDevolucion,
        ...alquilerData
    } = data;

    return {
        ...alquilerData,
        fechaAlquiler: fechaColombia(data.fechaAlquiler),
        fechaDevolución: fechaColombia(fechaDevolucion),
        fechaEsperadaDevolución: fechaColombia(fechaEsperadaDevolucion),
        detalles: {
            libros: detalles
        }
    };
}

const crearAlquiler = async (req, res) => {
    const body = req.body || {};
    const { libroId, cantidad, libros } = body;
    const clienteId = req.usuario.rol === 'cliente' ? req.usuario.id : body.clienteId;
    const fechaAlquiler = body.fechaAlquiler ? new Date(body.fechaAlquiler) : new Date();
    const fechaEsperadaDevolucion = new Date(fechaAlquiler);
    fechaEsperadaDevolucion.setDate(fechaEsperadaDevolucion.getDate() + 15);
    const items = Array.isArray(libros) && libros.length
        ? libros
        : [{ libroId, cantidad }];
    let transaction;

    try {
        if (!clienteId || !items.length || items.some((item) => !item?.libroId || !item?.cantidad)) {
            return res.status(400).json({ error: 'Cliente y libros son obligatorios' });
        }

        const ids = items.map((item) => Number(item.libroId));
        if (new Set(ids).size !== ids.length) {
            return res.status(400).json({ error: 'No se puede repetir un libro en el alquiler' });
        }

        transaction = await sequelize.transaction();
        const librosEncontrados = await Libro.findAll({
            where: { id: ids, activo: true },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (librosEncontrados.length !== items.length) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Uno o más libros no existen o están inactivos' });
        }
        for (const item of items) {
            const libro = librosEncontrados.find((candidate) => candidate.id === Number(item.libroId));
            if (!libro) {
                await transaction.rollback();
                return res.status(404).json({ error: `El libro ${item.libroId} no existe o está inactivo` });
            }
            if (!Number.isInteger(Number(item.cantidad)) || Number(item.cantidad) < 1 || Number(item.cantidad) > Number(libro.stock)) {
                await transaction.rollback();
                return res.status(400).json({ error: `Cantidad inválida o stock insuficiente para el libro ${libro.nombre}` });
            }
        }

        const nuevoAlquiler = await Alquiler.create({
            fechaAlquiler,
            fechaEsperadaDevolucion,
            clienteId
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

        const alquilerCreado = await Alquiler.findByPk(nuevoAlquiler.id, {
            transaction,
            include: [{ model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] }]
        });
        await transaction.commit();
        res.status(201).json(serializarAlquiler(alquilerCreado));
    } catch (error) {
        if (transaction && !transaction.finished) await transaction.rollback();
        console.error('Error al crear el alquiler:', error.message);
        res.status(500).json({
            success: false,
            message: 'Error al crear el alquiler',
            error: error.message
        });
    }
}

const obtenerAlquileres = async (req, res) => {
    try {
        const pagination = getPagination(req.query);
        if (pagination.error) {
            return res.status(400).json({ error: pagination.error });
        }
        const where = req.usuario.rol === 'cliente'
            ? { clienteId: req.usuario.id }
            : {};
        const options = {
            where,
            include: [
                { model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] },
                { model: Usuario, attributes: { exclude: ['password'] } }
            ],
            order: [['id', 'DESC']]
        };
        if (pagination.requested) {
            options.limit = pagination.limit;
            options.offset = pagination.offset;
        }
        const [alquileres, total] = await Promise.all([
            Alquiler.unscoped().findAll(options),
            pagination.requested ? Alquiler.unscoped().count({ where }) : Promise.resolve(null)
        ]);
        if (pagination.requested) {
            setPaginationHeaders(res, pagination, total);
        }
        res.status(200).json(alquileres.map(serializarAlquiler));
    } catch (error) {
        console.error('Error al obtener los alquileres:', error.message);
        res.status(500).json({
            success: false,
            message: 'Error al obtener los alquileres',
            error: error.message
        });
    }

}

const actualizarDevolucion = async (req, res) => {
    const { id } = req.params;
    const { cantidadDevuelta, estado, devoluciones } = req.body || {};
    let transaction;

    try {
        transaction = await sequelize.transaction();
        const alquiler = await Alquiler.findByPk(id, {
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!alquiler) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Alquiler no encontrado' });
        }
        if (req.usuario.rol === 'cliente' && alquiler.clienteId !== req.usuario.id) {
            await transaction.rollback();
            return res.status(403).json({ error: 'No puedes modificar este alquiler' });
        }

        const detalles = await DetalleAlquiler.findAll({
            where: { alquilerId: alquiler.id },
            transaction,
            lock: transaction.LOCK.UPDATE
        });
        if (!detalles.length) {
            await transaction.rollback();
            return res.status(400).json({ error: 'El alquiler no tiene detalles de libros para devolver' });
        }

        let devolucionesPorLibro = Array.isArray(devoluciones) ? devoluciones : null;
        if (!devolucionesPorLibro && cantidadDevuelta !== undefined) {
            if (detalles.length !== 1) {
                await transaction.rollback();
                return res.status(400).json({ error: 'Envía devoluciones por libro para un alquiler con varios títulos' });
            }
            devolucionesPorLibro = [{
                libroId: detalles[0].libroId,
                cantidadDevuelta
            }];
        }
        if (!devolucionesPorLibro || !devolucionesPorLibro.length) {
            await transaction.rollback();
            return res.status(400).json({ error: 'Debes especificar la cantidad devuelta para cada libro' });
        }

        const idsRecibidos = devolucionesPorLibro.map((item) => Number(item.libroId));
        const idsDetalles = new Set(detalles.map((detalle) => detalle.libroId));
        if (idsRecibidos.some((libroId) => !idsDetalles.has(libroId))
            || new Set(idsRecibidos).size !== idsRecibidos.length) {
            await transaction.rollback();
            return res.status(400).json({ error: 'La devolución contiene libros inválidos o repetidos' });
        }

        const totalAlquilado = detalles.reduce((total, detalle) => total + Number(detalle.cantidad), 0);
        for (const detalle of detalles) {
            const recibido = devolucionesPorLibro.find((item) => Number(item.libroId) === detalle.libroId);
            const anterior = Number(detalle.cantidadDevuelta || 0);
            const nuevo = Number(recibido?.cantidadDevuelta ?? anterior);
            if (!Number.isInteger(nuevo) || nuevo < anterior || nuevo > Number(detalle.cantidad)) {
                await transaction.rollback();
                return res.status(400).json({ error: 'Cada devolución debe estar entre la cantidad registrada y la alquilada' });
            }
            const diferencia = nuevo - anterior;
            if (diferencia > 0) {
                await Libro.increment('stock', {
                    by: diferencia,
                    where: { id: detalle.libroId },
                    transaction
                });
                const libro = await Libro.findByPk(detalle.libroId, { transaction });
                if (libro && Number(libro.stock) > 0 && !libro.activo) {
                    await libro.update({ activo: true }, { transaction });
                }
            }
            await detalle.update({ cantidadDevuelta: nuevo }, { transaction });
        }

        const totalDevuelto = detalles.reduce(
            (total, detalle) => total + Number(detalle.cantidadDevuelta || 0),
            0
        );
        const alquilerCompleto = totalDevuelto === totalAlquilado;
        const nuevoEstado = alquilerCompleto
            ? 'devuelto'
            : totalDevuelto > 0
                ? 'devuelto parcialmente'
                : estado || alquiler.estado;
        if (estado === 'devuelto' && !alquilerCompleto) {
            await transaction.rollback();
            return res.status(400).json({ error: 'El alquiler solo puede terminar al devolver todos los libros' });
        }

        await alquiler.update({
            estado: nuevoEstado,
            fechaDevolucion: alquilerCompleto ? new Date() : alquiler.fechaDevolucion,
            activo: alquilerCompleto ? false : alquiler.activo
        }, { transaction });

        await transaction.commit();
        const alquilerActualizado = await Alquiler.findByPk(alquiler.id, {
            include: [{ model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] }]
        });
        res.json(serializarAlquiler(alquilerActualizado));
    } catch (error) {
        if (transaction && !transaction.finished) await transaction.rollback();
        console.error('Error al actualizar la devolución:', error);
        res.status(500).json({
            error: process.env.NODE_ENV === 'development'
                ? error.message
                : 'No se pudo actualizar la devolución'
        });
    }
};

const terminarAlquiler = async (req, res) => {
    const alquiler = await Alquiler.findByPk(req.params.id);
    if (!alquiler) return res.status(404).json({ error: 'Alquiler no encontrado' });
    const detalles = await DetalleAlquiler.findAll({ where: { alquilerId: alquiler.id } });
    const totalAlquilado = detalles.reduce((total, detalle) => total + Number(detalle.cantidad), 0);
    const totalDevuelto = detalles.reduce(
        (total, detalle) => total + Number(detalle.cantidadDevuelta || 0),
        0
    );
    if (!detalles.length || totalDevuelto !== totalAlquilado) {
        return res.status(400).json({ error: 'No se puede terminar: aún faltan libros por devolver' });
    }
    await alquiler.update({ estado: 'devuelto', fechaDevolucion: new Date(), activo: false });
    const alquilerActualizado = await Alquiler.findByPk(alquiler.id, {
        include: [{ model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] }]
    });
    res.json(serializarAlquiler(alquilerActualizado));
};

const obtenerAlquilerPorId = async (req, res) => {
    const { id } = req.params;
    try {
        const alquiler = await Alquiler.findByPk(id, {
            include: [{ model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] }]
        });
        if(!alquiler) {
            return res.status(404).json({
                success: false,
                message: 'Alquiler no encontrado'
            });
        }
        res.status(200).json(serializarAlquiler(alquiler));
    } catch (error) {
        console.error('Error al obtener el alquiler:', error.message);
        res.status(500).json({
            success: false,
            message: 'Error al obtener el alquiler',
            error: error.message
        });
    }
}

const obtenerEstadisticasAlquileres = async (req, res) => {

    try {
    const alquileres = await Alquiler.unscoped().findAll({
        include: [
            { model: DetalleAlquiler, as: 'detalles', include: [{ model: Libro, as: 'libro' }] },
            { model: Usuario, attributes: { exclude: ['password'] } }
        ],
        order: [['id', 'DESC']]
    });
    const registros = alquileres.map(serializarAlquiler);
    res.json({
        success: true,
        data: {
            resumen: {
                Total: registros.length,
                Alquilados: registros.filter((alquiler) => alquiler.estado === 'alquilado').length,
                DevueltosParcialmente: registros.filter((alquiler) => alquiler.estado === 'devuelto parcialmente').length,
                Devueltos: registros.filter((alquiler) => alquiler.estado === 'devuelto').length,
                Atrasados: registros.filter((alquiler) => alquiler.estado === 'atrasado').length,
                Activos: registros.filter((alquiler) => alquiler.activo).length,
                Inactivos: registros.filter((alquiler) => !alquiler.activo).length
            },
            registros
        }
    });
    }catch (error) {
        console.error('Error al obtener estadísticas de alquileres:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener estadisticas de alquileres',
            error: error.message
        });
    }
};


module.exports = {
    crearAlquiler,
    obtenerAlquileres,
    obtenerAlquilerPorId,
    actualizarDevolucion,
    terminarAlquiler,
    obtenerEstadisticasAlquileres
};