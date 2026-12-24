import { getUserFromToken } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";

/**
 * Requires "Authorization: Bearer <token>" and puts the user on req.user.
 * Services always take the user id from req.user, never from the request body.
 */
export async function authenticate(req, res, next) {
  const [scheme, token] = (req.get("authorization") || "").split(" ");

  if (scheme !== "Bearer" || !token) {
    throw AppError.unauthorized();
  }

  req.user = await getUserFromToken(token);
  next();
}
