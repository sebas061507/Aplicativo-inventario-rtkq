/**
 * rutas del auxiliar
 */

const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middlewares/authMiddleware');
const {esAuxiliar} = require('../middlewares/checkRole');

router.use(authMiddleware, esAuxiliar);
//solo puede atender solicitudes y alquileres, no puede crear libros ni usuarios
const alquilerController = require('../controllers/alquilerController');
const solicitudController = require('../controllers/solicitudController');
const usuarioController = require('../controllers/usuarioController');

router.get('/clientes', usuarioController.obtenerClientesActivos);
//solicitudes
router.get('/solicitudes', solicitudController.obtenerSolicitudes);
router.get('/solicitudes/:id', solicitudController.obtenerSolicitudPorId);
router.post('/solicitudes', solicitudController.crearSolicitudALquiler);
router.patch('/solicitudes/:id/aceptar', solicitudController.aceptarSolicitud);
router.patch('/solicitudes/:id/rechazar', solicitudController.rechazarSolicitud);
router.post('/solicitudes/:id/alquiler', solicitudController.crearAlquilerDesdeSolicitud);

//alquileres
router.post('/alquileres', alquilerController.crearAlquiler);
router.get('/alquileres', alquilerController.obtenerAlquileres);
router.get('/alquileres/:id', alquilerController.obtenerAlquilerPorId);
router.patch('/alquileres/:id', alquilerController.actualizarDevolucion);
router.put('/alquileres/:id/terminar', alquilerController.terminarAlquiler);

module.exports = router;
