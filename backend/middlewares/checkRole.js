/**
 * validar rol
 */

const esBibliotecario = (req, res , next) => {
    try {
        if(!req.usuario) {
            return res.status(401).json({ error: 'Usuario no autenticado' });
        }
        if(req.usuario.rol !== 'bibliotecario') {
            return res.status(403).json({ error: 'Se requieren permisos de bibliotecario' });
        }
        next();
    } catch (error) {
        console.error('Error al validar el rol de bibliotecario:', error);
        res.status(500).json({ error: 'Error al validar el rol de bibliotecario' });
    }
}

const esAuxiliar = (req, res, next) => {
    try {
        if(!req.usuario) {
            return res.status(401).json({ error: 'Usuario no autenticado' });
        }
        if(req.usuario.rol !== 'auxiliar') {
            return res.status(403).json({ error: 'Se requieren permisos de auxiliar' });
        }
        next();
    } catch (error) {
        console.error('Error al validar el rol de auxiliar:', error);
        res.status(500).json({ error: 'Error al validar el rol de auxiliar' });
    }
}

const esCliente = (req, res , next) => {
    try {
        if(!req.usuario) {
            return res.status(401).json({ error: 'Usuario no autenticado' });
        }
        if(req.usuario.rol !== 'cliente') {
            return res.status(403).json({ error: 'Se requieren permisos de cliente' });
        }
        next();
    } catch (error) {
        console.error('Error al validar el rol de cliente:', error);
        res.status(500).json({ error: 'Error al validar el rol de cliente' });
    }
}

module.exports = {
    esBibliotecario,
    esAuxiliar,
    esCliente
};