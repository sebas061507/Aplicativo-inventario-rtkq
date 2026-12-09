const express = require('express');
const { iniciarSesion, registrarCliente } = require('../controllers/authController');

const router = express.Router();

router.post('/login', iniciarSesion);
router.post('/register', registrarCliente);

module.exports = router;
