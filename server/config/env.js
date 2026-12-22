import "dotenv/config";
import { z } from "zod";

// Empty values in .env ("MONGO_URI=") count as "not set"
const rawEnv = Object.fromEntries(
  Object.entries(process.env).map(([key, value]) => [
    key,
    typeof value === "string" && value.trim() === "" ? undefined : value,
  ])
);

const REQUIRED_IN_PRODUCTION = ["MONGO_URI", "JWT_SECRET", "REEF_API_KEY"];
const LOCAL_CLIENT_ORIGIN = "http://localhost:5173";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(5001),

    // MONGODB_URI is accepted as an alias of MONGO_URI
    MONGO_URI: z.string().trim().optional(),
    MONGODB_URI: z.string().trim().optional(),
    // Used when the connection string does not name a database
    MONGO_DB_NAME: z.string().trim().default("realvest"),
    JWT_SECRET: z.string().optional(),
    JWT_EXPIRES_IN: z.string().default("7d"),

    // One origin, or several separated by commas
    CLIENT_URL: z.string().default("http://localhost:5173"),

    REEF_API_KEY: z.string().optional(),

    // Saved-property cache rules
    SAVED_PROPERTY_TTL_HOURS: z.coerce.number().positive().default(24),
    ANALYSIS_CACHE_TTL_MINUTES: z.coerce.number().positive().default(60),
    // A listing opened from a link is kept briefly, so analysing it right after costs no credit
    LINK_LISTING_CACHE_MINUTES: z.coerce.number().positive().default(10),
    MAX_REFRESH_PER_REQUEST: z.coerce.number().int().min(1).max(20).default(5),

    // Password of the demo user created by scripts/seed.js
    SEED_USER_PASSWORD: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production") {
      const values = { ...env, MONGO_URI: env.MONGO_URI || env.MONGODB_URI };
      for (const key of REQUIRED_IN_PRODUCTION) {
        if (!values[key]) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: "Required in production",
          });
        }
      }
    }

    if (env.JWT_SECRET && env.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_SECRET"],
        message: "Must be at least 32 characters",
      });
    }
  });

const result = envSchema.safeParse(rawEnv);

if (!result.success) {
  const problems = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

const { MONGODB_URI, ...data } = result.data;
const isProduction = data.NODE_ENV === "production";

const clientOrigins = data.CLIENT_URL.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// The local Vite client is always allowed outside production
if (!isProduction && !clientOrigins.includes(LOCAL_CLIENT_ORIGIN)) {
  clientOrigins.push(LOCAL_CLIENT_ORIGIN);
}

export const env = Object.freeze({
  ...data,
  MONGO_URI: data.MONGO_URI || MONGODB_URI,
  CLIENT_ORIGINS: clientOrigins,
  isProduction,
});
