// Mongoose model rules. Validation runs in memory: no database needed.
import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { Analysis } from "../models/Analysis.js";
import { SavedProperty } from "../models/SavedProperty.js";
import { User } from "../models/User.js";

const objectId = () => new mongoose.Types.ObjectId();

const snapshot = {
  adId: "nqepigtx",
  url: "https://www.yad2.co.il/realestate/item/nqepigtx",
  title: "ארבל 14",
  city: "הרצליה",
  price: 7390000,
};

async function errorPaths(doc) {
  try {
    await doc.validate();
    return [];
  } catch (error) {
    return Object.keys(error.errors);
  }
}

describe("User", () => {
  const validUser = {
    fullName: "משקיע לדוגמה",
    email: "Investor@Example.com ",
    passwordHash: "hash",
    investorProfile: {
      budget: 1500000,
      equity: 450000,
      investmentGoal: "rental_income",
      riskTolerance: "medium",
      investmentYears: 10,
      preferredCities: ["אשקלון", "באר שבע"],
    },
  };

  it("accepts a valid user and normalizes the email", async () => {
    const user = new User(validUser);
    expect(await errorPaths(user)).toEqual([]);
    expect(user.email).toBe("investor@example.com");
    expect(user.role).toBe("user");
  });

  it("requires a password for local users only", async () => {
    expect(await errorPaths(new User({ ...validUser, passwordHash: undefined }))).toContain("passwordHash");
    expect(
      await errorPaths(new User({ ...validUser, passwordHash: undefined, authProvider: "google", googleId: "g-1" }))
    ).toEqual([]);
  });

  it("rejects invalid profile values", async () => {
    const user = new User({
      ...validUser,
      email: "not-an-email",
      investorProfile: {
        budget: -1,
        riskTolerance: "minmum",
        investmentGoal: "lottery",
        // One more than the limit of 4
        preferredCities: Array.from({ length: 5 }, (_, i) => `city ${i}`),
      },
    });
    expect(await errorPaths(user)).toEqual(
      expect.arrayContaining([
        "email",
        "investorProfile.budget",
        "investorProfile.riskTolerance",
        "investorProfile.investmentGoal",
        "investorProfile.preferredCities",
      ])
    );
  });

  it("a new user starts with a full profile: unknown amounts and horizon, no cities", async () => {
    const { investorProfile, ...withoutProfile } = validUser;
    const json = new User(withoutProfile).toJSON();

    expect(investorProfile).toBeDefined();
    expect(json.investorProfile).toEqual({
      budget: null,
      equity: null,
      monthlyIncome: null,
      monthlyExpenses: null,
      investmentYears: null,
      preferredCities: [],
    });
  });

  it("a replaced profile fills the fields left out with the defaults", async () => {
    const user = new User(validUser);
    user.set({ investorProfile: { budget: 900000 } });

    expect(user.toJSON().investorProfile).toEqual({
      budget: 900000,
      equity: null,
      monthlyIncome: null,
      monthlyExpenses: null,
      investmentYears: null,
      preferredCities: [],
    });
  });

  it("never exposes the password hash in JSON", async () => {
    const json = new User(validUser).toJSON();
    expect(json).not.toHaveProperty("passwordHash");
    expect(json).not.toHaveProperty("__v");
  });
});

describe("SavedProperty", () => {
  it("accepts a valid saved property with default availability", async () => {
    const saved = new SavedProperty({
      userId: objectId(),
      adId: "NQEPIGTX",
      url: snapshot.url,
      snapshot,
      priceAtSave: 7390000,
    });
    expect(await errorPaths(saved)).toEqual([]);
    expect(saved.adId).toBe("nqepigtx");
    expect(saved.availability.status).toBe("unknown");
    expect(saved.snapshot.capturedAt).toBeInstanceOf(Date);
  });

  it("requires user, listing and snapshot", async () => {
    expect(await errorPaths(new SavedProperty({}))).toEqual(
      expect.arrayContaining(["userId", "adId", "url", "snapshot"])
    );
  });

  it("declares the indexes for duplicates, the list and shared checks", async () => {
    const indexes = SavedProperty.schema.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        [{ userId: 1, adId: 1 }, expect.objectContaining({ unique: true })],
        [{ userId: 1, createdAt: -1 }, expect.anything()],
        [{ adId: 1 }, expect.anything()],
      ])
    );
  });
});

