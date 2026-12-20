import express from "express";
import { login, register } from "../controllers/auth.controller.js";
import { requireDb } from "../middleware/db.middleware.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

const router = express.Router();

router.use(requireDb);

// POST /api/auth/register
router.post("/register", registerLimiter, validate({ body: registerSchema }), register);

// POST /api/auth/login
router.post("/login", loginLimiter, validate({ body: loginSchema }), login);

export default router;
