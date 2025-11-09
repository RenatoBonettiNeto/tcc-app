const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const fileController = require('../controllers/fileController');

router.post('/upload', authMiddleware, upload.single('arquivo'), fileController.uploadCurriculo);
router.get('/me', authMiddleware, fileController.listMine);
router.get('/:id/download', authMiddleware, fileController.download);
router.patch('/:id/principal', authMiddleware, fileController.definirPrincipal);
router.patch('/:id/metadata', authMiddleware, fileController.updateMetadata);
router.patch('/:id', authMiddleware, fileController.renomear);
router.delete('/:id', authMiddleware, fileController.remover);

module.exports = router;
