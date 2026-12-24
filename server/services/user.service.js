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

// Dot paths keep unrelated profile fields, even when another tab updates them.
export async function replaceInvestorProfile(userId, patch) {
  const fields = Object.entries(patch).filter(([, value]) => value !== undefined);
  if (!fields.length) throw AppError.badRequest("Empty profile update");
  const $set = Object.fromEntries(fields.map(([key, value]) => [`investorProfile.${key}`, value]));
  const { budget, equity } = patch;
  const query = { _id: userId };
  if (budget != null && equity === undefined) {
    query.$or = [{ "investorProfile.equity": null }, { "investorProfile.equity": { $lte: budget } }];
  } else if (equity != null && budget === undefined) {
    query.$or = [{ "investorProfile.budget": null }, { "investorProfile.budget": { $gte: equity } }];
  }
  const user = await User.findOneAndUpdate(query, { $set }, UPDATE_OPTIONS);
  if (!user) throw AppError.conflict("Profile changed or equity exceeds budget");
  return user;
}
