const express = require('express');

const router = express.Router();

const skillController = require('../controllers/skillController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware);

router.get('/', skillController.list);

router.use(requireRecruiter);

router.get('/:id', skillController.show);
router.post('/', skillController.create);
router.put('/:id', skillController.update);
router.patch('/:id/inativar', skillController.archive);
router.patch('/:id/restaurar', skillController.restore);
router.delete('/:id', skillController.remove);

module.exports = router;
