const express = require('express');

const router = express.Router();

const departamentoController = require('../controllers/departamentoController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware);

router.get('/', departamentoController.list);
router.get('/:id', departamentoController.show);

router.use(requireRecruiter);

router.post('/', departamentoController.create);
router.put('/:id', departamentoController.update);
router.delete('/:id/excluir', departamentoController.destroy);
router.delete('/:id', departamentoController.remove);
router.patch('/:id/restaurar', departamentoController.restore);

module.exports = router;
