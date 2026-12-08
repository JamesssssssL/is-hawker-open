import { describe, expect, it } from "vitest";
import {
  isWithinPeriod,
  parseDatasetDate,
  singaporeTodayIso,
  toIsoDate,
} from "../src/utils/date.js";

describe("parseDatasetDate", () => {
  it("parses the dataset's D/M/YYYY format", () => {
    expect(parseDatasetDate("7/12/2026")).toBe(Date.UTC(2026, 11, 7));
    expect(parseDatasetDate("30/3/2026")).toBe(Date.UTC(2026, 2, 30));
    expect(parseDatasetDate(" 1/1/2026 ")).toBe(Date.UTC(2026, 0, 1));
  });

  it("treats nil, NA, and empty values as no closure", () => {
    expect(parseDatasetDate("nil")).toBeNull();
    expect(parseDatasetDate("NA")).toBeNull();
    expect(parseDatasetDate("")).toBeNull();
    expect(parseDatasetDate(undefined)).toBeNull();
  });

  it("rejects malformed dates", () => {
    expect(parseDatasetDate("2026-12-07")).toBeNull();
    expect(parseDatasetDate("31/2/2026")).toBeNull();
    expect(parseDatasetDate("not a date")).toBeNull();
  });
});

describe("toIsoDate", () => {
  it("converts a UTC timestamp to YYYY-MM-DD", () => {
    expect(toIsoDate(Date.UTC(2026, 11, 7))).toBe("2026-12-07");
  });
});

describe("singaporeTodayIso", () => {
  it("uses the Singapore calendar date, not UTC", () => {
    // 7 Dec 2026, 11:59pm SGT.
    expect(singaporeTodayIso(new Date("2026-12-07T15:59:00Z"))).toBe(
      "2026-12-07",
    );

    // 8 Dec 2026, 12:01am SGT.
    expect(singaporeTodayIso(new Date("2026-12-07T16:01:00Z"))).toBe(
      "2026-12-08",
    );
  });
});

describe("isWithinPeriod", () => {
  it("returns true on a closure date in Singapore time", () => {
    const date = new Date("2026-12-08T02:00:00Z"); // 10am SGT
    expect(isWithinPeriod(date, "2026-12-07", "2026-12-08")).toBe(true);
  });

  it("handles the SGT midnight boundary", () => {
    // 7 Dec, 11:59pm SGT: still before the 8 Dec closure.
    expect(
      isWithinPeriod(
        new Date("2026-12-07T15:59:00Z"),
        "2026-12-08",
        "2026-12-08",
      ),
    ).toBe(false);

    // 8 Dec, 12:01am SGT: now inside the closure.
    expect(
      isWithinPeriod(
        new Date("2026-12-07T16:01:00Z"),
        "2026-12-08",
        "2026-12-08",
      ),
    ).toBe(true);
  });

  it("returns true for the first and last day of the range", () => {
    expect(
      isWithinPeriod(
        new Date("2026-12-07T16:00:00Z"),
        "2026-12-07",
        "2026-12-08",
      ),
    ).toBe(true);

    expect(
      isWithinPeriod(
        new Date("2026-12-08T15:59:00Z"),
        "2026-12-07",
        "2026-12-08",
      ),
    ).toBe(true);
  });

  it("returns false outside the range", () => {
    expect(
      isWithinPeriod(
        new Date("2026-12-06T02:00:00Z"),
        "2026-12-07",
        "2026-12-08",
      ),
    ).toBe(false);

    expect(
      isWithinPeriod(
        new Date("2026-12-09T02:00:00Z"),
        "2026-12-07",
        "2026-12-08",
      ),
    ).toBe(false);
  });
});
