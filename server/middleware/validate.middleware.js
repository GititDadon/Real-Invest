const SOURCES = ["params", "query", "body"];

/**
 * Validates the request with Zod schemas before it reaches the controller.
 *
 *   router.post("/", validate({ body: createAnalysisSchema }), createAnalysis)
 *
 * Parsed (and coerced) values are stored in req.validated.{params,query,body}.
 * Express 5 does not allow reassigning req.query, so controllers read
 * req.validated only. A failure is passed on as a ZodError, and
 * error.middleware turns it into a 400 response.
 */
export function validate(schemas) {
  return (req, res, next) => {
    const validated = {};

    for (const source of SOURCES) {
      const schema = schemas[source];
      if (!schema) continue;

      const result = schema.safeParse(req[source] ?? {});
      if (!result.success) {
        return next(result.error);
      }
      validated[source] = result.data;
    }

    req.validated = validated;
    next();
  };
}
