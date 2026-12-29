// One-time fix: investor profiles created while the model's defaults were 0
// (amounts) and 10 (years), 2026-12-22 to 2026-12-24, still hold those
// values. The client reads them as filled in, so equity cannot be saved
// against a "budget" of 0. This turns them back into null ("not filled in").
//
//   node scripts/clearLegacyProfileDefaults.js           show what would change
//   node scripts/clearLegacyProfileDefaults.js --apply   change it
//
// Rules: an amount of exactly 0 becomes null. 10 years becomes null only when
// no goal and no risk level were chosen (the profile was never edited).
// Each update applies only if the values are still the ones shown.
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { User } from "../models/User.js";

const APPLY = process.argv.includes("--apply");
const AMOUNTS = ["budget", "equity", "monthlyIncome", "monthlyExpenses"];
const LEGACY_YEARS = 10;

function legacyFields(profile = {}) {
  const fields = AMOUNTS.filter((key) => profile[key] === 0);
  if (
    profile.investmentYears === LEGACY_YEARS &&
    !profile.investmentGoal &&
    !profile.riskTolerance
  ) {
    fields.push("investmentYears");
  }
  return fields;
}

async function main() {
  if (!(await connectDB())) {
    process.exitCode = 1;
    return;
  }
  try {
    console.log(`database: ${mongoose.connection.name}`);
    console.log(APPLY ? "mode: APPLY (writing)\n" : "mode: dry run (nothing is written)\n");

    const users = await User.find({}, { investorProfile: 1, createdAt: 1 }).lean();
    let affected = 0;
    let updated = 0;

    for (const user of users) {
      const profile = user.investorProfile ?? {};
      const fields = legacyFields(profile);
      if (!fields.length) continue;
      affected++;

      const id = String(user._id).slice(-6);
      const created = user.createdAt?.toISOString().slice(0, 10) ?? "?";
      const change = fields.map((key) => `${key} ${profile[key]} -> null`).join(", ");
      console.log(`user …${id} (created ${created}): ${change}`);

      if (!APPLY) continue;
      const filter = { _id: user._id };
      const $set = {};
      for (const key of fields) {
        filter[`investorProfile.${key}`] = profile[key];
        $set[`investorProfile.${key}`] = null;
      }
      const result = await User.updateOne(filter, { $set }, { runValidators: true });
      if (result.modifiedCount) updated++;
      else console.log(`  skipped: the profile changed since it was read`);
    }

    console.log(`\n${users.length} users, ${affected} with legacy defaults`);
    if (APPLY) console.log(`${updated} updated`);
    else if (affected) console.log("run again with --apply to write these changes");
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
  return disconnectDB();
});
