const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const arquivoController = require('../controllers/arquivoController');

router.post('/upload', authMiddleware, upload.single('arquivo'), arquivoController.uploadCurriculo);
router.get('/me', authMiddleware, arquivoController.listMine);
router.get('/:id/download', authMiddleware, arquivoController.download);
router.patch('/:id/principal', authMiddleware, arquivoController.definirPrincipal);
router.patch('/:id/metadata', authMiddleware, arquivoController.updateMetadata);
router.patch('/:id', authMiddleware, arquivoController.renomear);
router.delete('/:id', authMiddleware, arquivoController.remover);

module.exports = router;
