// An error we throw on purpose, with an HTTP status and a message safe to show the client.
class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}
module.exports = ApiError;
