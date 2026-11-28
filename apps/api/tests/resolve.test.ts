import { describe, expect, it } from "vitest";
import { clampToNow, decide, type JobState } from "../src/sync/resolve.js";
import type { Mutation } from "../src/sync/schemas.js";

const NOW = new Date("2026-01-10T12:00:00Z");
const JOB = "11111111-1111-4111-8111-111111111111";

const state = (over: Partial<JobState> = {}): JobState => ({
  status: "ASSIGNED",
  version: 3,
  notesUpdatedAt: null,
  signedAt: null,
  hasSignature: false,
  ...over,
});

const base = (baseVersion: number, clientTimestamp = new Date("2026-01-10T11:00:00Z")) => ({
  id: "22222222-2222-4222-8222-222222222222",
  entityId: JOB,
  baseVersion,
  clientTimestamp,
});

const status = (s: "IN_PROGRESS" | "COMPLETED", v = 3): Mutation => ({ ...base(v), type: "UPDATE_STATUS", payload: { status: s } });
const notes = (text: string, v: number, at: Date): Mutation => ({ ...base(v, at), type: "UPDATE_NOTES", payload: { notes: text } });

describe("decide", () => {
  it("applies a change made against the current version", () => {
    const d = decide(state(), status("IN_PROGRESS"), NOW);
    expect(d).toMatchObject({ outcome: "apply", patch: { status: "IN_PROGRESS" } });
  });

  it("rejects every change on a cancelled job", () => {
    expect(decide(state({ status: "CANCELLED" }), status("IN_PROGRESS"), NOW).outcome).toBe("reject");
  });

  it("rejects a version the server never issued", () => {
    expect(decide(state(), status("IN_PROGRESS", 9), NOW).outcome).toBe("reject");
  });

  it("never moves status backwards, even from a stale device", () => {
    const d = decide(state({ status: "COMPLETED", hasSignature: true }), status("IN_PROGRESS", 1), NOW);
    expect(d).toMatchObject({ outcome: "merge", patch: {} });
  });

  it("lets a stale device move status forward", () => {
    const d = decide(state({ status: "IN_PROGRESS", hasSignature: true }), status("COMPLETED", 1), NOW);
    expect(d).toMatchObject({ outcome: "merge", patch: { status: "COMPLETED", completedAt: NOW } });
  });

  it("requires a signature before completing", () => {
    const d = decide(state({ status: "IN_PROGRESS" }), status("COMPLETED"), NOW);
    expect(d).toEqual({ outcome: "reject", reason: expect.stringContaining("signature") });
  });

  it("treats check-ins as append-only and starts the job", () => {
    const m: Mutation = {
      ...base(1),
      type: "CHECK_IN",
      payload: { checkInId: JOB, lat: 1, lng: 2, capturedAt: NOW },
    };
    expect(decide(state(), m, NOW)).toMatchObject({ outcome: "merge", append: true, patch: { status: "IN_PROGRESS" } });
    expect(decide(state({ status: "IN_PROGRESS" }), m, NOW)).toMatchObject({ append: true, patch: {} });
  });

  describe("notes (last write wins)", () => {
    const serverEdit = new Date("2026-01-10T10:30:00Z");

    it("keeps the newer offline edit", () => {
      const d = decide(state({ notesUpdatedAt: serverEdit }), notes("from phone", 1, new Date("2026-01-10T11:00:00Z")), NOW);
      expect(d).toMatchObject({ outcome: "merge", patch: { notes: "from phone" } });
    });

    it("drops an older offline edit", () => {
      const d = decide(state({ notesUpdatedAt: serverEdit }), notes("old", 1, new Date("2026-01-10T09:00:00Z")), NOW);
      expect(d).toMatchObject({ outcome: "merge", patch: {} });
    });

    it("does not let a device clock in the future win", () => {
      const future = new Date("2030-01-01T00:00:00Z");
      const d = decide(state(), notes("x", 3, future), NOW);
      expect(d).toMatchObject({ patch: { notesUpdatedAt: NOW } });
    });
  });

  describe("signature", () => {
    const sig = (signedAt: Date, v = 3): Mutation => ({
      ...base(v),
      type: "SET_SIGNATURE",
      payload: { signedBy: "Asha", svgPath: "M0 0 L10 10", width: 300, height: 150, signedAt },
    });

    it("saves the first signature", () => {
      expect(decide(state(), sig(NOW), NOW)).toMatchObject({ outcome: "apply", patch: { signedBy: "Asha" } });
    });

    it("keeps the signature on a completed job", () => {
      const d = decide(state({ status: "COMPLETED", hasSignature: true, signedAt: NOW }), sig(NOW, 1), NOW);
      expect(d).toMatchObject({ outcome: "merge", patch: {} });
    });

    it("replaces an older signature with a newer one", () => {
      const older = new Date("2026-01-10T08:00:00Z");
      const d = decide(state({ hasSignature: true, signedAt: older }), sig(new Date("2026-01-10T09:00:00Z"), 1), NOW);
      expect(d).toMatchObject({ patch: { signedBy: "Asha" } });
    });
  });
});

describe("clampToNow", () => {
  it("caps future dates at now", () => {
    expect(clampToNow(new Date("2099-01-01"), NOW)).toEqual(NOW);
    const past = new Date("2020-01-01");
    expect(clampToNow(past, NOW)).toBe(past);
  });
});
