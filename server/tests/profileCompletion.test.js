import { afterEach, expect, it, vi } from "vitest";
import { generateKeyPair, SignJWT } from "jose";
import { googleLogin } from "../services/google.service.js";
import { getCities } from "../services/cities.service.js";
import { User } from "../models/User.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("checks signatures, issuer, audience, expiry and email before database access", async () => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "test-client");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const token = (changes = {}) => new SignJWT({
    sub: "google-user", email: "Test@Example.com", email_verified: true,
    aud: "test-client", iss: "https://accounts.google.com", name: "Test User",
    exp: Math.floor(Date.now() / 1000) + 120, ...changes,
  }).setProtectedHeader({ alg: "RS256" }).setIssuedAt().sign(privateKey);
  const find = vi.spyOn(User, "findOne").mockResolvedValue(null);
  const exists = vi.spyOn(User, "exists").mockResolvedValue(null);
  const create = vi.spyOn(User, "create").mockImplementation(async fields => new User(fields));
  for (const bad of [{ email_verified: false }, { iss: "other" }, { aud: "other" }, { exp: 1 }, { azp: "other" }]) {
    await expect(googleLogin(await token(bad), publicKey)).rejects.toMatchObject({ statusCode: 401 });
  }
  const credential = await token();
  await expect(googleLogin(credential, (await generateKeyPair("RS256")).publicKey)).rejects.toMatchObject({ statusCode: 401 });
  expect(find).not.toHaveBeenCalled();
  const { user } = await googleLogin(credential, publicKey);
  expect(user.email).toBe("test@example.com");
  expect(user.authProvider).toBe("google");
  expect(user.toJSON()).not.toHaveProperty("googleId");
  exists.mockResolvedValue({ _id: "other" });
  await expect(googleLogin(credential, publicKey)).rejects.toMatchObject({ statusCode: 409 });
  find.mockResolvedValue(user);
  vi.spyOn(user, "save").mockResolvedValue(user);
  expect((await googleLogin(credential, publicKey)).user).toBe(user);
  expect(create).toHaveBeenCalledTimes(1);
});

it("coalesces city requests, backs off, and retains the last good list", async () => {
  vi.useFakeTimers();
  const fetchMock = vi.fn().mockRejectedValue(Error("offline"));
  vi.stubGlobal("fetch", fetchMock);
  await expect(getCities()).rejects.toMatchObject({ statusCode: 503 });
  await expect(getCities()).rejects.toMatchObject({ statusCode: 503 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(31000);
  const row = { שם_ישוב: " חיפה ", שם_נפה: "חיפה" };
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({
    success: true, result: { records: [row, row], total: 2 },
  }) });
  const [data] = await Promise.all([getCities(), getCities()]);
  expect(data).toEqual({ stale: false, regions: [{ name: "חיפה", cities: ["חיפה"] }] });
  expect(await getCities()).toEqual(data);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(86400001);
  expect(await getCities()).toEqual({ ...data, stale: true });
});
