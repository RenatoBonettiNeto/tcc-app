const express = require('express');
const router = express.Router();
const UsuarioController = require('../controllers/usuarioControler');
const validaFields = require('../middleware/validaFields');

router.post('/register', validaFields(['nomeusuario', 'emailusuario', 'senhausuario']), UsuarioController.register);
router.post('/login', validaFields(['login', 'senhausuario']), UsuarioController.login);

module.exports = router;