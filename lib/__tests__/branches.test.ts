import { describe, expect, it } from "vitest";
import {
  CITY_CENTERS,
  SAMPLE_BRANCHES,
  haversineKm,
  isOpenNow,
  sortBranchesByDistance,
} from "../branches";

describe("lib/branches.ts — Haversine, sorting & Asia/Manila hours", () => {
  it("computes accurate Haversine distance between Makati and BGC (~3-4 km)", () => {
    const dist = haversineKm(
      CITY_CENTERS.Makati.lat,
      CITY_CENTERS.Makati.lng,
      14.5494,
      121.0558
    );
    expect(dist).toBeGreaterThan(2.5);
    expect(dist).toBeLessThan(5);
  });

  it("sorts branches nearest first from Taguig center", () => {
    const sorted = sortBranchesByDistance(CITY_CENTERS.Taguig, SAMPLE_BRANCHES);
    expect(sorted[0].city).toBe("Taguig");
    expect(sorted[sorted.length - 1].city).toBe("Cebu City");
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i].distanceKm).toBeGreaterThanOrEqual(
        sorted[i - 1].distanceKm
      );
    }
  });

  it("evaluates isOpenNow in Asia/Manila timezone accurately", () => {
    const bgc = SAMPLE_BRANCHES.find((b) => b.id === "br-bgc-market")!;
    // Wednesday 10:00 AM Manila (02:00 UTC) -> open (08:30-19:30)
    const wedMorning = new Date("2026-12-02T02:00:00Z");
    expect(isOpenNow(bgc, wedMorning)).toBe(true);

    // Wednesday 10:00 PM Manila (14:00 UTC) -> closed
    const wedNight = new Date("2026-12-02T14:00:00Z");
    expect(isOpenNow(bgc, wedNight)).toBe(false);

    // Makati branch closed on Sunday
    const makati = SAMPLE_BRANCHES.find((b) => b.id === "br-makati-guadalupe")!;
    const sunNoon = new Date("2026-12-06T04:00:00Z"); // Sunday 12:00 PM Manila
    expect(isOpenNow(makati, sunNoon)).toBe(false);
  });
});
