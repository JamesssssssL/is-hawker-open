import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchHawkerCentres } from "../src/services/hawker.service.js";
import type { HawkerRecord } from "../src/types/hawker.js";
import { makeHawkerRecord } from "./fixtures/hawkerRecord.js";
import { clearCache } from "../src/utils/dataFetch.js";

function mockDataset(records: HawkerRecord[]) {
  const body = JSON.stringify({
    success: true,
    result: { total: records.length, records },
  });

  const fetchMock = vi.fn(
    async (
      _input: Parameters<typeof fetch>[0],
      _init?: Parameters<typeof fetch>[1],
    ) =>
      new Response(body, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  // Only fake Date so the real event loop still runs.
  clearCache();
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("searchHawkerCentres", () => {
  it("marks a centre closed during a closure period", async () => {
    vi.setSystemTime(new Date("2026-12-08T02:00:00Z")); // 10am SGT
    mockDataset([makeHawkerRecord()]);

    const { data } = await searchHawkerCentres("adam");
    const [centre] = data;


    expect(centre?.isOpen).toBe(false);
    expect(centre?.currentClosure).toEqual({
      label: "Q4 cleaning",
      start: "2026-12-07",
      end: "2026-12-08",
      remarks: "nil",
    });
    expect(centre?.closures).toHaveLength(4);
  });

  it("marks a centre open outside all closure periods", async () => {
    vi.setSystemTime(new Date("2026-06-09T02:00:00Z")); // 10am SGT
    mockDataset([makeHawkerRecord()]);

    const { data } = await searchHawkerCentres("adam");
    const [centre] = data;


    expect(centre?.isOpen).toBe(true);
    expect(centre?.currentClosure).toBeNull();
  });

  it("uses Singapore time at the midnight boundary", async () => {
    mockDataset([
      makeHawkerRecord({
        q4_cleaningstartdate: "8/12/2026",
        q4_cleaningenddate: "8/12/2026",
      }),
    ]);

    // 7 Dec 2026, 11:59pm SGT: the 8 Dec closure has not started yet.
    vi.setSystemTime(new Date("2026-12-07T15:59:00Z"));
    const { data: beforeData } = await searchHawkerCentres();
    const [beforeMidnight] = beforeData;

    expect(beforeMidnight?.isOpen).toBe(true);

    // 8 Dec 2026, 12:01am SGT: the closure has started.
    vi.setSystemTime(new Date("2026-12-07T16:01:00Z"));
    const { data: afterData } = await searchHawkerCentres();
    const [afterMidnight] = afterData;
    expect(afterMidnight?.isOpen).toBe(false);
  });

  it("fetches the full dataset from data.gov.sg", async () => {
    const fetchMock = mockDataset([makeHawkerRecord()]);

    await searchHawkerCentres("amoy");

    const requestUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));

    expect(requestUrl.searchParams.get("q")).toBeNull();
    expect(requestUrl.searchParams.get("resource_id")).toBeTruthy();
    expect(requestUrl.searchParams.get("limit")).toBe("1000");
  });

  it("returns an empty page when nothing matches", async () => {
    mockDataset([]);

    await expect(searchHawkerCentres("nowhere")).resolves.toEqual({
      total: 0,
      data: [],
    });
  });

  it("returns the requested page", async () => {
    const records = Array.from({ length: 12 }, (_, index) =>
      makeHawkerRecord({
        _id: index + 1,
        name: `Centre ${index + 1}`,
      }),
    );
    mockDataset(records);

    const { total, data } = await searchHawkerCentres("", 2, 5);

    expect(total).toBe(12);
    expect(data.map((centre) => centre.id)).toEqual([6, 7, 8, 9, 10]);
  });

  it("returns an empty page past the last page", async () => {
    const records = Array.from({ length: 12 }, (_, index) =>
      makeHawkerRecord({ _id: index + 1, name: `Centre ${index + 1}` }),
    );
    mockDataset(records);

    const { total, data } = await searchHawkerCentres("", 10, 5);

    expect(total).toBe(12);
    expect(data).toEqual([]);
  });

  it("filters by name or address before paginating", async () => {
    mockDataset([
      makeHawkerRecord({ _id: 1, name: "Adam Road Food Centre" }),
      makeHawkerRecord({ _id: 2, name: "Amoy Street Food Centre" }),
      makeHawkerRecord({ _id: 3, name: "Ang Mo Kio Food Centre" }),
    ]);

    const { total, data } = await searchHawkerCentres("amoy", 1, 5);

    expect(total).toBe(1);
    expect(data).toHaveLength(1);
    expect(data[0]?.name).toBe("Amoy Street Food Centre");
  });

  it("maps an upstream HTTP failure to a 502 error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("unavailable", { status: 503 })),
    );

    await expect(searchHawkerCentres("adam")).rejects.toMatchObject({
      status: 502,
    });
  });

  it("rejects an unsuccessful upstream payload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: false }), { status: 200 }),
      ),
    );

    await expect(searchHawkerCentres("adam")).rejects.toMatchObject({
      status: 502,
    });
  });
});
