// ReefAPI integration + property routes.
// fetch is mocked in every test: no real ReefAPI call, no credits used.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../app.js";
import { getListing, searchListings } from "../integrations/reefApi/reef.client.js";
import {
  ListingNotFoundError,
  LocationNotFoundError,
  ReefApiError,
} from "../integrations/reefApi/reef.errors.js";
import { parseYad2AdId, toSnapshot } from "../integrations/reefApi/reef.mapper.js";
import { clearListingCache } from "../services/listingCache.service.js";
import { clearSearchCache, spacedLocation } from "../services/property.service.js";

const savedSearch = JSON.parse(
  readFileSync(new URL("../data/properties.json", import.meta.url), "utf8")
);
const sampleListing = savedSearch.properties[0];

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

let fetchMock;

beforeEach(() => {
  clearListingCache();
  clearSearchCache();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("reef.mapper", () => {
  it("extracts the token from Yad2 links", () => {
    expect(parseYad2AdId("https://www.yad2.co.il/realestate/item/nqepigtx")).toBe("nqepigtx");
    expect(parseYad2AdId("yad2.co.il/realestate/item/tel-aviv-area/ABC12345")).toBe("abc12345");
    expect(parseYad2AdId("https://www.yad2.co.il/realestate/forsale?item-id=nqepigtx")).toBe("nqepigtx");
    expect(parseYad2AdId("NQEPIGTX")).toBe("nqepigtx");
  });

  it("rejects links that are not Yad2 listings", () => {
    expect(parseYad2AdId("https://evil.example/realestate/item/nqepigtx")).toBeNull();
    expect(parseYad2AdId("https://www.yad2.co.il/realestate/forsale")).toBeNull();
    expect(parseYad2AdId("")).toBeNull();
    expect(parseYad2AdId("not a link at all")).toBeNull();
  });

  it("maps a raw listing to a snapshot", () => {
    const snapshot = toSnapshot(sampleListing);

    expect(snapshot).toMatchObject({
      adId: "nqepigtx",
      url: "https://www.yad2.co.il/realestate/item/nqepigtx",
      city: "הרצליה",
      neighborhood: "הרצליה ב'",
      address: "ארבל 14",
      price: 7390000,
      rooms: 6.5,
      sizeSqm: 200,
      isBuiltSize: true,
      builtSizeSqm: 200,
      totalSizeSqm: 325,
      floor: 0,
      dealType: "sale",
      estimatedMonthlyRent: null,
      monthlyOperatingExpenses: null,
    });
    expect(snapshot.images.length).toBeLessThanOrEqual(10);
    expect(snapshot.imageUrl).toBe(snapshot.images[0]);
  });
});

describe("reef.client", () => {
  it("searchListings posts the filters and returns the listings", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: true, data: { listings: [sampleListing] } })
    );

    const listings = await searchListings({ region: 1, deal_type: "sale" }, 2);

    expect(listings).toEqual([sampleListing]);
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("/real_estate/search");
    expect(url.searchParams.get("region")).toBe("1");
    expect(url.searchParams.get("page")).toBe("2");
    expect(options.method).toBe("POST");
    expect(options.headers["x-api-key"]).toBeTruthy();
    expect(JSON.parse(options.body)).toEqual({ region: 1, deal_type: "sale", page: 2 });
  });

  it("searchListings throws ReefApiError when ReefAPI fails", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: false, error: { code: "quota_exceeded" } }, 429)
    );
    await expect(searchListings({}, 1)).rejects.toBeInstanceOf(ReefApiError);
  });

  it("searchListings throws LocationNotFoundError for an unknown place", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { ok: false, error: { message: "yad2's address search knows no place called 'xyz'." } },
        400
      )
    );
    await expect(searchListings({ location: "xyz" }, 1)).rejects.toBeInstanceOf(
      LocationNotFoundError
    );
  });

  it("getListing returns the listing", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: true, data: { listing: sampleListing } })
    );

    await expect(getListing("nqepigtx")).resolves.toEqual(sampleListing);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      ad_id: "nqepigtx",
      vertical: "real_estate",
    });
  });

  it.each([
    ["HTTP 404", jsonResponse({ ok: false }, 404)],
    ["ok without a listing", jsonResponse({ ok: true, data: {} })],
    ["a not_found error code", jsonResponse({ ok: false, error: { code: "LISTING_NOT_FOUND" } }, 400)],
  ])("getListing throws ListingNotFoundError on %s", async (_, response) => {
    fetchMock.mockResolvedValue(response);
    await expect(getListing("nqepigtx")).rejects.toBeInstanceOf(ListingNotFoundError);
  });

  it("getListing throws ReefApiError on a server error or a network failure", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: false }, 500));
    await expect(getListing("nqepigtx")).rejects.toBeInstanceOf(ReefApiError);

    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(getListing("nqepigtx")).rejects.toBeInstanceOf(ReefApiError);
  });

  it("getListing rejects an invalid id without calling ReefAPI", async () => {
    await expect(getListing("ab")).rejects.toMatchObject({ statusCode: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("spacedLocation", () => {
  it("puts spaces in place of hyphens", () => {
    expect(spacedLocation("מודיעין-מכבים-רעות")).toBe("מודיעין מכבים רעות");
    expect(spacedLocation("תל אביב - יפו")).toBe("תל אביב יפו");
    expect(spacedLocation("שבלי - אום אל-גנם")).toBe("שבלי אום אל גנם");
  });

  it("returns null for a name with no hyphen", () => {
    expect(spacedLocation("קרית אתא")).toBeNull();
    expect(spacedLocation(undefined)).toBeNull();
    expect(spacedLocation("-")).toBeNull();
  });
});

describe("GET /api/properties", () => {
  it("keeps the response shape of the saved search (data/properties.json)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: true, data: { listings: savedSearch.properties } })
    );

    const res = await request(app).get("/api/properties");

    expect(res.status).toBe(200);
    expect(Object.keys(res.body)).toEqual(Object.keys(savedSearch));
    expect(res.body).toEqual(savedSearch);
  });

  it("defaults to region 1 and sale, and an invalid page to 1", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listings: [] } }));

    const res = await request(app).get("/api/properties?page=abc&region=&city_id=5000");

    expect(res.body).toEqual({ success: true, properties: [], page: 1, hasProperties: false });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      city_id: 5000,
      region: 1,
      deal_type: "sale",
      page: 1,
    });
  });

  it("does not add region when location is sent", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listings: [] } }));

    await request(app).get("/api/properties?location=5000&deal_type=rent&page=3");

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      location: "5000",
      deal_type: "rent",
      page: 3,
    });
  });

  it("returns 502 when ReefAPI fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 500));

    const res = await request(app).get("/api/properties");

    expect(res.status).toBe(502);
    expect(res.body).toEqual({
      success: false,
      code: "REEF_API_ERROR",
      message: "Failed to fetch properties",
    });
  });

  it("answers the same search within 30 minutes with no second ReefAPI call", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listings: [] } }));

    await request(app).get(`/api/properties?location=${encodeURIComponent("באר שבע")}&deal_type=rent`);
    const res = await request(app).get(`/api/properties?location=${encodeURIComponent("באר שבע")}&deal_type=rent`);

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 404 LOCATION_NOT_FOUND for a place Yad2 does not know, and remembers it", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          ok: false,
          error: { message: "yad2's address search knows no place called 'כעיחלך'." },
        },
        400
      )
    );
    const url = `/api/properties?location=${encodeURIComponent("כעיחלך")}`;

    const res = await request(app).get(url);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      code: "LOCATION_NOT_FOUND",
      message: "Unknown location",
    });

    // The same name again: answered from memory, no ReefAPI call or credit
    const again = await request(app).get(url);
    expect(again.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("tries a name with a hyphen once more with spaces when Yad2 does not know it", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          {
            ok: false,
            error: { message: "yad2's address search knows no place called 'מודיעין-מכבים-רעות'." },
          },
          400
        )
      )
      .mockResolvedValueOnce(jsonResponse({ ok: true, data: { listings: savedSearch.properties } }));

    const res = await request(app).get(
      `/api/properties?location=${encodeURIComponent("מודיעין-מכבים-רעות")}`
    );

    expect(res.status).toBe(200);
    expect(res.body.properties).toEqual(savedSearch.properties);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).location).toBe("מודיעין-מכבים-רעות");
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).location).toBe("מודיעין מכבים רעות");
  });

  it("returns 404 when the name with spaces is unknown too, and remembers both", async () => {
    // A new response for each call (a response body is read once)
    fetchMock.mockImplementation(async () =>
      jsonResponse(
        { ok: false, error: { message: "yad2's address search knows no place called 'x'." } },
        400
      )
    );
    const url = `/api/properties?location=${encodeURIComponent("אבג-דהו")}`;

    const res = await request(app).get(url);
    const again = await request(app).get(url);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("LOCATION_NOT_FOUND");
    expect(again.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not search again a name with a hyphen that Yad2 knows", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listings: [] } }));

    const res = await request(app).get(
      `/api/properties?location=${encodeURIComponent("באקה אל-גרביה")}`
    );

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("stops at the daily ReefAPI search limit with 429", async () => {
    vi.stubEnv("REEF_DAILY_LIMIT", "1");
    fetchMock.mockResolvedValue(jsonResponse({ ok: true, data: { listings: [] } }));

    await request(app).get("/api/properties?page=1");
    const res = await request(app).get("/api/properties?page=2");

    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ success: false, code: "RATE_LIMITED" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/properties/yad2/:adId", () => {
  it("returns { success, listing }", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: true, data: { listing: sampleListing } })
    );

    const res = await request(app).get("/api/properties/yad2/nqepigtx");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, listing: sampleListing });
  });

  it("returns 404 'Listing not found' when the listing is gone", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 404));

    const res = await request(app).get("/api/properties/yad2/nqepigtx");

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Listing not found");
  });

  it("returns 502 'Failed to fetch listing' when ReefAPI fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }, 500));

    const res = await request(app).get("/api/properties/yad2/nqepigtx");

    expect(res.status).toBe(502);
    expect(res.body.message).toBe("Failed to fetch listing");
  });

  it("opening the same link again within 10 minutes uses no credit", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: true, data: { listing: sampleListing } })
    );

    await request(app).get("/api/properties/yad2/nqepigtx");
    const res = await request(app).get("/api/properties/yad2/nqepigtx");

    expect(res.status).toBe(200);
    expect(res.body.listing).toEqual(sampleListing);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not keep a failed lookup: the next try calls ReefAPI again", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ ok: false }, 500))
      .mockResolvedValueOnce(jsonResponse({ ok: true, data: { listing: sampleListing } }));

    const failed = await request(app).get("/api/properties/yad2/nqepigtx");
    const retried = await request(app).get("/api/properties/yad2/nqepigtx");

    expect(failed.status).toBe(502);
    expect(retried.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns 400 for an invalid id without calling ReefAPI", async () => {
    const res = await request(app).get("/api/properties/yad2/ab");

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_ERROR");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
