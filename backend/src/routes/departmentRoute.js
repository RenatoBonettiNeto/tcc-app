const express = require('express');

const router = express.Router();

const departmentController = require('../controllers/departmentController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware);

router.get('/', departmentController.list);
router.get('/:id', departmentController.show);

router.use(requireRecruiter);

router.post('/', departmentController.create);
router.put('/:id', departmentController.update);
router.delete('/:id/excluir', departmentController.destroy);
router.delete('/:id', departmentController.remove);
router.patch('/:id/restaurar', departmentController.restore);

module.exports = router;
