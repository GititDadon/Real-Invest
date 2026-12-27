// Analysis routes. fetch (ReefAPI) and the models' database calls are
// mocked: no credits and no MongoDB used.
import { readFileSync } from "node:fs";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/db.js", () => ({
  isDbConnected: () => true,
  connectDB: vi.fn(),
  disconnectDB: vi.fn(),
}));

const { default: app } = await import("../app.js");
const { Analysis } = await import("../models/Analysis.js");
const { SavedProperty } = await import("../models/SavedProperty.js");
const { User } = await import("../models/User.js");
const { signToken } = await import("../services/auth.service.js");
const { clearListingCache } = await import("../services/listingCache.service.js");

const sampleListing = JSON.parse(
  readFileSync(new URL("../data/properties.json", import.meta.url), "utf8")
).properties[0];

const oid = () => new mongoose.Types.ObjectId();
const HOUR = 60 * 60 * 1000;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function query(result) {
  const q = {
    sort: () => q,
    select: () => q,
    limit: () => q,
    skip: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
}

const inputs = {
  equity: 450_000,
  estimatedMonthlyRent: 4800,
  interestRate: 4.5,
  mortgageYears: 25,
  monthlyOperatingExpenses: 300,
};

const user = User.hydrate({ _id: oid(), fullName: "משקיע", email: "a@example.com", role: "user" });
const auth = () => {
  vi.spyOn(User, "findById").mockResolvedValue(user);
  return `Bearer ${signToken(user)}`;
};

function savedProperty({ status = "active", checkedHoursAgo = 0.5, price = 1_450_000 } = {}) {
  return SavedProperty.hydrate({
    _id: oid(),
    userId: user._id,
    adId: "nqepigtx",
    url: sampleListing.url,
    snapshot: { adId: "nqepigtx", url: sampleListing.url, title: "ארבל 14", price, capturedAt: new Date() },
    availability: { status, lastCheckedAt: new Date(Date.now() - checkedHoursAgo * HOUR) },
  });
}

let fetchMock;
let create;

beforeEach(() => {
  clearListingCache();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(SavedProperty, "updateMany").mockResolvedValue({});
  create = vi.spyOn(Analysis, "create").mockImplementation(async (data) => new Analysis(data));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/analyses (source: saved)", () => {
  it("uses the cache when the property was checked within the hour (no ReefAPI call)", async () => {
    const saved = savedProperty({ checkedHoursAgo: 0.5 });
    vi.spyOn(SavedProperty, "findOne")
      .mockResolvedValueOnce(saved) // ownership check
      .mockReturnValueOnce(query(saved.toObject())); // cache lookup

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "saved", propertyId: saved._id.toString(), inputs });

    expect(res.status).toBe(201);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.body.data).toMatchObject({
      source: "saved",
      propertyId: saved._id.toString(),
      snapshotSource: "cache",
      inputs: { purchasePrice: 1_450_000, mortgageAmount: 1_000_000 },
      results: { monthlyMortgagePayment: 5558, score: 27, riskLevel: "medium" },
      calculationVersion: "2.1",
    });
    expect(create.mock.calls[0][0].userId).toBe(user._id);
  });

  it("calls ReefAPI when the cache is older than an hour", async () => {
    const saved = savedProperty({ checkedHoursAgo: 3 });
    vi.spyOn(SavedProperty, "findOne")
      .mockResolvedValueOnce(saved)
      .mockReturnValueOnce(query(saved.toObject()));
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "saved", propertyId: saved._id.toString(), inputs });

    expect(res.status).toBe(201);
    expect(res.body.data.snapshotSource).toBe("live");
    expect(res.body.data.propertySnapshot.price).toBe(7_390_000);
  });

  it("falls back to the saved snapshot when the listing was removed", async () => {
    const saved = savedProperty({ status: "removed", checkedHoursAgo: 48 });
    vi.spyOn(SavedProperty, "findOne")
      .mockResolvedValueOnce(saved)
      .mockReturnValueOnce(query(saved.toObject()));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "saved", propertyId: saved._id.toString(), inputs });

    expect(res.status).toBe(201);
    expect(res.body.data.snapshotSource).toBe("cache");
    expect(res.body.data.propertySnapshot.title).toBe("ארבל 14");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to the saved snapshot when ReefAPI fails", async () => {
    const saved = savedProperty({ checkedHoursAgo: 3 });
    vi.spyOn(SavedProperty, "findOne")
      .mockResolvedValueOnce(saved)
      .mockReturnValueOnce(query(saved.toObject()));
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 500));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "saved", propertyId: saved._id.toString(), inputs });

    expect(res.status).toBe(201);
    expect(res.body.data.snapshotSource).toBe("cache");
  });

  it("another user's saved property returns 404", async () => {
    const findOne = vi.spyOn(SavedProperty, "findOne").mockResolvedValue(null);
    const propertyId = oid().toString();

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "saved", propertyId, inputs });

    expect(res.status).toBe(404);
    expect(findOne.mock.calls[0][0]).toEqual({ _id: propertyId, userId: user._id });
    expect(create).not.toHaveBeenCalled();
  });
});

