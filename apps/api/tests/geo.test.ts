import { describe, expect, it } from "vitest";
import { distanceMeters, formatDistance } from "../src/lib/geo.js";

describe("distanceMeters", () => {
  it("is zero for the same point", () => {
    expect(distanceMeters({ lat: 12.97, lng: 77.59 }, { lat: 12.97, lng: 77.59 })).toBe(0);
  });

  it("matches a known distance within 1%", () => {
    // Bengaluru to Chennai is about 290 km in a straight line.
    const d = distanceMeters({ lat: 12.9716, lng: 77.5946 }, { lat: 13.0827, lng: 80.2707 });
    expect(d / 1000).toBeGreaterThan(287);
    expect(d / 1000).toBeLessThan(293);
  });
});

describe("formatDistance", () => {
  it("keeps meters under 1 km and uses km above", () => {
    expect(formatDistance(87.6)).toBe("88 m");
    expect(formatDistance(1000)).toBe("1 km");
    expect(formatDistance(3480)).toBe("3.5 km");
    expect(formatDistance(290_412)).toBe("290 km");
  });

  it("handles bad input", () => {
    expect(formatDistance(Number.NaN)).toBe("unknown distance");
  });
});
