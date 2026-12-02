import { describe, expect, it } from "vitest";
import { formatDistance } from "@/lib/geo";

describe("formatDistance", () => {
  it("shows whole meters under 1 km", () => {
    expect(formatDistance(0)).toBe("0 m");
    expect(formatDistance(42.4)).toBe("42 m");
    expect(formatDistance(999.4)).toBe("999 m");
  });

  it("switches to km with one decimal", () => {
    expect(formatDistance(999.6)).toBe("1 km");
    expect(formatDistance(1250)).toBe("1.3 km");
    expect(formatDistance(12_040)).toBe("12 km");
  });

  it("rounds to whole km past 100 km", () => {
    expect(formatDistance(290_412)).toBe("290 km");
  });

  it("guards against bad input", () => {
    expect(formatDistance(Number.NaN)).toBe("—");
    expect(formatDistance(-5)).toBe("—");
  });
});
