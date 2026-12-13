// Lets async route handlers throw errors without try/catch; they go to the error middleware.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
