// Loads the sample data of data/db.json into MongoDB (development only).
//
//   npm run seed                 add the sample data (safe to run again)
//   npm run seed -- --reset      delete the sample users' data, then add it again
//
// Needs in .env:  MONGO_DB_NAME=realvest_dev  and  SEED_USER_PASSWORD=...
// Uses no ReefAPI credits: listing details come from data/properties.json.
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { parseYad2AdId, toSnapshot } from "../integrations/reefApi/reef.mapper.js";
import { Analysis } from "../models/Analysis.js";
import { SavedProperty } from "../models/SavedProperty.js";
import { User } from "../models/User.js";
import {
  CALCULATION_VERSION,
  calculateResults,
  resolveInputs,
} from "../services/analysis.service.js";
import { hashPassword } from "../services/auth.service.js";
import { registerSchema } from "../validators/auth.validator.js";
import { investorProfileSchema } from "../validators/user.validator.js";

// The main database is the one the live site uses: never seed it by accident
const MAIN_DATABASE = "realvest";

const args = new Set(process.argv.slice(2));
const RESET = args.has("--reset");
const ALLOW_MAIN_DATABASE = args.has("--allow-main-db");

async function readJson(relativePath) {
  return JSON.parse(await readFile(new URL(relativePath, import.meta.url), "utf8"));
}

function fail(message) {
  console.error(`Seed stopped: ${message}`);
  process.exitCode = 1;
}

async function resetSampleUsers(emails) {
  const users = await User.find({ email: { $in: emails } }).select("_id").lean();
  const userIds = users.map((user) => user._id);

  const [analyses, saved, removedUsers] = await Promise.all([
    Analysis.deleteMany({ userId: { $in: userIds } }),
    SavedProperty.deleteMany({ userId: { $in: userIds } }),
    User.deleteMany({ _id: { $in: userIds } }),
  ]);
  console.log(
    `reset: deleted ${removedUsers.deletedCount} users, ` +
      `${saved.deletedCount} saved properties, ${analyses.deletedCount} analyses`
  );
}

/** Creates or updates each sample user. Returns db.json id -> MongoDB _id. */
async function seedUsers(users, passwordHash) {
  const ids = new Map();

  for (const sample of users) {
    const account = registerSchema.parse({
      fullName: sample.fullName,
      email: sample.email,
      password: env.SEED_USER_PASSWORD,
    });
    const investorProfile = investorProfileSchema.parse(sample.investorProfile ?? {});

    const existing = await User.findOne({ email: account.email });
    const user = existing ?? new User({ email: account.email });
    user.set({ fullName: account.fullName, passwordHash, investorProfile });
    await user.save();

    ids.set(sample._id, user._id);
    console.log(`user ${existing ? "updated" : "created"}: ${user.email}`);
  }
  return ids;
}

/** Saves each sample listing. Returns db.json id -> SavedProperty document. */
async function seedSavedProperties(savedProperties, userIds, listingsByAdId) {
  const saved = new Map();

  for (const sample of savedProperties) {
    const userId = userIds.get(sample.userId);
    const adId = parseYad2AdId(sample.url);
    const listing = listingsByAdId.get(adId);

    if (!userId || !adId || !listing) {
      console.warn(`saved property ${sample._id} skipped: unknown user, link or listing`);
      continue;
    }

    let savedProperty = await SavedProperty.findOne({ userId, adId });
    if (savedProperty) {
      console.log(`saved property exists: ${adId}`);
    } else {
      const listingSnapshot = toSnapshot(listing, adId);
      const snapshot = {
        ...listingSnapshot,
        estimatedMonthlyRent: sample.estimatedMonthlyRent ?? listingSnapshot.estimatedMonthlyRent,
        monthlyOperatingExpenses:
          sample.monthlyOperatingExpenses ?? listingSnapshot.monthlyOperatingExpenses,
        capturedAt: new Date(),
      };
      savedProperty = await SavedProperty.create({
        userId,
        adId,
        url: snapshot.url,
        snapshot,
        priceAtSave: snapshot.price,
        // The local file may be old: the first visit checks it against Yad2
        availability: { status: "unknown", lastCheckedAt: null },
        note: sample.note ?? "",
      });
      console.log(`saved property created: ${adId} (${snapshot.city}, ${snapshot.price} ₪)`);
    }
    saved.set(sample._id, savedProperty);
  }
  return saved;
}

