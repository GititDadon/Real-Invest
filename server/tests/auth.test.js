// Auth + user routes. The real User model is used, but its database calls
// are mocked: no MongoDB needed.
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ connected: true }));
vi.mock("../config/db.js", () => ({
  isDbConnected: () => db.connected,
  connectDB: vi.fn(),
  disconnectDB: vi.fn(),
}));

const { default: app } = await import("../app.js");
const { env } = await import("../config/env.js");
const { User } = await import("../models/User.js");
const { signToken, verifyToken } = await import("../services/auth.service.js");

const PASSWORD = "secret123";

async function makeUser(overrides = {}) {
  return User.hydrate({
    _id: new mongoose.Types.ObjectId(),
    fullName: "משקיע לדוגמה",
    email: "investor@example.com",
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    authProvider: "local",
    role: "user",
    investorProfile: { preferredCities: [] },
    ...overrides,
  });
}

/** Mocks the token lookup of authenticate() to return this user. */
function signIn(user) {
  vi.spyOn(User, "findById").mockResolvedValue(user);
  return `Bearer ${signToken(user)}`;
}

beforeEach(() => {
  db.connected = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/auth/register", () => {
  const body = { fullName: "משקיע חדש", email: " New@Example.com ", password: PASSWORD };

  it("creates the user with a hashed password and returns a token", async () => {
    vi.spyOn(User, "exists").mockResolvedValue(null);
    const create = vi
      .spyOn(User, "create")
      .mockImplementation(async (data) => new User(data));

    const res = await request(app).post("/api/auth/register").send(body);

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ fullName: "משקיע חדש", email: "new@example.com", role: "user" });
    expect(res.body.data.user).not.toHaveProperty("passwordHash");

    const saved = create.mock.calls[0][0];
    expect(saved.passwordHash).not.toBe(PASSWORD);
    expect(await bcrypt.compare(PASSWORD, saved.passwordHash)).toBe(true);

    const payload = verifyToken(res.body.data.token);
    expect(payload.sub).toBe(res.body.data.user._id);
  });

  it("returns 409 when the email is already registered", async () => {
    vi.spyOn(User, "exists").mockResolvedValue({ _id: new mongoose.Types.ObjectId() });

    const res = await request(app).post("/api/auth/register").send(body);

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Email is already registered");
  });

  it.each([
    ["a password without a digit", { password: "onlyletters" }],
    ["a short password", { password: "ab1" }],
    ["an invalid email", { email: "not-an-email" }],
    ["an extra field (role)", { role: "admin" }],
  ])("rejects %s with 400", async (_, change) => {
    const exists = vi.spyOn(User, "exists");

    const res = await request(app).post("/api/auth/register").send({ ...body, ...change });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(exists).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/login", () => {
  function mockFindOne(user) {
    vi.spyOn(User, "findOne").mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    });
  }

  it("returns the user and a token for the right password", async () => {
    const user = await makeUser();
    user.save = vi.fn().mockResolvedValue(user);
    mockFindOne(user);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "Investor@Example.com", password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.user).not.toHaveProperty("passwordHash");
    expect(verifyToken(res.body.data.token).sub).toBe(user._id.toString());
    expect(user.save).toHaveBeenCalled(); // lastLoginAt
  });

  it("gives the same 401 for a wrong password and an unknown email", async () => {
    mockFindOne(await makeUser());
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "investor@example.com", password: "wrong-pass1" });

    mockFindOne(null);
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });
});

