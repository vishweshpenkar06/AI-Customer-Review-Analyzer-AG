// Zod body validation. Parsed values are merged over the raw body so legacy
// fields the schema does not model keep working during the migration.
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const message = result.error.issues[0]?.message || 'Invalid request body';
      return res.status(400).json({ error: message });
    }
    req.body = { ...(req.body || {}), ...result.data };
    next();
  };
}
