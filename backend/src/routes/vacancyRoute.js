const express = require('express');
const router = express.Router();
const validateFields = require('../middleware/validateFields');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');
const vacancyController = require('../controllers/vacancyController');
const applicationController = require('../controllers/applicationController');

router.post(
  '/register',
  authMiddleware,
  validateFields(['titulo', 'descricao', 'departamento_id', 'setor_id']),
  vacancyController.register
);

router.get(
  '/',
   authMiddleware, 
   vacancyController.list
);

router.get(
  '/:id',
  authMiddleware, 
  vacancyController.show);

router.put(
  '/:id', 
  authMiddleware, 
  vacancyController.update);

router.delete(
  '/:id', 
  authMiddleware, 
  vacancyController.remove);

router.post(
  '/:id/reabrir',
  authMiddleware,
  requireRecruiter,
  vacancyController.reopen
);

router.post(
  '/:id/concluir',
  authMiddleware,
  requireRecruiter,
  vacancyController.conclude
);

router.get(
  '/:id/candidaturas',
  authMiddleware,
  requireRecruiter,
  applicationController.listarPorVaga
);

router.patch(
  '/:id/candidaturas/:candidaturaId',
  authMiddleware,
  requireRecruiter,
  applicationController.atualizarCandidatura
);

router.post(
  '/:id/candidaturas/:candidaturaId/desconsiderar',
  authMiddleware,
  requireRecruiter,
  applicationController.desconsiderar
);

router.post(
  '/:id/candidaturas/:candidaturaId/aceitar',
  authMiddleware,
  requireRecruiter,
  applicationController.aceitar
);

router.get(
  '/:id/candidaturas/:candidaturaId/documentos/:arquivoId/download',
  authMiddleware,
  requireRecruiter,
  applicationController.downloadDocumento
);

module.exports = router;
