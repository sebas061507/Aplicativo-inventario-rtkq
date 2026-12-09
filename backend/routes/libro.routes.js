
const express = require('express');
const libroController = require('../controllers/libroController');
const { upload } = require('../config/multer');
const { authMiddleware, requireBibliotecario } = require('../middlewares/authMiddleware');

const router = express.Router();
const procesarPortada = (req, res, next) => {
  upload.single('portada')(req, res, (error) => {
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    next();
  });
};

router.get('/', libroController.getLibros);
router.get('/:id', libroController.getLibroById);
router.post('/portada', authMiddleware, requireBibliotecario, procesarPortada, libroController.subirPortada);
router.post('/', authMiddleware, requireBibliotecario, libroController.createLibro);
router.put('/:id', authMiddleware, requireBibliotecario, libroController.updateLibro);
router.patch('/:id', authMiddleware, requireBibliotecario, libroController.activarDesactivarLibro);

module.exports = router;
