// One place that turns every error into a consistent JSON response.
module.exports = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message;
  let details = err.details;

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    status = 400;
    message = 'Request body contains invalid JSON.';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with that value already exists.';
  } else if (status === 500 && !err.isOperational) {
    console.error(err);
    message = 'Something went wrong on the server. Please try again.';
  }

  res.status(status).json({ success: false, message, ...(details && { details }) });
};
