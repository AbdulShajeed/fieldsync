import type { AuthUser } from "../auth/tokens.js";
import { prisma } from "../db.js";
import { jobEvents } from "../events.js";
import { type JobDTO, toJobDTO } from "../jobs/dto.js";
import { loadJob } from "../jobs/service.js";
import { distanceMeters } from "../lib/geo.js";
import { HttpError } from "../lib/errors.js";
import { removePhoto, savePhoto } from "../lib/storage.js";
import { decide } from "./resolve.js";
import type { Mutation } from "./schemas.js";

export type MutationStatus = "applied" | "merged" | "rejected";

export interface MutationResult {
  mutationId: string;
  status: MutationStatus;
  reason?: string;
  /** The server copy of the job after this mutation. The device should store it. */
  job?: JobDTO;
}

interface StoredResult {
  status: MutationStatus;
  reason?: string;
}

/**
 * Applies one offline mutation. Safe to call more than once with the same
 * mutation id: later calls return the first result.
 */
export async function applyMutation(user: AuthUser, m: Mutation): Promise<MutationResult> {
  const seen = await prisma.processedMutation.findUnique({ where: { id: m.id } });
  if (seen) {
    if (seen.userId !== user.id) throw new HttpError(409, "Mutation id already used");
    const stored = seen.result as unknown as StoredResult;
    return { mutationId: m.id, ...stored, job: await currentJob(m.entityId) };
  }

  let savedFile: string | null = null;
  let changed = false;

  try {
    const stored = await prisma.$transaction(async (tx): Promise<StoredResult> => {
      // Lock the row so two devices syncing the same job are applied one at a time.
      await tx.$queryRaw`SELECT id FROM "Job" WHERE id = ${m.entityId}::uuid FOR UPDATE`;
      const job = await tx.job.findUnique({ where: { id: m.entityId } });

      let result: StoredResult;
      if (!job) {
        result = { status: "rejected", reason: "Job not found" };
      } else if (user.role === "TECHNICIAN" && job.assigneeId !== user.id) {
        result = { status: "rejected", reason: "This job is no longer assigned to you" };
      } else {
        const decision = decide(
          {
            status: job.status,
            version: job.version,
            notesUpdatedAt: job.notesUpdatedAt,
            signedAt: job.signedAt,
            hasSignature: job.signatureSvg !== null,
          },
          m,
        );

        if (decision.outcome === "reject") {
          result = { status: "rejected", reason: decision.reason };
        } else {
          if (decision.append && m.type === "CHECK_IN") {
            const p = m.payload;
            await tx.checkIn.create({
              data: {
                id: p.checkInId,
                jobId: job.id,
                userId: user.id,
                lat: p.lat,
                lng: p.lng,
                accuracy: p.accuracy ?? null,
                capturedAt: p.capturedAt,
                distanceMeters: distanceMeters(job, p),
              },
            });
          }
          if (decision.append && m.type === "ADD_PHOTO") {
            const p = m.payload;
            const file = await savePhoto(p.photoId, p.base64);
            savedFile = file.fileName;
            await tx.photo.create({
              data: { id: p.photoId, jobId: job.id, userId: user.id, note: p.note, capturedAt: p.capturedAt, ...file },
            });
          }

          changed = decision.append || Object.keys(decision.patch).length > 0;
          if (changed) {
            await tx.job.update({
              where: { id: job.id },
              data: { ...decision.patch, version: { increment: 1 } },
            });
          }
          result = {
            status: decision.outcome === "apply" ? "applied" : "merged",
            ...(decision.reason ? { reason: decision.reason } : {}),
          };
        }
      }

      await tx.processedMutation.create({
        data: { id: m.id, userId: user.id, result: { ...result } },
      });
      return result;
    });

    const job = await currentJob(m.entityId);
    if (changed && job) {
      jobEvents.emit("changed", { jobId: job.id, version: job.version, assigneeId: job.assignee?.id ?? null });
    }
    return { mutationId: m.id, ...stored, job };
  } catch (err) {
    if (savedFile) await removePhoto(savedFile);
    throw err;
  }
}

async function currentJob(id: string): Promise<JobDTO | undefined> {
  try {
    return toJobDTO(await loadJob(id));
  } catch {
    return undefined;
  }
}
