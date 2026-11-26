/**
 * Wraps an async route handler to automatically catch errors
 * and forward them to the Express error handler.
 */
export default function catchAsync(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
