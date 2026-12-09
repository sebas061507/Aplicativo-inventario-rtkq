/**
 * rutas de alquiler
 */

const express = require('express');
const alquilerController = require('../controllers/alquilerController');
const { authMiddleware, requireBibliotecario } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authMiddleware);
router.post('/', alquilerController.crearAlquiler);
router.get('/', alquilerController.obtenerAlquileres);
router.get('/:id', alquilerController.obtenerAlquilerPorId);
router.patch('/:id', requireBibliotecario, alquilerController.actualizarDevolucion);
router.put('/:id/terminar', requireBibliotecario, alquilerController.terminarAlquiler);

module.exports = router;