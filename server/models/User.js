import mongoose from "mongoose";
import {
  AUTH_PROVIDERS,
  INVESTMENT_GOALS,
  MAX_PREFERRED_CITIES,
  RISK_LEVELS,
  USER_ROLES,
} from "../config/constants.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Created with every new user: amounts start at 0 until the user edits them.
// investmentYears starts at 10 (0 is not a valid horizon); goal and risk
// stay empty until the user picks one.
const investorProfileSchema = new mongoose.Schema(
  {
    budget: { type: Number, min: 0, default: 0 },
    equity: { type: Number, min: 0, default: 0 },
    monthlyIncome: { type: Number, min: 0, default: 0 },
    monthlyExpenses: { type: Number, min: 0, default: 0 },
    investmentGoal: { type: String, enum: INVESTMENT_GOALS },
    riskTolerance: { type: String, enum: RISK_LEVELS },
    investmentYears: { type: Number, min: 1, max: 50, default: 10 },
    preferredCities: {
      type: [{ type: String, trim: true, maxlength: 50 }],
      default: [],
      validate: {
        validator: (cities) => cities.length <= MAX_PREFERRED_CITIES,
        message: `At most ${MAX_PREFERRED_CITIES} preferred cities`,
      },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [EMAIL_PATTERN, "Invalid email"],
    },
    // Never returned by queries unless asked for with .select("+passwordHash")
    passwordHash: {
      type: String,
      select: false,
      required() {
        return this.authProvider === "local";
      },
    },
    authProvider: { type: String, enum: AUTH_PROVIDERS, default: "local" },
    // Ready for Google sign-in; unique only among users that have one
    googleId: { type: String, index: { unique: true, sparse: true } },
    role: { type: String, enum: USER_ROLES, default: "user" },
    investorProfile: { type: investorProfileSchema, default: () => ({}) },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(doc, ret) {
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

export const User = mongoose.model("User", userSchema);
