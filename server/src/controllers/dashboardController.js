const Incident = require('../models/Incident');
const Activity = require('../models/Activity');
const { SEVERITIES, STATUSES } = require('../models/constants');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/dashboard/stats  (one aggregation pipeline using $facet)
exports.getStats = asyncHandler(async (req, res) => {
  const [result] = await Incident.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  const fill = (keys, rows) => {
    const out = Object.fromEntries(keys.map((k) => [k, 0]));
    rows.forEach((r) => (out[r._id] = r.count));
    return out;
  };

  const assignedToMe = await Incident.countDocuments({
    assignedTo: req.user._id,
    status: { $ne: 'Resolved' },
  });

  res.json({
    total: result.total[0] ? result.total[0].count : 0,
    byStatus: fill(STATUSES, result.byStatus),
    bySeverity: fill(SEVERITIES, result.bySeverity),
    assignedToMe,
  });
});

// GET /api/dashboard/recent-activity
exports.getRecentActivity = asyncHandler(async (req, res) => {
  const activities = await Activity.find()
    .sort({ timestamp: -1, _id: -1 })
    .limit(6)
    .populate('user', 'name role')
    .populate('incident', 'title');

  res.json({ activities });
});
