import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

// Fewer rounds in tests only, to keep them fast
const BCRYPT_ROUNDS = env.NODE_ENV === "test" ? 4 : 12;
const JWT_ALGORITHM = "HS256";

// Compared against when the email is unknown, so a wrong email and a
// wrong password take the same time (no way to tell which emails exist)
let dummyHash;
function getDummyHash() {
  dummyHash ??= bcrypt.hash("dummy-password-for-timing", BCRYPT_ROUNDS);
  return dummyHash;
}

function getSecret() {
  if (!env.JWT_SECRET) {
    throw AppError.serviceUnavailable("Authentication is not configured");
  }
  return env.JWT_SECRET;
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function signToken(user) {
  return jwt.sign({ role: user.role }, getSecret(), {
    subject: user._id.toString(),
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: JWT_ALGORITHM,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: [JWT_ALGORITHM] });
}

export async function register({ fullName, email, password }) {
  if (await User.exists({ email })) {
    throw AppError.conflict("Email is already registered");
  }

  const passwordHash = await hashPassword(password);
  const user = await User.create({
    fullName,
    email,
    passwordHash,
    lastLoginAt: new Date(),
  });

  return { user, token: signToken(user) };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");
  const hash = user?.passwordHash ?? (await getDummyHash());
  const passwordMatches = await bcrypt.compare(password, hash);

  // Same answer for an unknown email and a wrong password
  if (!user?.passwordHash || !passwordMatches) {
    throw AppError.unauthorized("Invalid email or password");
  }

  user.lastLoginAt = new Date();
  await user.save();

  return { user, token: signToken(user) };
}

/** Returns the user a token belongs to; throws 401 if it is invalid. */
export async function getUserFromToken(token) {
  const payload = verifyToken(token);

  if (!mongoose.isValidObjectId(payload.sub)) {
    throw AppError.unauthorized("Invalid token");
  }

  // Loaded on every request, so a deleted user loses access at once
  const user = await User.findById(payload.sub);
  if (!user) {
    throw AppError.unauthorized("User no longer exists");
  }
  return user;
}
