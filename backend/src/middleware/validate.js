import { validationResult } from 'express-validator';

/**
 * Middleware that checks express-validator results.
 * Returns 400 with structured errors if validation fails.
 */
export default function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const messages = errors.array().map(e => e.msg);
    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation failed',
        details: messages,
      },
    });
  }
  next();
}