describe("authenticate", () => {
  it.each([
    ["no Authorization header", undefined],
    ["a header without a token", "Bearer"],
    ["another scheme", "Basic abc"],
  ])("returns 401 for %s", async (_, header) => {
    const req = request(app).get("/api/users/me");
    if (header) req.set("Authorization", header);

    const res = await req;

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHORIZED");
  });

  it("returns 401 for a forged token", async () => {
    const forged = jwt.sign({}, "not-the-real-secret-not-the-real-secret", {
      subject: new mongoose.Types.ObjectId().toString(),
    });

    const res = await request(app).get("/api/users/me").set("Authorization", `Bearer ${forged}`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_TOKEN");
  });

  it("returns 401 for an expired token", async () => {
    const expired = jwt.sign({}, env.JWT_SECRET, {
      subject: new mongoose.Types.ObjectId().toString(),
      expiresIn: -10,
    });

    const res = await request(app).get("/api/users/me").set("Authorization", `Bearer ${expired}`);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("TOKEN_EXPIRED");
  });

  it("returns 401 when the user was deleted", async () => {
    const user = await makeUser();
    const token = signIn(user);
    User.findById.mockResolvedValue(null);

    const res = await request(app).get("/api/users/me").set("Authorization", token);

    expect(res.status).toBe(401);
  });

  it("returns 503 when the database is down", async () => {
    db.connected = false;

    const res = await request(app).get("/api/users/me");

    expect(res.status).toBe(503);
  });
});

describe("/api/users/me", () => {
  it("GET returns the signed-in user without the password hash", async () => {
    const user = await makeUser();

    const res = await request(app).get("/api/users/me").set("Authorization", signIn(user));

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe("investor@example.com");
    expect(res.body.data.user).not.toHaveProperty("passwordHash");
  });

  it("PATCH updates the name of the signed-in user only", async () => {
    const user = await makeUser();
    const update = vi
      .spyOn(User, "findByIdAndUpdate")
      .mockImplementation(async (id, change) => user.set(change.$set));

    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", signIn(user))
      .send({ fullName: "שם חדש" });

    expect(res.status).toBe(200);
    expect(res.body.data.user.fullName).toBe("שם חדש");
    expect(update.mock.calls[0][0]).toEqual(user._id);
  });

  it("PATCH cannot change email or role", async () => {
    const user = await makeUser();

    const res = await request(app)
      .patch("/api/users/me")
      .set("Authorization", signIn(user))
      .send({ fullName: "שם", role: "admin" });

    expect(res.status).toBe(400);
  });
});

describe("PUT /api/users/me/investor-profile", () => {
  const profile = {
    budget: 1500000,
    equity: 450000,
    monthlyIncome: 18000,
    monthlyExpenses: 8500,
    investmentGoal: "rental_income",
    riskTolerance: "medium",
    investmentYears: 10,
    preferredCities: ["אשקלון", "באר שבע", "אשקלון"],
  };

  it("saves the profile (duplicate cities removed)", async () => {
    const user = await makeUser();
    const update = vi
      .spyOn(User, "findOneAndUpdate")
      .mockImplementation(async (id, change) => user.set(change.$set));

    const res = await request(app)
      .put("/api/users/me/investor-profile")
      .set("Authorization", signIn(user))
      .send(profile);

    expect(res.status).toBe(200);
    expect(res.body.data.user.investorProfile.preferredCities).toEqual(["אשקלון", "באר שבע"]);
    expect(update.mock.calls[0][2]).toMatchObject({ runValidators: true });
  });

  it.each([
    ["equity greater than the budget", { equity: 2000000 }],
    ["too many years", { investmentYears: 51 }],
    ["amount above limit", { budget: 1000000001 }],
    ["an unknown risk level", { riskTolerance: "minmum" }],
    ["a negative amount", { monthlyIncome: -1 }],
    ["five cities", { preferredCities: ["א","ב","ג","ד","ה"] }],
    ["an unknown field", { userId: "someone-else" }],
  ])("rejects %s with 400", async (_, change) => {
    const user = await makeUser();

    const res = await request(app)
      .put("/api/users/me/investor-profile")
      .set("Authorization", signIn(user))
      .send({ ...profile, ...change });

    expect(res.status).toBe(400);
  });
});

describe('partial profile saves', () => {
  it('keeps unsubmitted fields and distinguishes zero from a cleared amount', async () => {
    const user = await makeUser()
    user.set('investorProfile.budget', 900000)
    const update = vi.spyOn(User, 'findOneAndUpdate').mockImplementation(async (_, change) => user.set(change.$set))
    const patch = { equity: 0, monthlyIncome: null, monthlyExpenses: 0, investmentYears: 50 }
    const res = await request(app).put('/api/users/me/investor-profile').set('Authorization', signIn(user)).send(patch)
    expect(res.status).toBe(200)
    expect(res.body.data.user.investorProfile).toMatchObject({ ...patch, budget: 900000 })
    const [where, change] = update.mock.calls[0]
    expect(where._id).toEqual(user._id)
    expect(where.$or).toContainEqual({'investorProfile.budget':{$gte:0}})
    expect(change.$set).not.toHaveProperty('investorProfile.budget')
    expect(change.$set).not.toHaveProperty('investorProfile')
  })
  it('checks a changed budget atomically against saved equity', async () => {
    const user = await makeUser()
    const update = vi.spyOn(User, 'findOneAndUpdate').mockResolvedValue(null)
    await request(app).put('/api/users/me/investor-profile').set('Authorization', signIn(user)).send({budget:1000}).expect(409)
    expect(update.mock.calls[0][0].$or).toContainEqual({'investorProfile.equity':{$lte:1000}})
  })
})

it("rejects identity and privilege injection before any write", async () => {
  const user = await makeUser();
  const auth = signIn(user);
  const update = vi.spyOn(User, "findOneAndUpdate").mockResolvedValue(null);
  for (const field of ["_id", "role", "authProvider", "googleId", "passwordHash", "email", "$set"]) {
    await request(app).put("/api/users/me/investor-profile")
      .set("Authorization", auth).send({ equity: 0, [field]: "other" }).expect(400);
  }
  expect(update).not.toHaveBeenCalled();
  await request(app).get("/api/users/me").expect(401);
  await request(app).post("/api/auth/google").send({ credential: "invalid", role: "admin" }).expect(400);
});
