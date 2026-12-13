const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Turns express-validator results into a single 400 error.
module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const details = result.array().map((e) => ({ field: e.path, message: e.msg }));
  next(new ApiError(400, 'Validation failed', details));
};