describe("POST /api/analyses (source: link)", () => {
  it("always calls ReefAPI and sets propertyId to null", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({
        source: "link",
        url: "https://www.yad2.co.il/realestate/item/nqepigtx",
        inputs: { ...inputs, purchasePrice: 1_450_000 },
      });

    expect(res.status).toBe(201);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.body.data).toMatchObject({
      source: "link",
      propertyId: null,
      snapshotSource: "live",
      propertySnapshot: { adId: "nqepigtx", city: "הרצליה" },
    });
  });

  it("a link opened a moment ago is analysed with no second ReefAPI call", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    await request(app).get("/api/properties/yad2/nqepigtx");
    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "link", url: "nqepigtx", inputs: { ...inputs, purchasePrice: 1_450_000 } });

    expect(res.status).toBe(201);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.body.data).toMatchObject({
      source: "link",
      propertyId: null,
      snapshotSource: "cache",
      propertySnapshot: { adId: "nqepigtx", city: "הרצליה" },
    });
  });

  it("returns 404 when the listing does not exist", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 404));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "link", url: "nqepigtx", inputs });

    expect(res.status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  it("returns 400 when equity is above the listing price", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send({ source: "link", url: "nqepigtx", inputs: { ...inputs, equity: 9_000_000 } });

    expect(res.status).toBe(400);
    expect(res.body.details[0].path).toBe("inputs.equity");
  });
});

