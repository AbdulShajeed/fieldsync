import type { JobStatus } from "../jobs/schemas.js";
import type { Mutation } from "./schemas.js";

/**
 * Conflict resolution for offline mutations.
 *
 * Every job has a `version`. A device sends the version it last saw as
 * `baseVersion`. If it matches, the change applies as is. If the server has
 * moved on, the change was made against stale data and we merge with simple,
 * predictable rules instead of failing the whole sync:
 *
 * - Check-ins and photos are append-only, so they never conflict.
 * - Status only moves forward (ASSIGNED -> IN_PROGRESS -> COMPLETED).
 *   An older device can never move a job backwards.
 * - Notes and signatures use last-write-wins on the device timestamp,
 *   capped at server time so a wrong device clock cannot win forever.
 * - A cancelled job rejects all field changes.
 *
 * This module is pure so the rules are easy to unit test.
 */

export interface JobState {
  status: JobStatus;
  version: number;
  notesUpdatedAt: Date | null;
  signedAt: Date | null;
  hasSignature: boolean;
}

export interface JobPatch {
  status?: JobStatus;
  completedAt?: Date;
  notes?: string;
  notesUpdatedAt?: Date;
  signatureSvg?: string;
  signatureWidth?: number;
  signatureHeight?: number;
  signedBy?: string;
  signedAt?: Date;
}

export type Decision =
  | { outcome: "reject"; reason: string }
  | {
      /** `apply` when baseVersion was current, `merge` when it was stale. */
      outcome: "apply" | "merge";
      patch: JobPatch;
      /** True when a child record (check-in or photo) should be inserted. */
      append: boolean;
      reason?: string;
    };

export const STATUS_RANK: Record<JobStatus, number> = {
  ASSIGNED: 0,
  IN_PROGRESS: 1,
  COMPLETED: 2,
  CANCELLED: 3,
};

/** Device clocks drift. Never trust a timestamp later than the server clock. */
export function clampToNow(date: Date, now: Date): Date {
  return date.getTime() > now.getTime() ? now : date;
}

export function decide(state: JobState, m: Mutation, now: Date = new Date()): Decision {
  if (state.status === "CANCELLED") {
    return { outcome: "reject", reason: "This job was cancelled" };
  }
  if (m.baseVersion > state.version) {
    return { outcome: "reject", reason: "Unknown job version" };
  }

  const stale = m.baseVersion < state.version;
  const outcome = stale ? "merge" : "apply";
  const clientTime = clampToNow(m.clientTimestamp, now);

  switch (m.type) {
    case "CHECK_IN":
      return {
        outcome,
        append: true,
        patch: state.status === "ASSIGNED" ? { status: "IN_PROGRESS" } : {},
      };

    case "ADD_PHOTO":
      return { outcome, append: true, patch: {} };

    case "SET_SIGNATURE": {
      const signedAt = clampToNow(m.payload.signedAt, now);
      const patch: JobPatch = {
        signatureSvg: m.payload.svgPath,
        signatureWidth: m.payload.width,
        signatureHeight: m.payload.height,
        signedBy: m.payload.signedBy,
        signedAt,
      };
      if (!state.hasSignature) return { outcome, append: false, patch };
      if (state.status === "COMPLETED") {
        return { outcome: "merge", append: false, patch: {}, reason: "Job was already signed off" };
      }
      if (!state.signedAt || signedAt > state.signedAt) return { outcome, append: false, patch };
      return { outcome: "merge", append: false, patch: {}, reason: "A newer signature is already saved" };
    }

    case "UPDATE_STATUS": {
      const target = m.payload.status;
      if (STATUS_RANK[target] <= STATUS_RANK[state.status]) {
        return { outcome: "merge", append: false, patch: {}, reason: `Job is already ${state.status}` };
      }
      if (target === "COMPLETED" && !state.hasSignature) {
        return { outcome: "reject", reason: "A customer signature is required before completing" };
      }
      return {
        outcome,
        append: false,
        patch: target === "COMPLETED" ? { status: target, completedAt: now } : { status: target },
      };
    }

    case "UPDATE_NOTES": {
      const patch: JobPatch = { notes: m.payload.notes, notesUpdatedAt: clientTime };
      if (!stale || !state.notesUpdatedAt || clientTime > state.notesUpdatedAt) {
        return { outcome, append: false, patch };
      }
      return { outcome: "merge", append: false, patch: {}, reason: "Newer notes were saved on the server" };
    }
  }
}
