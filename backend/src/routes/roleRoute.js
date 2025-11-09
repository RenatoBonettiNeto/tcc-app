const express = require('express');

const router = express.Router();

const roleController = require('../controllers/roleController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware);

router.get('/', roleController.list);
router.get('/:id', roleController.show);

router.use(requireRecruiter);

router.post('/', roleController.create);
router.put('/:id', roleController.update);
router.delete('/:id/excluir', roleController.destroy);
router.delete('/:id', roleController.remove);
router.patch('/:id/restaurar', roleController.restore);

module.exports = router;
