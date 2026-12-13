const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/users  (Admin only: used for the assignee dropdown)
exports.listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ name: 1 });
  res.json({ users });
});
