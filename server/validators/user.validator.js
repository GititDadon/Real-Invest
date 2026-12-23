import { z } from "zod";
import {
  INVESTMENT_GOALS,
  MAX_PREFERRED_CITIES,
  RISK_LEVELS,
} from "../config/constants.js";
import { fullNameSchema } from "./auth.validator.js";

// PATCH /api/users/me - only the name; email, role and password are not changed here
export const updateMeSchema = z.strictObject({
  fullName: fullNameSchema,
});

const amount = z.number().min(0).max(1_000_000_000);

// PUT /api/users/me/investor-profile - replaces the whole profile
export const investorProfileSchema = z
  .strictObject({
    budget: amount.optional(),
    equity: amount.min(1).optional(),
    monthlyIncome: amount.optional(),
    monthlyExpenses: amount.optional(),
    investmentGoal: z.enum(INVESTMENT_GOALS).optional(),
    riskTolerance: z.enum(RISK_LEVELS).optional(),
    investmentYears: z.number().int().min(1).max(50).optional(),
    preferredCities: z
      .array(z.string().trim().min(1).max(50))
      .max(MAX_PREFERRED_CITIES)
      .transform((cities) => [...new Set(cities)])
      .optional(),
  })
  // An amount left out is stored as 0, so compare it as 0 too
  .refine(
    (profile) => (profile.equity ?? 0) <= (profile.budget ?? 0),
    { message: "Equity cannot be greater than the budget", path: ["equity"] }
  );
