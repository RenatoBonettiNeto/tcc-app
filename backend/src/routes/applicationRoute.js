const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const applicationController = require('../controllers/applicationController');

router.post('/', authMiddleware, applicationController.aplicar);
router.get('/me', authMiddleware, applicationController.listarMinhas);
router.delete('/:id', authMiddleware, applicationController.cancelar);

module.exports = router;
