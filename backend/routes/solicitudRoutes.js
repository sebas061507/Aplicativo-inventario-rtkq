const express = require('express');
const solicitudController = require('../controllers/solicitudController');
const { authMiddleware, optionalAuthMiddleware, requireBibliotecario } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/', optionalAuthMiddleware, solicitudController.crearSolicitudALquiler);
router.get('/', authMiddleware, solicitudController.obtenerSolicitudes);
router.get('/:id', authMiddleware, solicitudController.obtenerSolicitudPorId);
router.patch('/:id/aceptar', authMiddleware, requireBibliotecario, solicitudController.aceptarSolicitud);
router.patch('/:id/rechazar', authMiddleware, requireBibliotecario, solicitudController.rechazarSolicitud);
router.post('/:id/alquiler', authMiddleware, requireBibliotecario, solicitudController.crearAlquilerDesdeSolicitud);

module.exports = router;
