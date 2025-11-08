const express = require('express');
const router = express.Router();

const funcionarioController = require('../controllers/funcionarioController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware, requireRecruiter);

router.post('/', funcionarioController.create);
router.get('/', funcionarioController.list);
router.get('/opcoes', funcionarioController.options);
router.get('/usuarios/disponiveis', funcionarioController.listAvailableUsers);
router.get('/usuarios/vinculados', funcionarioController.listLinkedUsers);
router.get('/:id/documentos', funcionarioController.listDocuments);
router.get('/:id/documentos/:documentoId/download', funcionarioController.downloadDocument);
router.patch('/:id/documentos/:documentoId', funcionarioController.updateDocument);
router.patch('/:id/documentos/:documentoId/revisao', funcionarioController.reviewDocument);
router.patch('/:id/restaurar', funcionarioController.restore);
router.get('/:id', funcionarioController.show);
router.put('/:id', funcionarioController.update);
router.delete('/:id', funcionarioController.remove);

module.exports = router;
