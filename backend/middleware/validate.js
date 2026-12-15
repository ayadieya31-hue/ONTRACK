/**
 * Minimal declarative request-body validation.
 *
 * Usage:
 *   router.put('/subscription', validateBody({
 *     plan: { type: 'string', required: true, oneOf: ['premium', 'max'] }
 *   }), handler)
 *
 * Supported rules: type ('string' | 'number' | 'boolean' | 'object'), required,
 * oneOf, minLength, maxLength, min, max, pattern, message (custom error text).
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    for (const [field, rule] of Object.entries(schema)) {
      const value = body[field];
      const fail = fallback => res.status(400).json({ error: rule.message || fallback, field });
      if (value === undefined || value === null || value === '') {
        if (rule.required) return fail(`${field} is required.`);
        continue;
      }
      if (rule.type && typeof value !== rule.type) return fail(`${field} must be a ${rule.type}.`);
      if (rule.oneOf && !rule.oneOf.includes(value)) return fail(`${field} must be one of: ${rule.oneOf.join(', ')}.`);
      if (typeof value === 'string') {
        if (rule.minLength !== undefined && value.trim().length < rule.minLength)
          return fail(`${field} must be at least ${rule.minLength} characters.`);
        if (rule.maxLength !== undefined && value.length > rule.maxLength)
          return fail(`${field} must be at most ${rule.maxLength} characters.`);
        if (rule.pattern && !rule.pattern.test(value)) return fail(`${field} is not valid.`);
      }
      if (typeof value === 'number') {
        if (rule.min !== undefined && value < rule.min) return fail(`${field} must be at least ${rule.min}.`);
        if (rule.max !== undefined && value > rule.max) return fail(`${field} must be at most ${rule.max}.`);
      }
    }
    next();
  };
}
