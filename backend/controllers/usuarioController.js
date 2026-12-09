/**
 * controlador de usuarios
 */

const Usuario = require('../models/usuario');
const Roles = require('../models/roles');
const { getPagination, setPaginationHeaders } = require('../utils/pagination');

const serializarUsuario = (usuario, nombreRol) => {
    const data = usuario.toJSON();
    data.rol = nombreRol ?? data.rolUsuario?.rol ?? data.rol;
    delete data.rolUsuario;
    delete data.password;
    return data;
};

const buscarRol = (valor) => {
    if (typeof valor === 'number' || /^\d+$/.test(String(valor))) {
        return Roles.findOne({ where: { id: Number(valor), activo: true } });
    }
    return Roles.findOne({ where: { rol: valor, activo: true } });
};

//crear usuario
const crearUsuario = async (req, res) => {
    const {
        nombre: nombreRecibido,
        documentoIdentidad: documentoRecibido,
        documento,
        rol: rolRecibido,
        rolId: rolIdRecibido,
        email: emailRecibido,
        correo,
        password,
        contrasena,
        contraseña,
        telefono: telefonoRecibido
    } = req.body || {};
    const nombre = typeof nombreRecibido === 'string' ? nombreRecibido.trim() : nombreRecibido;
    const documentoIdentidadValor = documentoRecibido ?? documento;
    const documentoIdentidad = typeof documentoIdentidadValor === 'string'
        ? documentoIdentidadValor.trim()
        : documentoIdentidadValor;
    const rol = typeof rolRecibido === 'string' ? rolRecibido.trim().toLowerCase() : rolRecibido;
    const rolSolicitado = rolIdRecibido ?? rol;
    const emailValor = emailRecibido ?? correo;
    const email = typeof emailValor === 'string' ? emailValor.trim().toLowerCase() : emailValor;
    const passwordValor = password ?? contrasena ?? contraseña;
    const passwordNormalizada = typeof passwordValor === 'string' ? passwordValor : passwordValor;
    const telefono = typeof telefonoRecibido === 'string' ? telefonoRecibido.trim() : telefonoRecibido;

    try {
        if (!nombre || !documentoIdentidad || !rolSolicitado || !email || !passwordNormalizada) {
            return res.status(400).json({
                error: 'Nombre, documentoIdentidad, rol, email y password son obligatorios'
            });
        }

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        if (!emailValido) {
            return res.status(400).json({error: 'El correo electrónico no es válido'});
        }

        const telefonoValido = /^[0-9+\-() ]*$/.test(telefono || '');
        if (!telefonoValido) {
            return res.status(400).json({error: 'El teléfono solo puede contener números, espacios, paréntesis, guiones y signos de más'});
        }

        const documentoExistente = await Usuario.findOne({where: {documentoIdentidad}});
        if (documentoExistente) {
            return res.status(409).json({error: 'El documento de identidad ya está registrado'});
        }

        const usuarioExistente = await Usuario.findOne({ where: { email } });
        if (usuarioExistente) {
            return res.status(409).json({ error: 'El correo electrónico ya está registrado' });
        }

        const rolEncontrado = await buscarRol(rolSolicitado);
        if (!rolEncontrado) {
            return res.status(400).json({ error: 'El rol indicado no existe' });
        }

        const nuevoUsuario = await Usuario.create({
            nombre,
            documentoIdentidad,
            rolId: rolEncontrado.id,
            email,
            password: passwordNormalizada,
            telefono
        });

        const usuarioResponse = serializarUsuario(nuevoUsuario, rolEncontrado.rol);
        res.status(201).json(usuarioResponse);
    } catch (error) {
        console.error('Error al crear el usuario:', error);
        const duplicateField = error.name === 'SequelizeUniqueConstraintError'
            ? error.errors?.[0]?.path
            : null;
        res.status(400).json({
            error: duplicateField
                ? `El campo ${duplicateField} ya está registrado`
                : error.errors?.map((detalle) => detalle.message).join(', ') || 'Error al crear el usuario'
        });
    }
}

const obtenerUsuarios = async (req, res) => {
    try {
        const pagination = getPagination(req.query);
        if (pagination.error) {
            return res.status(400).json({ error: pagination.error });
        }

        const options = {
            attributes: { exclude: ['password'] },
            include: [{ model: Roles, as: 'rolUsuario', attributes: ['rol'] }]
        };
        if (pagination.requested) {
            options.limit = pagination.limit;
            options.offset = pagination.offset;
        }
        const [usuarios, total] = await Promise.all([
            Usuario.findAll(options),
            pagination.requested ? Usuario.count() : Promise.resolve(null)
        ]);
        if (pagination.requested) {
            setPaginationHeaders(res, pagination, total);
        }
        res.json(usuarios.map((usuario) => serializarUsuario(usuario)));
    }catch(error) {
        res.status(500).json({ error: 'Error al obtener los usuarios'})
    }
}

