import { createRemoteJWKSet, jwtVerify } from "jose";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { emailSchema, fullNameSchema } from "../validators/auth.validator.js";
import { signToken } from "./auth.service.js";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export async function googleLogin(credential, keys = googleKeys) {
  const audience = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!audience) throw AppError.serviceUnavailable("Google login unavailable");
  let payload;
  try {
    ({ payload } = await jwtVerify(credential, keys, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience,
      requiredClaims: ["exp", "iat", "sub", "email", "email_verified"],
      maxTokenAge: 3600,
    }));
  } catch (error) {
    if (error instanceof TypeError || ["ERR_JWKS_TIMEOUT", "ERR_JOSE_GENERIC"].includes(error.code))
      throw AppError.serviceUnavailable("Google verification unavailable");
    throw AppError.unauthorized("Invalid Google credential");
  }
  const email = emailSchema.safeParse(payload.email);
  if (!email.success || payload.email_verified !== true || typeof payload.sub !== "string" || !payload.sub.trim() ||
      payload.aud !== audience || (payload.azp !== undefined && payload.azp !== audience))
    throw AppError.unauthorized("Invalid Google identity");

  const identity = { googleId: payload.sub, authProvider: "google" };
  let user = await User.findOne(identity);
  if (user) {
    user.lastLoginAt = new Date();
    await user.save();
  } else {
    // Never attach a new identity to an existing account based on email.
    if (await User.exists({ email: email.data })) {
      user = await User.findOne(identity);
      if (!user) throw AppError.conflict("Email is already registered");
      return { user, token: signToken(user) };
    }
    const name = fullNameSchema.safeParse(payload.name);
    try {
      user = await User.create({
        ...identity, email: email.data, fullName: name.success ? name.data : "משקיע",
        lastLoginAt: new Date(),
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne(identity);
      if (!user) throw AppError.conflict("Email is already registered");
    }
  }
  return { user, token: signToken(user) };
}
