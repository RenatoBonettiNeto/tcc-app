const express = require('express');
const router = express.Router();
const validaFields = require('../middleware/validaFields');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');
const vagaController = require('../controllers/vagaController');
const candidaturaController = require('../controllers/candidaturaController');

router.post(
  '/register',
  authMiddleware,
  validaFields(['titulo', 'descricao', 'departamento_id', 'setor_id']),
  vagaController.register
);

router.get(
  '/',
   authMiddleware, 
   vagaController.list
);

router.get(
  '/:id',
  authMiddleware, 
  vagaController.show);

router.put(
  '/:id', 
  authMiddleware, 
  vagaController.update);

router.delete(
  '/:id', 
  authMiddleware, 
  vagaController.remove);

router.post(
  '/:id/reabrir',
  authMiddleware,
  requireRecruiter,
  vagaController.reopen
);

router.get(
  '/:id/candidaturas',
  authMiddleware,
  requireRecruiter,
  candidaturaController.listarPorVaga
);

router.patch(
  '/:id/candidaturas/:candidaturaId',
  authMiddleware,
  requireRecruiter,
  candidaturaController.atualizarCandidatura
);

router.post(
  '/:id/candidaturas/:candidaturaId/desconsiderar',
  authMiddleware,
  requireRecruiter,
  candidaturaController.desconsiderar
);

router.post(
  '/:id/candidaturas/:candidaturaId/aceitar',
  authMiddleware,
  requireRecruiter,
  candidaturaController.aceitar
);

router.get(
  '/:id/candidaturas/:candidaturaId/documentos/:arquivoId/download',
  authMiddleware,
  requireRecruiter,
  candidaturaController.downloadDocumento
);

module.exports = router;