async function seedAnalyses(analyses, userIds, savedProperties) {
  for (const sample of analyses) {
    const userId = userIds.get(sample.userId);
    const savedProperty = savedProperties.get(sample.propertyId);

    if (!userId || !savedProperty) {
      console.warn(`analysis ${sample._id} skipped: unknown user or saved property`);
      continue;
    }

    // db.json has no equity: it is the price not covered by the mortgage
    const sampleInputs = sample.inputs;
    const inputs = resolveInputs(
      {
        ...sampleInputs,
        equity: sampleInputs.equity ?? sampleInputs.purchasePrice - sampleInputs.mortgageAmount,
      },
      savedProperty.snapshot.price
    );

    const exists = await Analysis.exists({
      userId,
      propertyId: savedProperty._id,
      "inputs.purchasePrice": inputs.purchasePrice,
      "inputs.mortgageAmount": inputs.mortgageAmount,
    });
    if (exists) {
      console.log(`analysis exists: ${sample._id}`);
      continue;
    }

    const results = calculateResults(inputs);
    await Analysis.create({
      userId,
      source: "saved",
      propertyId: savedProperty._id,
      propertySnapshot: savedProperty.snapshot.toObject(),
      snapshotSource: "cache",
      inputs,
      results,
      calculationVersion: CALCULATION_VERSION,
    });
    console.log(
      `analysis created: ${sample._id} (score ${results.score}, risk ${results.riskLevel}, ` +
        `cash flow ${results.monthlyCashFlow} ₪/month)`
    );
  }
}

async function main() {
  if (env.isProduction) {
    return fail("not allowed with NODE_ENV=production");
  }
  if (!env.SEED_USER_PASSWORD) {
    return fail("set SEED_USER_PASSWORD in .env (8+ characters, a letter and a digit)");
  }
  const passwordCheck = registerSchema.shape.password.safeParse(env.SEED_USER_PASSWORD);
  if (!passwordCheck.success) {
    const reasons = passwordCheck.error.issues.map((issue) => issue.message).join(", ");
    return fail(`SEED_USER_PASSWORD is too weak: ${reasons}`);
  }
  if (!env.MONGO_URI) {
    return fail("set MONGODB_URI in .env");
  }

  await connectDB();
  try {
    const database = mongoose.connection.name;
    if (database === MAIN_DATABASE && !ALLOW_MAIN_DATABASE) {
      return fail(
        `the target is the main database "${MAIN_DATABASE}". ` +
          "Set MONGO_DB_NAME=realvest_dev in .env (or pass --allow-main-db on purpose)."
      );
    }
    console.log(`seeding database "${database}"`);

    const [sample, savedSearch] = await Promise.all([
      readJson("../data/db.json"),
      readJson("../data/properties.json"),
    ]);
    const listingsByAdId = new Map(
      savedSearch.properties.map((listing) => [String(listing.ad_id).toLowerCase(), listing])
    );

    if (RESET) {
      await resetSampleUsers(sample.users.map((user) => user.email.toLowerCase()));
    }

    const passwordHash = await hashPassword(env.SEED_USER_PASSWORD);
    const userIds = await seedUsers(sample.users, passwordHash);
    const savedProperties = await seedSavedProperties(
      sample.saved_properties,
      userIds,
      listingsByAdId
    );
    await seedAnalyses(sample.analysis ?? sample.analysis_properties, userIds, savedProperties);

    console.log("seed finished");
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  console.error("Seed failed:", error.message);
  if (error.issues) console.error(error.issues);
  process.exitCode = 1;
  return disconnectDB();
});
