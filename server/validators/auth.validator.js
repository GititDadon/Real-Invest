import { z } from "zod";

export const fullNameSchema = z.string().trim().min(2).max(80);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Invalid email"));

// bcrypt only uses the first 72 bytes (a Hebrew letter takes 2)
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Za-z֐-׿]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a digit")
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, "Password is too long");

// POST /api/auth/register - strict: extra fields such as "role" are rejected
export const registerSchema = z.strictObject({
  fullName: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
});

// POST /api/auth/login
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(200),
});
