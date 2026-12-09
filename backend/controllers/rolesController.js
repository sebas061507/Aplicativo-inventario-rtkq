/**
 * Controlador de roles
 */

const Roles = require('../models/roles');
const { getPagination, setPaginationHeaders } = require('../utils/pagination');

const validarRol = (valor) => {
    if (typeof valor !== 'string') {
        return { error: 'El rol es obligatorio y debe ser texto' };
    }

    const rol = valor.trim().toLowerCase();
    if (!rol) {
        return { error: 'El rol es obligatorio' };
    }
    if (rol.length > 30) {
        return { error: 'El rol no puede superar los 30 caracteres' };
    }

    return { rol };
};

const validarId = (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
        res.status(400).json({ error: 'El id del rol debe ser un entero positivo' });
        return null;
    }
    return id;
};

const obtenerRoles = async (req, res) => {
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
        const [roles, total] = await Promise.all([
            Roles.findAll(options),
            pagination.requested ? Roles.count() : Promise.resolve(null)
        ]);
        if (pagination.requested) {
            setPaginationHeaders(res, pagination, total);
        }
        res.json(roles);
    } catch (error) {
        console.error('Error al obtener los roles:', error);
        res.status(500).json({ error: 'Error al obtener los roles' });
    }
};

const obtenerRolPorId = async (req, res) => {
    const id = validarId(req, res);
    if (id === null) return;

    try {
        const rol = await Roles.findByPk(id);
        if (!rol) {
            return res.status(404).json({ error: 'Rol no encontrado' });
        }
        res.json(rol);
    } catch (error) {
        console.error('Error al obtener el rol:', error);
        res.status(500).json({ error: 'Error al obtener el rol' });
    }
};

const crearRol = async (req, res) => {
    const validacion = validarRol(req.body?.rol);
    if (validacion.error) {
        return res.status(400).json({ error: validacion.error });
    }

    try {
        const rolExistente = await Roles.findOne({ where: { rol: validacion.rol } });
        if (rolExistente) {
            return res.status(409).json({ error: 'El rol ya existe' });
        }

        const rol = await Roles.create({ rol: validacion.rol });
        res.status(201).json(rol);
    } catch (error) {
        console.error('Error al crear el rol:', error);
        const duplicate = error.name === 'SequelizeUniqueConstraintError';
        res.status(duplicate ? 409 : 500).json({
            error: duplicate ? 'El rol ya existe' : 'Error al crear el rol'
        });
    }
};

const actualizarRol = async (req, res) => {
    const id = validarId(req, res);
    if (id === null) return;

    const validacion = validarRol(req.body?.rol);
    if (validacion.error) {
        return res.status(400).json({ error: validacion.error });
    }

    try {
        const rol = await Roles.findByPk(id);
        if (!rol) {
            return res.status(404).json({ error: 'Rol no encontrado' });
        }

        await rol.update({ rol: validacion.rol });
        res.json(rol);
    } catch (error) {
        console.error('Error al actualizar el rol:', error);
        const duplicate = error.name === 'SequelizeUniqueConstraintError';
        res.status(duplicate ? 409 : 500).json({
            error: duplicate ? 'El rol ya existe' : 'Error al actualizar el rol'
        });
    }
};

const activarDesactivarRol = async (req, res) => {
    const id = validarId(req, res);
    if (id === null) return;

    try {
        const rol = await Roles.findByPk(id);
        if (!rol) {
            return res.status(404).json({ error: 'Rol no encontrado' });
        }

        const activo = !rol.activo;
        await rol.update({ activo });
        res.json({
            message: activo ? 'Rol activado correctamente' : 'Rol desactivado correctamente',
            rol
        });
    } catch (error) {
        console.error('Error al cambiar el estado del rol:', error);
        res.status(500).json({ error: 'Error al cambiar el estado del rol' });
    }
};

module.exports = {
    obtenerRoles,
    obtenerRolPorId,
    crearRol,
    actualizarRol,
    activarDesactivarRol
};
