import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import type { HawkerRecord } from "../src/types/hawker.js";
import { clearCache } from "../src/utils/dataFetch.js";
import { makeHawkerRecord } from "./fixtures/hawkerRecord.js";


function mockDataset(records: HawkerRecord[]) {
  const body = JSON.stringify({
    success: true,
    result: { total: records.length, records },
  });

  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(body, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ),
  );
}

beforeEach(() => {
  clearCache();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/hawkers", () => {
  it("returns matching hawker centres", async () => {
    mockDataset([makeHawkerRecord()]);

    const response = await request(app)
      .get("/api/hawkers")
      .query({ q: "adam" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      query: "adam",
      count: 1,
    });
    expect(response.body.data[0]).toMatchObject({
      id: 1,
      name: "Adam Road Food Centre",
    });
  });

  it("rejects a query longer than 100 characters", async () => {
    const response = await request(app)
      .get("/api/hawkers")
      .query({ q: "a".repeat(101) });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "Search query must be 100 characters or fewer.",
    });
  });

  it("returns an empty result set when nothing matches", async () => {
    mockDataset([]);

    const response = await request(app)
      .get("/api/hawkers")
      .query({ q: "nowhere" });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(0);
    expect(response.body.data).toEqual([]);
  });

  it("returns nearby centres with distances, nearest first", async () => {
    mockDataset([
      makeHawkerRecord({
        _id: 1,
        name: "Adam Road Food Centre",
        latitude_hc: "1.324131966",
        longitude_hc: "103.8141632",
      }),
      makeHawkerRecord({
        _id: 2,
        name: "Amoy Street Food Centre",
        latitude_hc: "1.279129028",
        longitude_hc: "103.8469849",
      }),
    ]);

    const response = await request(app)
      .get("/api/hawkers")
      .query({ lat: 1.324131966, lng: 103.8141632, radius: 10, limit: 5 });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(2);
    expect(response.body.data[0].id).toBe(1);
    expect(response.body.data[1].id).toBe(2);
    expect(response.body.data[0].distanceKm).toBe(0);
    expect(response.body.data[1].distanceKm).toBeCloseTo(6.19, 1);
    expect(response.body.data[0].latitude).toBeCloseTo(1.324131966, 6);
    expect(response.body.data[0].longitude).toBeCloseTo(103.8141632, 6);
  });

  it("returns no matches when nothing is within the radius", async () => {
    mockDataset([makeHawkerRecord()]);

    const response = await request(app)
      .get("/api/hawkers")
      .query({ lat: 1.28, lng: 103.8444595, radius: 0.1 });

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(0);
    expect(response.body.pagination.total).toBe(0);
    expect(response.body.data).toEqual([]);
  });

  it("requires lat and lng together", async () => {
    const response = await request(app)
      .get("/api/hawkers")
      .query({ lat: 1.3 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "lat and lng must be provided together.",
    });
  });

  it("rejects a non-numeric latitude", async () => {
    const response = await request(app)
      .get("/api/hawkers")
      .query({ lat: "abc", lng: 103.8 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "lat must be a number between -90 and 90.",
    });
  });

  it("rejects an out-of-range latitude", async () => {
    const response = await request(app)
      .get("/api/hawkers")
      .query({ lat: 91, lng: 103.8 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "lat must be a number between -90 and 90.",
    });
  });

  it("rejects an out-of-range radius", async () => {
    const response = await request(app)
      .get("/api/hawkers")
      .query({ lat: 1.3, lng: 103.8, radius: 51 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "radius must be a number greater than 0 and at most 50.",
    });
  });
});

describe("other routes", () => {
  it("returns 200 from /health", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns 404 for an unknown route", async () => {
    const response = await request(app).get("/does-not-exist");
    expect(response.status).toBe(404);
  });
});
