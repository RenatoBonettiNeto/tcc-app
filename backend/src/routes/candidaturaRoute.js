const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const candidaturaController = require('../controllers/candidaturaController');

router.post('/', authMiddleware, candidaturaController.aplicar);
router.get('/me', authMiddleware, candidaturaController.listarMinhas);
router.delete('/:id', authMiddleware, candidaturaController.cancelar);

module.exports = router;
