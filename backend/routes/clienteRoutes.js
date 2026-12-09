const express = require('express');

const router = express.Router();

router.use('/libros', require('./libro.routes'));
router.use('/solicitudes', require('./solicitudRoutes'));
router.use('/alquileres', require('./alquilerRoutes'));

module.exports = router;
