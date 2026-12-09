/**
 * rutas de bibliotecario
 */
const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middlewares/authMiddleware');
const {esBibliotecario} = require('../middlewares/checkRole');
const {upload} = require('../config/multer');

const uploadIfMultipart = (req, res, next) => {
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    return upload.fields([
      { name: 'imagenes', maxCount: 6 },
      { name: 'imagen', maxCount: 1 }
    ])(req, res, next);
  }
  next();
};

const libroController = require('../controllers/libroController');
const usuarioController = require('../controllers/usuarioController');
const rolesController = require('../controllers/rolesController');
const alquilerController = require('../controllers/alquilerController');
const solicitudController = require('../controllers/solicitudController');


router.use(authMiddleware, esBibliotecario);


//libros
router.get('/libros/estadisticas', libroController.obtenerEstadisticasLibros);
router.get('/libros', libroController.getLibros);
router.get('/libros/:id', libroController.getLibroById);
router.post('/libros', uploadIfMultipart, libroController.createLibro);
router.put('/libros/:id', uploadIfMultipart, libroController.updateLibro);
router.patch('/libros/:id', libroController.activarDesactivarLibro); 

//usuarios
router.get('/usuarios/estadisticas', usuarioController.obtenerEstadisticasUsuarios);
router.get('/usuarios', usuarioController.obtenerUsuarios);
router.get('/usuarios/:id', usuarioController.obtenerUsuarioPorId);
router.post('/usuarios', usuarioController.crearUsuario);
router.put('/usuarios/:id', usuarioController.actualizarUsuario);
router.patch('/usuarios/:id', usuarioController.activarDesactivarUsuario);
router.put('/usuarios/:id/patch', usuarioController.activarDesactivarUsuario);

//roles
router.get('/roles', rolesController.obtenerRoles);
router.get('/roles/:id', rolesController.obtenerRolPorId);
router.post('/roles', rolesController.crearRol);
router.put('/roles/:id', rolesController.actualizarRol);
router.patch('/roles/:id', rolesController.activarDesactivarRol);

//alquileres
router.get('/alquileres/estadisticas', alquilerController.obtenerEstadisticasAlquileres);
router.get('/alquileres', alquilerController.obtenerAlquileres);
router.get('/alquileres/:id', alquilerController.obtenerAlquilerPorId);
router.post('/alquileres', alquilerController.crearAlquiler);
router.put('/alquileres/:id', alquilerController.actualizarDevolucion);
router.put('/alquileres/:id/terminar', alquilerController.terminarAlquiler);

//solicitudes
router.get('/solicitudes/estadisticas', solicitudController.obtenerEstadisticasSolicitudes);
router.get('/solicitudes', solicitudController.obtenerSolicitudes);
router.get('/solicitudes/:id', solicitudController.obtenerSolicitudPorId);
router.post('/solicitudes', solicitudController.crearSolicitudALquiler);
router.patch('/solicitudes/:id/aceptar', solicitudController.aceptarSolicitud);
router.patch('/solicitudes/:id/rechazar', solicitudController.rechazarSolicitud);
router.post('/solicitudes/:id/alquiler', solicitudController.crearAlquilerDesdeSolicitud);

module.exports = router;