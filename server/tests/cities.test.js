// The list of localities (data.gov.il) and GET /api/cities.
// fetch is mocked in every test: no real call to data.gov.il.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../app.js";
import { LOCALITIES_RESOURCE_ID } from "../integrations/dataGov/localities.client.js";
import { clearCityCache, toRegions } from "../services/city.service.js";

const row = (name, district) => ({ "שם_ישוב": name, "סמל_נפה": district });

function page(records, total = records.length) {
  return new Response(
    JSON.stringify({ success: true, result: { records, total } }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

const DAY = 24 * 60 * 60 * 1000;
let fetchMock;

beforeEach(() => {
  clearCityCache();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("toRegions", () => {
  it("groups the localities by district, in order, names sorted", () => {
    const regions = toRegions([
      row("רחובות", 44),
      row("חיפה", 31),
      row("תל אביב - יפו", 51),
      row("אור יהודה", 51),
      row("ראש העין", 43),
    ]);

    expect(regions).toEqual([
      { name: "מחוז תל אביב", cities: ["אור יהודה", "תל אביב - יפו"] },
      { name: "מחוז המרכז", cities: ["ראש העין", "רחובות"] },
      { name: "מחוז חיפה", cities: ["חיפה"] },
    ]);
  });

  it("cleans the names and keeps each one once", () => {
    const regions = toRegions([
      row("  כפר  סבא ", 42),
      row("כפר סבא", 42),
      row("", 42),
      row(null, 42),
    ]);

    expect(regions).toEqual([{ name: "מחוז המרכז", cities: ["כפר סבא"] }]);
  });

  it("lists a locality with an unknown district at the end", () => {
    const regions = toRegions([row("יישוב חדש", 99), row("אילת", 62)]);

    expect(regions.map((region) => region.name)).toEqual([
      "מחוז הדרום",
      "יישובים נוספים",
    ]);
  });
});

describe("GET /api/cities", () => {
  it("returns every locality by district", async () => {
    fetchMock.mockResolvedValueOnce(
      page([row("ירושלים", 11), row("בית שמש", 11), row("נהריה", 24)])
    );

    const res = await request(app).get("/api/cities");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      regions: [
        { name: "מחוז ירושלים", cities: ["בית שמש", "ירושלים"] },
        { name: "מחוז הצפון", cities: ["נהריה"] },
      ],
    });
    expect(res.headers["cache-control"]).toBe("public, max-age=3600");
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe(
      "https://data.gov.il/api/3/action/datastore_search"
    );
    expect(url.searchParams.get("resource_id")).toBe(LOCALITIES_RESOURCE_ID);
  });

  it("loads the rest of a longer list by offset", async () => {
    fetchMock
      .mockResolvedValueOnce(page([row("עכו", 24), row("צפת", 21)], 3))
      .mockResolvedValueOnce(page([row("טבריה", 22)], 3));

    const res = await request(app).get("/api/cities");

    expect(res.body.regions[0].cities).toEqual(["טבריה", "עכו", "צפת"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("offset")).toBe("2");
  });

  it("answers from memory for a day", async () => {
    fetchMock.mockImplementation(async () => page([row("אשדוד", 61)]));

    await request(app).get("/api/cities");
    const res = await request(app).get("/api/cities");

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks again after a day", async () => {
    fetchMock
      .mockResolvedValueOnce(page([row("אשדוד", 61)]))
      .mockResolvedValueOnce(page([row("אשקלון", 61)]));
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);
    await request(app).get("/api/cities");

    Date.now.mockReturnValue(now + DAY + 1);
    const res = await request(app).get("/api/cities");

    expect(res.body.regions[0].cities).toEqual(["אשקלון"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the list from before when a refresh fails, and waits before trying again", async () => {
    fetchMock
      .mockResolvedValueOnce(page([row("אשדוד", 61)]))
      .mockRejectedValueOnce(new Error("network down"));
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now);
    await request(app).get("/api/cities");

    Date.now.mockReturnValue(now + DAY + 1);
    const res = await request(app).get("/api/cities");
    const again = await request(app).get("/api/cities");

    expect(res.status).toBe(200);
    expect(res.body.regions[0].cities).toEqual(["אשדוד"]);
    expect(again.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns 503 when the list never loaded", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));

    const res = await request(app).get("/api/cities");

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe("CITIES_UNAVAILABLE");
  });

  it("returns 503 when data.gov.il answers with an error", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 500 })
    );

    const res = await request(app).get("/api/cities");

    expect(res.status).toBe(503);
    expect(res.body.code).toBe("CITIES_UNAVAILABLE");
  });
});
