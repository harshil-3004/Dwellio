import { validationResult, param } from 'express-validator';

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
        message: messages[0] || 'Validation failed',
        details: messages,
      },
    });
  }
  next();
}

/**
 * Reusable validator for MongoDB ObjectId route parameters.
 */
export function validateObjectId(paramName = 'id') {
  return [
    param(paramName).isMongoId().withMessage(`Invalid ${paramName} identifier.`),
    validate,
  ];
}
