const express = require('express');
const router = express.Router();
const validaFields = require('../middleware/validaFields');
const authMiddleware = require('../middleware/authMiddleware');
const vagaController = require('../controllers/vagaController');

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

module.exports = router;
