import { randomUUID } from "expo-crypto";
import * as Location from "expo-location";
import { getDb } from "@/db/database";
import { getJob, saveJob } from "@/db/jobsRepo";
import { enqueue } from "@/db/outboxRepo";
import { distanceMeters, ON_SITE_RADIUS_M } from "@/lib/geo";
import type { CheckIn, Job, Signature } from "@/lib/types";
import { applyCheckIn, applyComplete, applyNotes, applyPhoto, applySignature } from "./optimistic";
import { afterLocalChange } from "./runtime";
import type { MutationType } from "./types";

/**
 * Every user action goes through here. In one SQLite transaction we update
 * the local job (so the screen changes right away) and add the change to the
 * outbox. Then the sync engine sends it when it can.
 */
async function recordChange(
  jobId: string,
  type: MutationType,
  payload: Record<string, unknown>,
  apply: (job: Job, at: string) => Job,
) {
  const db = await getDb();
  const at = new Date();
  await db.withExclusiveTransactionAsync(async (tx) => {
    const job = await getJob(jobId, tx);
    if (!job) throw new Error("This job is not on your phone anymore");
    if (job.status === "CANCELLED") throw new Error("This job was cancelled");
    await saveJob(apply(job, at.toISOString()), tx);
    await enqueue(
      { id: randomUUID(), type, entityId: jobId, baseVersion: job.version, payload, createdAt: at.getTime() },
      tx,
    );
  });
  await afterLocalChange();
}

export async function checkIn(job: Job): Promise<CheckIn> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== "granted") throw new Error("Location permission is needed to check in");

  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
  const distance = distanceMeters(job, coords);
  const entry: CheckIn = {
    id: randomUUID(),
    ...coords,
    accuracy: position.coords.accuracy ?? null,
    distanceMeters: Math.round(distance),
    onSite: distance <= ON_SITE_RADIUS_M,
    capturedAt: new Date(position.timestamp).toISOString(),
  };

  await recordChange(
    job.id,
    "CHECK_IN",
    { checkInId: entry.id, lat: entry.lat, lng: entry.lng, accuracy: entry.accuracy, capturedAt: entry.capturedAt },
    (j) => applyCheckIn(j, entry),
  );
  return entry;
}

export async function addPhoto(jobId: string, photo: { uri: string; base64: string }, note: string) {
  const id = randomUUID();
  const capturedAt = new Date().toISOString();
  await recordChange(jobId, "ADD_PHOTO", { photoId: id, base64: photo.base64, note, capturedAt }, (j) =>
    applyPhoto(j, { id, note, capturedAt, url: null, localUri: photo.uri }),
  );
}

export async function saveSignature(jobId: string, signature: Omit<Signature, "signedAt">) {
  const signedAt = new Date().toISOString();
  await recordChange(jobId, "SET_SIGNATURE", { ...signature, signedAt }, (j) =>
    applySignature(j, { ...signature, signedAt }),
  );
}

export async function completeJob(jobId: string) {
  await recordChange(jobId, "UPDATE_STATUS", { status: "COMPLETED" }, applyComplete);
}

export async function saveNotes(jobId: string, notes: string) {
  await recordChange(jobId, "UPDATE_NOTES", { notes }, (j, at) => applyNotes(j, notes, at));
}
