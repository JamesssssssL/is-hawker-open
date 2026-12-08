import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import type { HawkerRecord } from "../src/types/hawker.js";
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
