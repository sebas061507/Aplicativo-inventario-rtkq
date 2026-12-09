const Usuario = require('../models/usuario');
const Roles = require('../models/roles');
const { generateAccessToken } = require('../config/jwt');
const { Op } = require('sequelize');

const registrarCliente = async (req, res) => {
    const nombre = typeof req.body?.nombre === 'string' ? req.body.nombre.trim() : '';
    const documentoIdentidad = typeof req.body?.documentoIdentidad === 'string'
        ? req.body.documentoIdentidad.trim()
        : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    const telefono = typeof req.body?.telefono === 'string' ? req.body.telefono.trim() : '';

    if (!nombre || !documentoIdentidad || !email || !password) {
        return res.status(400).json({ error: 'Nombre, documento, correo y contraseña son obligatorios' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'El correo electrónico no es válido' });
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 100) {
        return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 100 caracteres' });
    }

    if (!/^[0-9+\-() ]*$/.test(telefono)) {
        return res.status(400).json({ error: 'El teléfono contiene caracteres no válidos' });
    }

    try {
        const existingUser = await Usuario.findOne({
            where: {
                [Op.or]: [{ email }, { documentoIdentidad }]
            }
        });
        if (existingUser) {
            const field = existingUser.email === email ? 'correo electrónico' : 'documento de identidad';
            return res.status(409).json({ error: `El ${field} ya está registrado` });
        }

        const role = await Roles.findOne({ where: { rol: 'cliente', activo: true } });
        if (!role) {
            throw new Error('No se encontró el rol de cliente');
        }

        const usuario = await Usuario.create({
            nombre,
            documentoIdentidad,
            email,
            password,
            telefono,
            rolId: role.id
        });
        const datosUsuario = usuario.toJSON();
        datosUsuario.rol = role.rol;
        delete datosUsuario.password;
        const token = generateAccessToken({
            id: usuario.id,
            email: usuario.email,
            rol: role.rol
        });

        return res.status(201).json({ token, usuario: datosUsuario });
    } catch (error) {
        console.error('Error al registrar cliente:', error.message);
        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({ error: 'El correo o documento de identidad ya está registrado' });
        }
        return res.status(400).json({
            error: error.errors?.map((detalle) => detalle.message).join(', ') || 'No se pudo completar el registro'
        });
    }
};

const iniciarSesion = async (req, res) => {
    const email = req.body?.email?.trim();
    const password = req.body?.password;

    if (!email || !password) {
        return res.status(400).json({
            error: 'El correo y la contraseña son obligatorios',
        });
    }

    try {
        const usuario = await Usuario.findOne({
            where: { email, activo: true },
            attributes: ['id', 'nombre', 'documentoIdentidad', 'email', 'rolId', 'telefono', 'password'],
            include: [{ model: Roles, as: 'rolUsuario', attributes: ['rol'] }]
        });

        if (!usuario || usuario.password !== password || !usuario.rolUsuario) {
            return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
        }

        const datosUsuario = usuario.toJSON();
        const roleName = usuario.rolUsuario.rol;
        datosUsuario.rol = roleName;
        delete datosUsuario.rolUsuario;
        delete datosUsuario.password;
        const token = generateAccessToken({
            id: usuario.id,
            email: usuario.email,
            rol: roleName
        });

        return res.status(200).json({
            token,
            usuario: datosUsuario
        });
    } catch (error) {
        console.error('Error al iniciar sesión:', error.message);
        return res.status(500).json({ error: 'No se pudo iniciar sesión' });
    }
};

module.exports = { iniciarSesion, registrarCliente };