describe("POST /api/analyses validation", () => {
  it.each([
    ["an unknown source", { source: "manual", inputs }],
    ["saved without propertyId", { source: "saved", inputs }],
    ["link with a non-Yad2 url", { source: "link", url: "https://evil.example/item/abcdefg", inputs }],
    ["a client-sent snapshot", { source: "link", url: "nqepigtx", inputs, propertySnapshot: { price: 1 } }],
    ["client-sent results", { source: "link", url: "nqepigtx", inputs, results: { score: 100 } }],
    ["a missing input", { source: "link", url: "nqepigtx", inputs: { ...inputs, interestRate: undefined } }],
    ["an out-of-range input", { source: "link", url: "nqepigtx", inputs: { ...inputs, mortgageYears: 99 } }],
  ])("rejects %s with 400 (no ReefAPI call)", async (_, body) => {
    const res = await request(app).post("/api/analyses").set("Authorization", auth()).send(body);

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/analyses/:id", () => {
  function existingAnalysis() {
    const analysis = Analysis.hydrate({
      _id: oid(),
      userId: user._id,
      source: "link",
      propertyId: null,
      propertySnapshot: { adId: "nqepigtx", url: sampleListing.url, price: 1_450_000, capturedAt: new Date() },
      snapshotSource: "live",
      inputs: { ...inputs, purchasePrice: 1_450_000, mortgageAmount: 1_000_000 },
      results: {
        grossYield: 3.97, netYield: 3.72, capRate: 3.72, monthlyMortgagePayment: 5558, monthlyCashFlow: -1058,
        annualCashFlow: -12700, loanToValue: 68.97, cashOnCash: -2.82, totalInterest: 667497,
        score: 27, riskLevel: "medium",
      },
      calculationVersion: "2.1",
    });
    analysis.save = vi.fn().mockImplementation(async function () { return this; });
    return analysis;
  }

  it("updates the inputs and recalculates the results", async () => {
    const analysis = existingAnalysis();
    const findOne = vi.spyOn(Analysis, "findOne").mockResolvedValue(analysis);

    const res = await request(app)
      .patch(`/api/analyses/${analysis._id}`)
      .set("Authorization", auth())
      .send({ inputs: { estimatedMonthlyRent: 7000 } });

    expect(res.status).toBe(200);
    expect(findOne.mock.calls[0][0]).toEqual({ _id: analysis._id.toString(), userId: user._id });
    expect(res.body.data.inputs.estimatedMonthlyRent).toBe(7000);
    expect(res.body.data.results.monthlyCashFlow).toBe(7000 - 300 - 5558);
    expect(res.body.data.results.score).toBeGreaterThan(27);
    expect(analysis.save).toHaveBeenCalled();
  });

  it("a change moves the analysis to the top of the history", async () => {
    const analysis = existingAnalysis();
    analysis.lastOpenedAt = new Date(Date.now() - 48 * HOUR);
    vi.spyOn(Analysis, "findOne").mockResolvedValue(analysis);
    const before = Date.now();

    const res = await request(app)
      .patch(`/api/analyses/${analysis._id}`)
      .set("Authorization", auth())
      .send({ inputs: { equity: 500_000 } });

    expect(res.status).toBe(200);
    expect(new Date(res.body.data.lastOpenedAt).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("recalculates the mortgage when the equity changes", async () => {
    const analysis = existingAnalysis();
    vi.spyOn(Analysis, "findOne").mockResolvedValue(analysis);

    const res = await request(app)
      .patch(`/api/analyses/${analysis._id}`)
      .set("Authorization", auth())
      .send({ inputs: { equity: 650_000 } });

    expect(res.body.data.inputs.mortgageAmount).toBe(800_000);
  });

  it("cannot change the property or the results directly", async () => {
    for (const body of [
      { inputs: { equity: 1 }, source: "saved" },
      { inputs: { equity: 1 }, propertySnapshot: { price: 1 } },
      { results: { score: 100 } },
      { inputs: {} },
    ]) {
      const res = await request(app)
        .patch(`/api/analyses/${oid()}`)
        .set("Authorization", auth())
        .send(body);
      expect(res.status).toBe(400);
    }
  });

  it("another user's analysis returns 404", async () => {
    vi.spyOn(Analysis, "findOne").mockResolvedValue(null);

    const res = await request(app)
      .patch(`/api/analyses/${oid()}`)
      .set("Authorization", auth())
      .send({ inputs: { equity: 500_000 } });

    expect(res.status).toBe(404);
  });

  it("returns 409 when the analysis changed concurrently", async () => {
    const analysis = existingAnalysis();
    analysis.save.mockRejectedValue({
      name: "VersionError",
      message: "Stale document",
    });
    vi.spyOn(Analysis, "findOne").mockResolvedValue(analysis);

    const res = await request(app)
      .patch(`/api/analyses/${analysis._id}`)
      .set("Authorization", auth())
      .send({ inputs: { equity: 500_000 } });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("CONFLICT");
  });
});

describe("rent source and estimate", () => {
  const comparables = {
    method: "comparables", amount: 5916, count: 4, neighborhood: "נחלת יהודה", pricePerSqm: 65.73, sizeSqm: 90,
  };
  const cbs = { method: "cbs", amount: 5615, city: "ראשון לציון", roomsGroup: "מעל 3 עד 4", period: "רבעון 3, 2026" };
  const linkBody = (extra) => ({
    source: "link",
    url: "nqepigtx",
    inputs: { ...inputs, purchasePrice: 1_450_000, ...extra },
  });

  function oldAnalysis(extraInputs = {}) {
    const analysis = Analysis.hydrate({
      _id: oid(),
      userId: user._id,
      source: "link",
      propertyId: null,
      propertySnapshot: { adId: "nqepigtx", url: sampleListing.url, price: 1_450_000, capturedAt: new Date() },
      snapshotSource: "live",
      inputs: { ...inputs, purchasePrice: 1_450_000, mortgageAmount: 1_000_000, ...extraInputs },
      results: {
        grossYield: 3.97, netYield: 3.72, monthlyMortgagePayment: 5558, monthlyCashFlow: -1058,
        annualCashFlow: -12700, loanToValue: 68.97, cashOnCash: -2.82, totalInterest: 667497,
        score: 42, riskLevel: "medium",
      },
      calculationVersion: "1.0",
    });
    analysis.save = vi.fn().mockImplementation(async function () { return this; });
    return analysis;
  }

  it("keeps the user's amount and the estimate next to it; the results use the amount", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    const res = await request(app)
      .post("/api/analyses")
      .set("Authorization", auth())
      .send(linkBody({ estimatedMonthlyRent: 6000, rentSource: "user", rentEstimate: comparables }));

    expect(res.status).toBe(201);
    expect(res.body.data.inputs).toMatchObject({ estimatedMonthlyRent: 6000, rentSource: "user", rentEstimate: comparables });
    expect(res.body.data.results.monthlyCashFlow).toBe(6000 - 300 - 5558);
  });

  it("accepts every estimate method, and no estimate at all", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));
    for (const rentEstimate of [
      cbs,
      { method: "yield", amount: 2630, price: 1_200_000, yieldPercent: 2.63, district: "צפון", period: "רבעון 3, 2026" },
      { method: "national", amount: 2690, price: 1_200_000, yieldPercent: 2.69, district: null, period: "רבעון 3, 2026" },
      null,
    ]) {
      const res = await request(app)
        .post("/api/analyses")
        .set("Authorization", auth())
        .send(linkBody({ rentSource: "estimate", rentEstimate }));
      expect(res.status).toBe(201);
      expect(res.body.data.inputs.rentEstimate).toEqual(rentEstimate);
    }
  });

  it("an analysis without them is saved as before", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    const res = await request(app).post("/api/analyses").set("Authorization", auth()).send(linkBody());

    expect(res.status).toBe(201);
    expect(res.body.data.inputs).not.toHaveProperty("rentSource");
    expect(res.body.data.inputs).not.toHaveProperty("rentEstimate");
  });

  it.each([
    ["an unknown rent source", { rentSource: "mine" }],
    ["an unknown method", { rentEstimate: { ...cbs, method: "guess" } }],
    ["fewer than 3 similar rentals", { rentEstimate: { ...comparables, count: 2 } }],
    ["a detail of another method", { rentEstimate: { ...cbs, neighborhood: "נחלת יהודה" } }],
    ["a missing detail", { rentEstimate: { method: "cbs", amount: 5615 } }],
    ["a district on the national yield", {
      rentEstimate: { method: "national", amount: 2690, price: 1_200_000, yieldPercent: 2.69, district: "צפון", period: "רבעון 3, 2026" },
    }],
  ])("rejects %s with 400", async (_, extra) => {
    const res = await request(app).post("/api/analyses").set("Authorization", auth()).send(linkBody(extra));

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("PATCH changes them, and keeps them when other inputs change", async () => {
    const analysis = oldAnalysis({ rentSource: "user", rentEstimate: comparables, estimatedMonthlyRent: 6000 });
    vi.spyOn(Analysis, "findOne").mockResolvedValue(analysis);

    let res = await request(app)
      .patch(`/api/analyses/${analysis._id}`)
      .set("Authorization", auth())
      .send({ inputs: { equity: 500_000 } });
    expect(res.status).toBe(200);
    expect(res.body.data.inputs).toMatchObject({ rentSource: "user", rentEstimate: comparables, estimatedMonthlyRent: 6000 });

    const other = oldAnalysis({ rentSource: "user", rentEstimate: comparables, estimatedMonthlyRent: 6000 });
    vi.spyOn(Analysis, "findOne").mockResolvedValue(other);

    res = await request(app)
      .patch(`/api/analyses/${other._id}`)
      .set("Authorization", auth())
      .send({ inputs: { estimatedMonthlyRent: 5615, rentSource: "estimate", rentEstimate: cbs } });
    expect(res.status).toBe(200);
    expect(res.body.data.inputs).toMatchObject({ estimatedMonthlyRent: 5615, rentSource: "estimate", rentEstimate: cbs });
    expect(res.body.data.results.monthlyCashFlow).toBe(5615 - 300 - 5558);
  });

  it("PATCH of an analysis saved before them leaves them missing", async () => {
    const analysis = oldAnalysis();
    vi.spyOn(Analysis, "findOne").mockResolvedValue(analysis);

    const res = await request(app)
      .patch(`/api/analyses/${analysis._id}`)
      .set("Authorization", auth())
      .send({ inputs: { equity: 500_000 } });

    expect(res.status).toBe(200);
    expect(res.body.data.inputs).not.toHaveProperty("rentSource");
    expect(res.body.data.inputs).not.toHaveProperty("rentEstimate");
  });
});

describe("GET / DELETE", () => {
  it("rejects list, get, update and delete without authentication", async () => {
    const id = oid().toString();

    const list = await request(app).get("/api/analyses");
    const get = await request(app).get(`/api/analyses/${id}`);
    const update = await request(app)
      .patch(`/api/analyses/${id}`)
      .send({ inputs: { equity: 500_000 } });
    const remove = await request(app).delete(`/api/analyses/${id}`);

    expect(list.status).toBe(401);
    expect(get.status).toBe(401);
    expect(update.status).toBe(401);
    expect(remove.status).toBe(401);
  });

  it("lists only the user's analyses, optionally of one property", async () => {
    const find = vi.spyOn(Analysis, "find").mockReturnValue(query([]));
    vi.spyOn(Analysis, "countDocuments").mockResolvedValue(0);
    const propertyId = oid().toString();

    const res = await request(app)
      .get(`/api/analyses?propertyId=${propertyId}&page=2&limit=5`)
      .set("Authorization", auth());

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 2, limit: 5, total: 0 });
    expect(find.mock.calls[0][0]).toEqual({ userId: user._id, propertyId });
  });

  it("lists the analysis opened (or changed) last first", async () => {
    const sort = vi.fn();
    const q = query([]);
    q.sort = (order) => { sort(order); return q; };
    vi.spyOn(Analysis, "find").mockReturnValue(q);
    vi.spyOn(Analysis, "countDocuments").mockResolvedValue(0);

    await request(app).get("/api/analyses").set("Authorization", auth());

    expect(sort).toHaveBeenCalledWith({ lastOpenedAt: -1, updatedAt: -1, _id: -1 });
  });

  it("opening an analysis moves it to the top and changes nothing in it", async () => {
    const id = oid();
    const opened = Analysis.hydrate({ _id: id, userId: user._id, lastOpenedAt: new Date() });
    const update = vi.spyOn(Analysis, "findOneAndUpdate").mockResolvedValue(opened);

    const res = await request(app)
      .post(`/api/analyses/${id}/open`)
      .set("Authorization", auth());

    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(id.toString());
    const [filter, change, options] = update.mock.calls[0];
    expect(filter).toEqual({ _id: id.toString(), userId: user._id });
    expect(Object.keys(change.$set)).toEqual(["lastOpenedAt"]);
    expect(change.$set.lastOpenedAt).toBeInstanceOf(Date);
    expect(options).toMatchObject({ new: true, timestamps: false });
  });

  it("opening is scoped to the user and needs authentication", async () => {
    vi.spyOn(Analysis, "findOneAndUpdate").mockResolvedValue(null);
    const id = oid().toString();

    const anonymous = await request(app).post(`/api/analyses/${id}/open`);
    const other = await request(app)
      .post(`/api/analyses/${id}/open`)
      .set("Authorization", auth());
    const invalid = await request(app)
      .post("/api/analyses/not-an-id/open")
      .set("Authorization", auth());

    expect(anonymous.status).toBe(401);
    expect(other.status).toBe(404);
    expect(invalid.status).toBe(400);
  });

  it("DELETE is scoped to the user", async () => {
    const remove = vi.spyOn(Analysis, "findOneAndDelete").mockResolvedValue(null);
    const id = oid().toString();

    const res = await request(app).delete(`/api/analyses/${id}`).set("Authorization", auth());

    expect(res.status).toBe(404);
    expect(remove.mock.calls[0][0]).toEqual({ _id: id, userId: user._id });
  });
});

describe("POST /api/finance/calculate", () => {
  it("returns results without saving", async () => {
    const res = await request(app)
      .post("/api/finance/calculate")
      .send({ ...inputs, purchasePrice: 1_450_000, mortgageAmount: 1_000_000 });

    expect(res.status).toBe(200);
    expect(res.body.data.results).toMatchObject({ monthlyMortgagePayment: 5558, score: 27, riskLevel: "medium" });
    expect(create).not.toHaveBeenCalled();
  });

  it("requires a purchase price", async () => {
    const res = await request(app).post("/api/finance/calculate").send(inputs);
    expect(res.status).toBe(400);
  });
});
