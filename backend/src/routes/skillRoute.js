const express = require('express');
const router = express.Router();

const skillController = require('../controllers/skillController');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/', skillController.list);

module.exports = router;
