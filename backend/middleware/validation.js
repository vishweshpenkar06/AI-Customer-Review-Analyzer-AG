// Input validation middleware

export function validateBody(schema) {
  return (req, res, next) => {
    const errors = [];
    
    for (const [field, rules] of Object.entries(schema)) {
      const value = req.body[field];
      
      if (rules.required && (value === undefined || value === null || value === '')) {
        errors.push(`${field} is required`);
        continue;
      }
      
      if (value === undefined || value === null) continue;
      
      if (rules.type && typeof value !== rules.type) {
        errors.push(`${field} must be a ${rules.type}`);
        continue;
      }
      
      if (rules.minLength && value.length < rules.minLength) {
        errors.push(`${field} must be at least ${rules.minLength} characters`);
      }
      
      if (rules.maxLength && value.length > rules.maxLength) {
        errors.push(`${field} must be at most ${rules.maxLength} characters`);
      }
      
      if (rules.min !== undefined && value < rules.min) {
        errors.push(`${field} must be at least ${rules.min}`);
      }
      
      if (rules.max !== undefined && value > rules.max) {
        errors.push(`${field} must be at most ${rules.max}`);
      }
      
      if (rules.pattern && !rules.pattern.test(value)) {
        errors.push(`${field} format is invalid`);
      }
      
      if (rules.enum && !rules.enum.includes(value)) {
        errors.push(`${field} must be one of: ${rules.enum.join(', ')}`);
      }
    }
    
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join('; ') });
    }
    
    next();
  };
}

// Common validation schemas
export const schemas = {
  signup: {
    email: { required: true, type: 'string', pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    password: { required: true, type: 'string', minLength: 8 },
    businessName: { type: 'string', maxLength: 255 },
  },
  login: {
    email: { required: true, type: 'string' },
    password: { required: true, type: 'string' },
  },
  review: {
    rawText: { required: true, type: 'string', minLength: 1, maxLength: 5000 },
    starRating: { type: 'number', min: 1, max: 5 },
  },
  business: {
    name: { required: true, type: 'string', minLength: 1, maxLength: 255 },
    industry: { type: 'string', maxLength: 100 },
    location: { type: 'string', maxLength: 255 },
  },
  geminiAnalyze: {
    reviews: { required: true, type: 'object' }, // Array check done separately
    industry: { type: 'string', maxLength: 100 },
  },
};
