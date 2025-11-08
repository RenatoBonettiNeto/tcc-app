const express = require('express');
const router = express.Router();
const UsuarioController = require('../controllers/usuarioControler');
const validaFields = require('../middleware/validaFields');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.post('/register', validaFields(['nome', 'email', 'senha', 'tipo']), UsuarioController.register);
router.post('/login', validaFields(['login', 'senha', 'tipo']), UsuarioController.login);
router.post('/alteruser', authMiddleware, UsuarioController.alterUser);
router.post('/alterar-senha', authMiddleware, UsuarioController.changePassword);
router.post('/logout', UsuarioController.logout);
router.get('/me', authMiddleware, UsuarioController.me);
router.patch('/me/formulario-engajamento', authMiddleware, UsuarioController.updateEngagementForm);
router.patch('/:id/situacao', authMiddleware, requireRecruiter, UsuarioController.updateSituacao);

module.exports = router;
