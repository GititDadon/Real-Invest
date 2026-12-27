// Saved properties + the cache rules (listingSync).
// fetch (ReefAPI) and the model's database calls are mocked:
// no credits and no MongoDB used.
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
const { SavedProperty } = await import("../models/SavedProperty.js");
const { User } = await import("../models/User.js");
const { signToken } = await import("../services/auth.service.js");
const sync = await import("../services/listingSync.service.js");
const { ListingNotFoundError, ReefApiError } = await import(
  "../integrations/reefApi/reef.errors.js"
);

const sampleListing = JSON.parse(
  readFileSync(new URL("../data/properties.json", import.meta.url), "utf8")
).properties[0];

const HOUR = 60 * 60 * 1000;
const oid = () => new mongoose.Types.ObjectId();

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
const listingFound = () => jsonResponse({ ok: true, data: { listing: sampleListing } });
const listingGone = () => jsonResponse({ ok: false }, 404);

/** A chainable Mongoose query mock that resolves to `result`. */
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

function savedDoc({ userId = oid(), status = "active", checkedHoursAgo = 1 } = {}) {
  return {
    _id: oid(),
    userId,
    adId: "nqepigtx",
    url: sampleListing.url,
    snapshot: { adId: "nqepigtx", url: sampleListing.url, price: 7000000 },
    priceAtSave: 7000000,
    availability: {
      status,
      lastCheckedAt:
        checkedHoursAgo === null ? null : new Date(Date.now() - checkedHoursAgo * HOUR),
    },
  };
}

let fetchMock;
let updateMany;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  updateMany = vi.spyOn(SavedProperty, "updateMany").mockResolvedValue({});
  // Below the limit of saved properties unless a test says otherwise
  vi.spyOn(SavedProperty, "countDocuments").mockResolvedValue(0);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("isStale", () => {
  it("follows the 24h TTL and never re-checks removed listings", () => {
    expect(sync.isStale(savedDoc({ checkedHoursAgo: null }))).toBe(true);
    expect(sync.isStale(savedDoc({ checkedHoursAgo: 1 }))).toBe(false);
    expect(sync.isStale(savedDoc({ checkedHoursAgo: 25 }))).toBe(true);
    expect(sync.isStale(savedDoc({ status: "removed", checkedHoursAgo: 500 }))).toBe(false);
  });
});