describe("Analysis", () => {
  it("indexes the history by last opened, then last update", () => {
    expect(Analysis.schema.indexes()).toEqual(
      expect.arrayContaining([
        [{ userId: 1, lastOpenedAt: -1, updatedAt: -1 }, expect.anything()],
      ])
    );
  });

  const base = {
    userId: objectId(),
    propertySnapshot: snapshot,
    snapshotSource: "live",
    inputs: {
      purchasePrice: 1450000,
      equity: 450000,
      estimatedMonthlyRent: 4800,
      mortgageAmount: 1000000,
      interestRate: 4.5,
      mortgageYears: 25,
      monthlyOperatingExpenses: 300,
    },
    results: {
      grossYield: 3.97,
      netYield: 3.72,
      capRate: 3.72,
      monthlyMortgagePayment: 5558,
      monthlyCashFlow: -1058,
      annualCashFlow: -12696,
      loanToValue: 68.97,
      cashOnCash: -2.82,
      totalInterest: 667500,
      score: 27,
      riskLevel: "medium",
    },
    calculationVersion: "2.1",
  };

  it("source 'saved' requires propertyId", async () => {
    expect(await errorPaths(new Analysis({ ...base, source: "saved", propertyId: objectId() }))).toEqual([]);
    expect(await errorPaths(new Analysis({ ...base, source: "saved" }))).toContain("propertyId");
  });

  it("source 'link' requires propertyId to be null", async () => {
    expect(await errorPaths(new Analysis({ ...base, source: "link" }))).toEqual([]);
    expect(await errorPaths(new Analysis({ ...base, source: "link", propertyId: objectId() }))).toContain(
      "propertyId"
    );
  });

  it("rejects unknown sources, risk levels and out-of-range values", async () => {
    const analysis = new Analysis({
      ...base,
      source: "manual",
      results: { ...base.results, riskLevel: "extreme", score: 120 },
    });
    expect(await errorPaths(analysis)).toEqual(
      expect.arrayContaining(["source", "results.riskLevel", "results.score"])
    );
  });

  it("keeps the rent source and estimate, and checks their allowed values", async () => {
    const rentEstimate = { amount: 5615, method: "cbs", city: "ראשון לציון", roomsGroup: "מעל 3 עד 4", period: "רבעון 3, 2026" };
    const valid = new Analysis({ ...base, source: "link", inputs: { ...base.inputs, rentSource: "estimate", rentEstimate } });
    expect(await errorPaths(valid)).toEqual([]);
    expect(valid.inputs.rentEstimate.toObject()).toEqual(rentEstimate);

    const invalid = new Analysis({
      ...base,
      source: "link",
      inputs: { ...base.inputs, rentSource: "mine", rentEstimate: { ...rentEstimate, method: "guess" } },
    });
    expect(await errorPaths(invalid)).toEqual(
      expect.arrayContaining(["inputs.rentSource", "inputs.rentEstimate.method"])
    );
  });

  it("an analysis saved before the rent source has none", () => {
    const old = Analysis.hydrate({ _id: objectId(), ...base, source: "link", propertyId: null });
    expect(old.inputs.rentSource).toBeUndefined();
    expect(old.toJSON().inputs).not.toHaveProperty("rentEstimate");
  });

  it("an existing analysis: inputs and results can change, the property cannot", async () => {
    // hydrate() builds a document as if it was loaded from the database
    const existing = Analysis.hydrate({
      _id: objectId(),
      ...base,
      propertySnapshot: { ...snapshot, capturedAt: new Date() },
      source: "link",
      propertyId: null,
    });

    existing.set("inputs.purchasePrice", 1300000);
    existing.set("results.score", 55);
    existing.set("source", "saved");
    existing.set("propertyId", objectId());
    existing.set("propertySnapshot.price", 1);
    existing.set("userId", objectId());

    expect(existing.inputs.purchasePrice).toBe(1300000);
    expect(existing.results.score).toBe(55);
    expect(existing.source).toBe("link");
    expect(existing.propertyId).toBeNull();
    expect(existing.propertySnapshot.price).toBe(snapshot.price);
    expect(existing.userId).toEqual(base.userId);
    expect(await errorPaths(existing)).toEqual([]);
  });
});
