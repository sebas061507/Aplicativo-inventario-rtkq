const { extractToken, verifyToken } = require('../config/jwt');

const authMiddleware = (req, res, next) => {
    const token = extractToken(req.headers.authorization);

    if (!token) {
        return res.status(401).json({ error: 'Token de autenticación requerido' });
    }

    try {
        req.usuario = verifyToken(token);
        next();
    } catch (error) {
        return res.status(401).json({ error: error.message });
    }
};

const optionalAuthMiddleware = (req, res, next) => {
    const token = extractToken(req.headers.authorization);
    if (!token) {
        return next();
    }

    try {
        req.usuario = verifyToken(token);
        next();
    } catch (error) {
        return res.status(401).json({ error: error.message });
    }
};

const requireBibliotecario = (req, res, next) => {
    if (req.usuario?.rol !== 'bibliotecario') {
        return res.status(403).json({ error: 'Se requieren permisos de bibliotecario' });
    }
    next();
};

const requireAuxiliar = (req, res, next) => {
    if (req.usuario?.rol !== 'auxiliar') {
        return res.status(403).json({ error: 'Se requieren permisos de auxiliar' });
    }
    next();
};

module.exports = { authMiddleware, optionalAuthMiddleware, requireBibliotecario, requireAuxiliar };
