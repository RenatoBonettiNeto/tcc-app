const express = require('express');
const router = express.Router();

const employeeController = require('../controllers/employeeController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware, requireRecruiter);

router.post('/', employeeController.create);
router.get('/', employeeController.list);
router.get('/opcoes', employeeController.options);
router.get('/usuarios/disponiveis', employeeController.listAvailableUsers);
router.get('/usuarios/vinculados', employeeController.listLinkedUsers);
router.get('/:id/documentos', employeeController.listDocuments);
router.get('/:id/documentos/:documentoId/download', employeeController.downloadDocument);
router.patch('/:id/documentos/:documentoId', employeeController.updateDocument);
router.patch('/:id/documentos/:documentoId/revisao', employeeController.reviewDocument);
router.patch('/:id/restaurar', employeeController.restore);
router.get('/:id', employeeController.show);
router.put('/:id', employeeController.update);
router.delete('/:id', employeeController.remove);

module.exports = router;
