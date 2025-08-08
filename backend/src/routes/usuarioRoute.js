const express = require('express');
const router = express.Router();
const UsuarioController = require('../controllers/usuarioControler');
const validaFields = require('../middleware/validaFields');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/register', validaFields(['nomeusuario', 'emailusuario', 'senhausuario']), UsuarioController.register);
router.post('/login', validaFields(['login', 'senhausuario']), UsuarioController.login);
router.post('/alteruser', authMiddleware, UsuarioController.alterUser);
router.post('/logout', UsuarioController.logout);

module.exports = router;