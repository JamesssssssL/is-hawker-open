import { describe, expect, it } from "vitest";
import { distanceKm } from "../src/utils/geo.js";

describe("distanceKm", () => {
  it("returns 0 for the same point", () => {
    expect(
      distanceKm(1.324131966, 103.8141632, 1.324131966, 103.8141632),
    ).toBe(0);
  });

  it("is symmetric", () => {
    const there = distanceKm(1.324131966, 103.8141632, 1.279129028, 103.8469849);
    const back = distanceKm(1.279129028, 103.8469849, 1.324131966, 103.8141632);

    expect(there).toBeCloseTo(back, 6);
  });

  it("matches a known Singapore pair", () => {
    // Adam Road Food Centre → Amoy Street Food Centre is about 6.19 km.
    expect(
      distanceKm(1.324131966, 103.8141632, 1.279129028, 103.8469849),
    ).toBeCloseTo(6.19, 2);
  });

  it("matches one degree of latitude at the equator", () => {
    // One degree of latitude is about 111.19 km everywhere.
    expect(distanceKm(0, 0, 0, 1)).toBeCloseTo(111.19, 1);
  });
});
