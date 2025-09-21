const express = require('express');
const router = express.Router();
const validaFields = require('../middleware/validaFields');
const authMiddleware = require('../middleware/authMiddleware');
const vagaController = require('../controllers/vagaController');

router.post(
  '/register',
  authMiddleware,
  validaFields(['titulo', 'descricao', 'departamento']),
  vagaController.register
);

router.get(
  '/',
   authMiddleware, 
   vagaController.list
);

module.exports = router;