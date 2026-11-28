import { describe, expect, it } from "vitest";
import { backoffDelay, DEFAULT_BACKOFF } from "@/sync/backoff";

describe("backoffDelay", () => {
  const mid = () => 0.5; // no jitter

  it("doubles on each attempt", () => {
    expect([1, 2, 3, 4].map((a) => backoffDelay(a, DEFAULT_BACKOFF, mid))).toEqual([2000, 4000, 8000, 16000]);
  });

  it("never goes past the maximum", () => {
    expect(backoffDelay(30, DEFAULT_BACKOFF, () => 1)).toBe(DEFAULT_BACKOFF.maxMs);
  });

  it("spreads retries with jitter", () => {
    expect(backoffDelay(3, DEFAULT_BACKOFF, () => 0)).toBe(6400);
    expect(backoffDelay(3, DEFAULT_BACKOFF, () => 1)).toBe(9600);
  });
});
