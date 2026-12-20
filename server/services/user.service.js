import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

const UPDATE_OPTIONS = { returnDocument: "after", runValidators: true };

async function updateUser(userId, update) {
  const user = await User.findByIdAndUpdate(userId, update, UPDATE_OPTIONS);
  if (!user) {
    throw AppError.notFound("User not found");
  }
  return user;
}

export function updateMe(userId, { fullName }) {
  return updateUser(userId, { $set: { fullName } });
}

/** Replaces the whole investor profile (fields not sent are cleared). */
export function replaceInvestorProfile(userId, investorProfile) {
  return updateUser(userId, { $set: { investorProfile } });
}
