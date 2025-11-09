const express = require('express');
const router = express.Router();
const UserController = require('../controllers/userController');
const validateFields = require('../middleware/validateFields');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.post('/register', validateFields(['nome', 'email', 'senha', 'tipo']), UserController.register);
router.post('/login', validateFields(['login', 'senha', 'tipo']), UserController.login);
router.post('/alteruser', authMiddleware, UserController.alterUser);
router.post('/alterar-senha', authMiddleware, UserController.changePassword);
router.post('/logout', UserController.logout);
router.get('/me', authMiddleware, UserController.me);
router.patch('/me/formulario-engajamento', authMiddleware, UserController.updateEngagementForm);
router.patch('/:id/situacao', authMiddleware, requireRecruiter, UserController.updateSituacao);

module.exports = router;
