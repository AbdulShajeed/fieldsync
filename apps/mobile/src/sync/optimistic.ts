import type { CheckIn, Job, Photo, Signature } from "@/lib/types";

/**
 * Pure functions that apply a change to the local copy of a job right away,
 * before the server has seen it. They mirror the server rules in
 * apps/api/src/sync/resolve.ts closely enough for the UI to feel instant.
 */

export function applyCheckIn(job: Job, checkIn: CheckIn): Job {
  return {
    ...job,
    status: job.status === "ASSIGNED" ? "IN_PROGRESS" : job.status,
    checkIns: [...job.checkIns, checkIn],
  };
}

export function applyPhoto(job: Job, photo: Photo): Job {
  return { ...job, photos: [...job.photos, photo] };
}

export function applySignature(job: Job, signature: Signature): Job {
  return { ...job, signature };
}

export function applyComplete(job: Job, at: string): Job {
  if (!job.signature) throw new Error("Collect the customer signature first");
  return { ...job, status: "COMPLETED", completedAt: at };
}

export function applyNotes(job: Job, notes: string, at: string): Job {
  return { ...job, notes, notesUpdatedAt: at };
}
