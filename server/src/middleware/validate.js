import { ApiError } from '../utils/ApiError.js';

/**
 * Validates req.body / req.query / req.params against zod schemas.
 * Parsed (and coerced/stripped) values are exposed on req.validated.
 */
export const validate = (schemas) => (req, _res, next) => {
  const validated = {};
  for (const key of ['params', 'query', 'body']) {
    if (!schemas[key]) continue;
    const result = schemas[key].safeParse(req[key] ?? {});
    if (!result.success) {
      throw ApiError.badRequest(
        'Validation failed',
        result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      );
    }
    validated[key] = result.data;
  }
  req.validated = validated;
  next();
};
