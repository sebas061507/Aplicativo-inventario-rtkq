const express = require('express');
const usuarioController = require('../controllers/usuarioController');
const { authMiddleware, requireBibliotecario } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authMiddleware, requireBibliotecario);
router.get('/', usuarioController.obtenerUsuarios);
router.get('/:id', usuarioController.obtenerUsuarioPorId);
router.post('/', usuarioController.crearUsuario);
router.put('/:id', usuarioController.actualizarUsuario);
router.put('/:id/activar-desactivar', usuarioController.activarDesactivarUsuario);
router.put('/:id/patch', usuarioController.activarDesactivarUsuario);

module.exports = router;
