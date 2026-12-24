import { rateLimit } from "express-rate-limit";

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * Creates a limiter whose 429 response matches the API error format.
 * Extra express-rate-limit options (e.g. skipSuccessfulRequests) pass through.
 */
export function createLimiter({
  windowMs = FIFTEEN_MINUTES,
  limit,
  message,
  ...options
}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, code: "RATE_LIMITED", message },
    ...options,
  });
}

// Against password guessing: only failed attempts count
export const loginLimiter = createLimiter({
  limit: 10,
  message: "Too many login attempts, try again later",
  skipSuccessfulRequests: true,
});

// Saving may cost a ReefAPI credit; counted per signed-in user
export const savePropertyLimiter = createLimiter({
  limit: 30,
  message: "Too many properties saved, try again later",
  keyGenerator: (req) => `user:${req.user._id}`,
});

// An analysis may cost a ReefAPI credit; counted per signed-in user
export const analysisLimiter = createLimiter({
  limit: 30,
  message: "Too many analyses, try again later",
  keyGenerator: (req) => `user:${req.user._id}`,
});

export const registerLimiter = createLimiter({
  limit: 10,
  message: "Too many registration attempts, try again later",
});

// Every lookup costs a ReefAPI credit, so cap how often one client can ask
export const listingLimiter = createLimiter({
  limit: 20,
  message: "Too many listing lookups",
});