const obtenerClientesActivos = async (req, res) => {
    try {
        const usuariosActivos = await Usuario.findAll({
            where: { activo: true },
            attributes: ['id', 'nombre', 'documentoIdentidad', 'email', 'telefono', 'activo'],
            include: [{
                model: Roles,
                as: 'rolUsuario',
                attributes: ['rol'],
                required: true
            }],
            order: [['nombre', 'ASC']]
        });
        const clientes = usuariosActivos.filter((usuario) => (
            usuario.rolUsuario?.rol?.trim().toLowerCase() === 'cliente'
        ));
        res.json(clientes.map((cliente) => serializarUsuario(cliente, 'cliente')));
    } catch (error) {
        console.error('Error al obtener clientes activos:', error);
        res.status(500).json({ error: 'Error al obtener los clientes' });
    }
}

const obtenerUsuarioPorId = async (req, res) => {
    const { id } = req.params;
    try {
        const usuario = await Usuario.findByPk(id, {
            attributes: { exclude: ['password'] },
            include: [{ model: Roles, as: 'rolUsuario', attributes: ['rol'] }]
        });
        
        if(!usuario) {
            return res.status(404).json({ error: 'Usuario no encontrado'})
        }
        res.json(serializarUsuario(usuario));
    }catch(error) {
        res.status(500).json({ error: 'Error al obtener el usuario'})
    }
}

const actualizarUsuario = async (req, res) => {
    const { id } = req.params;
    const { nombre, documentoIdentidad, rol, email, password, telefono } = req.body;

    try {
        const usuario = await Usuario.findByPk(id, {
            include: [{ model: Roles, as: 'rolUsuario', attributes: ['rol'] }]
        });
        
        if(!usuario) {
            return res.status(404).json({error: 'Usuario no encontrado'})
        }

        const rolSolicitado = req.body.rolId ?? rol;
        const rolActual = usuario.rolUsuario?.rol;

        if (nombre !== undefined) usuario.nombre = nombre;
        if (documentoIdentidad !== undefined) usuario.documentoIdentidad = documentoIdentidad;
        if (rolSolicitado !== undefined) {
            const rolEncontrado = await buscarRol(
                typeof rolSolicitado === 'string' ? rolSolicitado.trim().toLowerCase() : rolSolicitado
            );
            if (!rolEncontrado) {
                return res.status(400).json({ error: 'El rol indicado no existe' });
            }
            if (Number(req.usuario.id) === Number(usuario.id)
                && Number(rolEncontrado.id) !== Number(usuario.rolId)) {
                return res.status(403).json({ error: 'No puedes modificar tu propio rol' });
            }
            usuario.rolId = rolEncontrado.id;
        }
        if (email !== undefined) usuario.email = email;
        if (password) usuario.password = password;
        if (telefono !== undefined) usuario.telefono = telefono;
        
        await usuario.save();
        await usuario.reload({
            include: [{ model: Roles, as: 'rolUsuario', attributes: ['rol'] }]
        });
        res.json(serializarUsuario(usuario));
    }catch(error) {
        res.status(400).json({ error: 'Error al actualizar el usuario' })
    }
}

const activarDesactivarUsuario = async (req, res) => {
    const { id } = req.params;
    try {
        const usuario = await Usuario.findByPk(id);
        if(!usuario) {
            return res.status(404).json({ error: 'Usuario no encontrado'})
        }
        await usuario.update({ activo: !usuario.activo });
        res.json({ message: 'Usuario actualizado correctamente' });
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar el usuario' });
    }
}

const obtenerEstadisticasUsuarios = async (req, res) => {

    try {
        const usuarios = await Usuario.findAll({
            attributes: { exclude: ['password'] },
            include: [{ model: Roles, as: 'rolUsuario', attributes: ['rol'] }],
            order: [['id', 'ASC']]
        });
        const registros = usuarios.map((usuario) => serializarUsuario(usuario));

        res.json({
            success: true,
            data: {
                resumen: {
                    Total: registros.length,
                    Bibliotecarios: registros.filter((usuario) => usuario.rol === 'bibliotecario').length,
                    Auxiliares: registros.filter((usuario) => usuario.rol === 'auxiliar').length,
                    Clientes: registros.filter((usuario) => usuario.rol === 'cliente').length,
                    Activos: registros.filter((usuario) => usuario.activo).length,
                    Inactivos: registros.filter((usuario) => !usuario.activo).length
                },
                registros
            }
        });
    }catch (error) {
        console.error('Error al obtener estadísticas de usuarios:', error);
        res.status(500).json({
            success: false,
            message: 'Error al obtener estadisticas de usuarios',
            error: error.message
        });
    }
};

module.exports = {
    crearUsuario,
    obtenerUsuarios,
    obtenerClientesActivos,
    obtenerUsuarioPorId,
    actualizarUsuario,
    activarDesactivarUsuario,
    obtenerEstadisticasUsuarios,
    exportarArchivoUsuarios: obtenerEstadisticasUsuarios
}