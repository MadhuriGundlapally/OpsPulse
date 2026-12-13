const router = require('express').Router();
const { listUsers } = require('../controllers/userController');
const { protect, requireRole } = require('../middleware/auth');

router.get('/', protect, requireRole('Admin'), listUsers);

module.exports = router;
