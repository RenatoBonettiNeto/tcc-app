const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');
const fileController = require('../controllers/fileController');

const uploadSingle = upload.single('arquivo');

router.post('/upload', authMiddleware, (req, res, next) => {
  uploadSingle(req, res, (err) => {
    if (err) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ error: err.message || 'Erro no upload.' });
    }
    return fileController.uploadCurriculo(req, res, next);
  });
});
router.get('/me', authMiddleware, fileController.listMine);
router.get('/:id/download', authMiddleware, fileController.download);
router.patch('/:id/principal', authMiddleware, fileController.definirPrincipal);
router.patch('/:id/metadata', authMiddleware, fileController.updateMetadata);
router.patch('/:id', authMiddleware, fileController.renomear);
router.delete('/:id', authMiddleware, fileController.remover);

module.exports = router;
