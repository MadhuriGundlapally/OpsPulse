const router = require('express').Router();
const { getStats, getRecentActivity } = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');

router.get('/stats', protect, getStats);
router.get('/recent-activity', protect, getRecentActivity);

module.exports = router;