describe("checkListing", () => {
  it("active: refreshes the snapshot of every user who saved the listing", async () => {
    fetchMock.mockResolvedValue(listingFound());

    const result = await sync.checkListing("nqepigtx");

    expect(result.status).toBe("active");
    const [filter, update] = updateMany.mock.calls[0];
    expect(filter).toEqual({ adId: "nqepigtx" }); // all users, not one
    expect(update.$set["availability.status"]).toBe("active");
    expect(update.$set.snapshot).toMatchObject({ adId: "nqepigtx", price: 7390000 });
    expect(update.$set).not.toHaveProperty("priceAtSave");
  });

  it("removed: marks it removed and keeps the snapshot", async () => {
    fetchMock.mockResolvedValue(listingGone());

    const result = await sync.checkListing("nqepigtx");

    expect(result.status).toBe("removed");
    const [, update] = updateMany.mock.calls[0];
    expect(update.$set["availability.status"]).toBe("removed");
    expect(update.$set["availability.removedAt"]).toBeInstanceOf(Date);
    expect(update.$set).not.toHaveProperty("snapshot");
  });

  it("ReefAPI failure: changes nothing", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 500));

    const result = await sync.checkListing("nqepigtx");

    expect(result.status).toBe("failed");
    expect(result.error).toBeInstanceOf(ReefApiError);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("parallel checks of the same listing share one ReefAPI call", async () => {
    fetchMock.mockImplementation(async () => listingFound());

    await Promise.all([
      sync.checkListing("nqepigtx"),
      sync.checkListing("nqepigtx"),
      sync.checkListing("nqepigtx"),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("refreshStaleForUser", () => {
  it("checks at most MAX_REFRESH_PER_REQUEST and reports the rest as pending", async () => {
    const stale = Array.from({ length: 5 }, (_, i) => ({ adId: `stale${i}abc` }));
    const find = vi.spyOn(SavedProperty, "find").mockReturnValue(query(stale));
    vi.spyOn(SavedProperty, "countDocuments").mockResolvedValue(7);
    fetchMock.mockImplementation(async () => listingFound());

    const userId = oid();
    const result = await sync.refreshStaleForUser(userId);

    expect(result).toEqual({ checked: 5, failed: 0, pending: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(5);
    const filter = find.mock.calls[0][0];
    expect(filter.userId).toBe(userId);
    expect(filter["availability.status"]).toEqual({ $ne: "removed" });
  });

  it("spends nothing when everything is fresh", async () => {
    vi.spyOn(SavedProperty, "find").mockReturnValue(query([]));
    vi.spyOn(SavedProperty, "countDocuments").mockResolvedValue(0);

    expect(await sync.refreshStaleForUser(oid())).toEqual({ checked: 0, failed: 0, pending: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("getListingSnapshot", () => {
  it("uses another user's fresh copy without calling ReefAPI", async () => {
    const fresh = savedDoc({ checkedHoursAgo: 2 });
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query(fresh));

    const result = await sync.getListingSnapshot("nqepigtx");

    expect(result.source).toBe("cache");
    expect(result.snapshot).toEqual(fresh.snapshot);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a removed listing is not checked again", async () => {
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(
      query(savedDoc({ status: "removed", checkedHoursAgo: 100 }))
    );

    await expect(sync.getListingSnapshot("nqepigtx")).rejects.toBeInstanceOf(ListingNotFoundError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["the cached copy is stale", savedDoc({ checkedHoursAgo: 30 })],
    ["nobody saved it yet", null],
  ])("calls ReefAPI when %s", async (_, cached) => {
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query(cached));
    fetchMock.mockResolvedValue(listingFound());

    const result = await sync.getListingSnapshot("nqepigtx");

    expect(result.source).toBe("live");
    expect(result.snapshot.price).toBe(7390000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("respects a shorter max age (used by analyses)", async () => {
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query(savedDoc({ checkedHoursAgo: 2 })));
    fetchMock.mockResolvedValue(listingFound());

    const result = await sync.getListingSnapshot("nqepigtx", 1 * HOUR);

    expect(result.source).toBe("live");
  });
});

describe("/api/saved-properties", () => {
  const user = User.hydrate({ _id: oid(), fullName: "משקיע", email: "a@example.com", role: "user" });
  const auth = () => {
    vi.spyOn(User, "findById").mockResolvedValue(user);
    return `Bearer ${signToken(user)}`;
  };

  it("requires sign-in", async () => {
    const res = await request(app).get("/api/saved-properties");
    expect(res.status).toBe(401);
  });

  it("POST saves a Yad2 link with a snapshot and the price at save", async () => {
    vi.spyOn(SavedProperty, "findOne")
      .mockReturnValueOnce(query(null)) // not saved by this user
      .mockReturnValueOnce(query(null)); // nobody has a cached copy
    const create = vi
      .spyOn(SavedProperty, "create")
      .mockImplementation(async (data) => new SavedProperty(data));
    fetchMock.mockResolvedValue(listingFound());

    const res = await request(app)
      .post("/api/saved-properties")
      .set("Authorization", auth())
      .send({ url: "https://www.yad2.co.il/realestate/item/NQEPIGTX", note: "לבדוק חניה" });

    expect(res.status).toBe(201);
    const saved = create.mock.calls[0][0];
    expect(saved).toMatchObject({
      userId: user._id,
      adId: "nqepigtx",
      priceAtSave: 7390000,
      note: "לבדוק חניה",
      availability: { status: "active" },
    });
    expect(res.body.data.snapshot.city).toBe("הרצליה");
  });

  it("POST returns 409 when the user already saved the listing (no ReefAPI call)", async () => {
    const existingId = oid();
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query({ _id: existingId }));

    const res = await request(app)
      .post("/api/saved-properties")
      .set("Authorization", auth())
      .send({ url: "nqepigtx" });

    expect(res.status).toBe(409);
    expect(res.body.details.savedPropertyId).toBe(existingId.toString());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("POST returns 409 SAVED_LIMIT_REACHED at 50 saved properties (no ReefAPI call)", async () => {
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query(null)); // a new listing
    const count = vi.spyOn(SavedProperty, "countDocuments").mockResolvedValue(50);
    const create = vi.spyOn(SavedProperty, "create");

    const res = await request(app)
      .post("/api/saved-properties")
      .set("Authorization", auth())
      .send({ url: "nqepigtx" });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe("SAVED_LIMIT_REACHED");
    expect(res.body.details.limit).toBe(50);
    // A listing removed from Yad2 does not take a place
    expect(count).toHaveBeenCalledWith({
      userId: user._id,
      "availability.status": { $ne: "removed" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("POST still saves with 49 saved properties", async () => {
    vi.spyOn(SavedProperty, "findOne")
      .mockReturnValueOnce(query(null)) // not saved by this user
      .mockReturnValueOnce(query(null)); // nobody has a cached copy
    vi.spyOn(SavedProperty, "countDocuments").mockResolvedValue(49);
    vi.spyOn(SavedProperty, "create").mockImplementation(async (data) => new SavedProperty(data));
    fetchMock.mockResolvedValue(listingFound());

    const res = await request(app)
      .post("/api/saved-properties")
      .set("Authorization", auth())
      .send({ url: "nqepigtx" });

    expect(res.status).toBe(201);
  });

  it("POST returns 404 and saves nothing when the listing does not exist", async () => {
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query(null));
    const create = vi.spyOn(SavedProperty, "create");
    fetchMock.mockResolvedValue(listingGone());

    const res = await request(app)
      .post("/api/saved-properties")
      .set("Authorization", auth())
      .send({ url: "nqepigtx" });

    expect(res.status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  it("POST of a hidden listing (removed from Yad2) returns 404, not 409, and keeps it", async () => {
    const removed = savedDoc({ userId: user._id, status: "removed", checkedHoursAgo: 48 });
    vi.spyOn(SavedProperty, "findOne").mockReturnValue(query(removed));
    const create = vi.spyOn(SavedProperty, "create");
    const deleteOne = vi.spyOn(SavedProperty, "deleteOne");

    const res = await request(app)
      .post("/api/saved-properties")
      .set("Authorization", auth())
      .send({ url: "nqepigtx" });

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(deleteOne).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("GET leaves out listings removed from Yad2, in the items and in the total", async () => {
    const find = vi.spyOn(SavedProperty, "find").mockReturnValue(query([]));
    const count = vi.spyOn(SavedProperty, "countDocuments").mockResolvedValue(0);

    const res = await request(app).get("/api/saved-properties").set("Authorization", auth());

    expect(res.status).toBe(200);
    const visible = { userId: user._id, "availability.status": { $ne: "removed" } };
    expect(find).toHaveBeenCalledWith(visible);
    expect(count).toHaveBeenCalledWith(visible);
  });

  it.each([
    ["a non-Yad2 link", { url: "https://evil.example/realestate/item/nqepigtx" }],
    ["a missing url", {}],
    ["an extra field (userId)", { url: "nqepigtx", userId: "someone-else" }],
  ])("POST rejects %s with 400", async (_, body) => {
    const res = await request(app).post("/api/saved-properties").set("Authorization", auth()).send(body);
    expect(res.status).toBe(400);
  });

  it("GET /:id of another user's property returns 404", async () => {
    const findOne = vi.spyOn(SavedProperty, "findOne").mockResolvedValue(null);
    const id = oid().toString();

    const res = await request(app).get(`/api/saved-properties/${id}`).set("Authorization", auth());

    expect(res.status).toBe(404);
    expect(findOne.mock.calls[0][0]).toEqual({ _id: id, userId: user._id });
  });

  it("GET /:id with an invalid id returns 400", async () => {
    const res = await request(app).get("/api/saved-properties/not-an-id").set("Authorization", auth());
    expect(res.status).toBe(400);
  });

  it("PATCH changes only the note, scoped to the user", async () => {
    const update = vi
      .spyOn(SavedProperty, "findOneAndUpdate")
      .mockImplementation(async (filter, change) => new SavedProperty({ ...savedDoc(), ...change.$set }));
    const id = oid().toString();

    const res = await request(app)
      .patch(`/api/saved-properties/${id}`)
      .set("Authorization", auth())
      .send({ note: "הערה חדשה" });

    expect(res.status).toBe(200);
    expect(update.mock.calls[0][0]).toEqual({ _id: id, userId: user._id });
    expect(update.mock.calls[0][1]).toEqual({ $set: { note: "הערה חדשה" } });
  });

  it("PATCH cannot change the snapshot or availability", async () => {
    const res = await request(app)
      .patch(`/api/saved-properties/${oid()}`)
      .set("Authorization", auth())
      .send({ note: "x", availability: { status: "active" } });
    expect(res.status).toBe(400);
  });

  it("DELETE is scoped to the user", async () => {
    const remove = vi.spyOn(SavedProperty, "findOneAndDelete").mockResolvedValue(null);
    const id = oid().toString();

    const res = await request(app).delete(`/api/saved-properties/${id}`).set("Authorization", auth());

    expect(res.status).toBe(404);
    expect(remove.mock.calls[0][0]).toEqual({ _id: id, userId: user._id });
  });
});
