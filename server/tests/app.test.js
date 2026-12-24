import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../app.js";

describe("GET /", () => {
  it("returns a successful API status response", async () => {
    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, message: "RealVest API is running" });
  });
});
