import { describe, expect, it } from "vitest";
import { applyCheckIn, applyComplete, applyNotes, applySignature } from "@/sync/optimistic";
import { makeJob } from "./fakes";

const checkIn = { id: "c1", lat: 0, lng: 0, accuracy: 5, distanceMeters: 10, onSite: true, capturedAt: "2026-01-01T10:00:00Z" };
const signature = { svgPath: "M0 0 L1 1", width: 300, height: 150, signedBy: "A", signedAt: "2026-01-01T11:00:00Z" };

describe("optimistic updates", () => {
  it("starts the job on first check-in", () => {
    const job = applyCheckIn(makeJob("a"), checkIn);
    expect(job.status).toBe("IN_PROGRESS");
    expect(job.checkIns).toHaveLength(1);
  });

  it("keeps the status if the job already started", () => {
    expect(applyCheckIn(makeJob("a", { status: "IN_PROGRESS" }), checkIn).status).toBe("IN_PROGRESS");
  });

  it("refuses to complete without a signature", () => {
    expect(() => applyComplete(makeJob("a"), "now")).toThrow(/signature/);
    const signed = applySignature(makeJob("a"), signature);
    expect(applyComplete(signed, "2026-01-01T12:00:00Z")).toMatchObject({ status: "COMPLETED", completedAt: "2026-01-01T12:00:00Z" });
  });

  it("records when notes changed", () => {
    expect(applyNotes(makeJob("a"), "done", "T")).toMatchObject({ notes: "done", notesUpdatedAt: "T" });
  });

  it("does not mutate the original job", () => {
    const original = makeJob("a");
    applyCheckIn(original, checkIn);
    expect(original.checkIns).toHaveLength(0);
  });
});
