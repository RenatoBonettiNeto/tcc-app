const express = require('express');

const router = express.Router();

const cargoController = require('../controllers/cargoController');
const authMiddleware = require('../middleware/authMiddleware');
const requireRecruiter = require('../middleware/requireRecruiter');

router.use(authMiddleware);

router.get('/', cargoController.list);
router.get('/:cargoId/skills', cargoController.listSkills);
router.get('/:id', cargoController.show);

router.use(requireRecruiter);

router.post('/', cargoController.create);
router.put('/:id', cargoController.update);
router.delete('/:id/excluir', cargoController.destroy);
router.delete('/:id', cargoController.remove);
router.patch('/:id/restaurar', cargoController.restore);

router.post('/:cargoId/skills', cargoController.addSkill);
router.put('/:cargoId/skills/:skillId', cargoController.updateSkill);
router.delete('/:cargoId/skills/:skillId', cargoController.removeSkill);

module.exports = router;
