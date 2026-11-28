import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { currentUser, requireAuth } from "../auth/middleware.js";
import { prisma } from "../db.js";
import { jobInclude, toJobDTO } from "../jobs/dto.js";
import { idParamSchema } from "../jobs/schemas.js";
import { getJobForUser } from "../jobs/service.js";
import { notFound } from "../lib/errors.js";
import { photoPath } from "../lib/storage.js";
import { applyMutation, type MutationResult } from "./apply.js";
import { mutationSchema, pullQuerySchema, pushBodySchema } from "./schemas.js";

export const syncRouter = Router();

/** Apply a batch of offline mutations in the order they were made. */
syncRouter.post("/sync/push", requireAuth, async (req, res) => {
  const { mutations } = pushBodySchema.parse(req.body);
  const user = currentUser(req);
  const results: MutationResult[] = [];
  for (const m of mutations) {
    results.push(await applyMutation(user, m));
  }
  res.json({ results });
});

/**
 * Jobs changed since the last pull, plus the ids of every job the user
 * should still have. The device drops local jobs that are not in that list
 * (for example after a job is reassigned).
 */
syncRouter.get("/sync/pull", requireAuth, async (req, res) => {
  const { since } = pullQuerySchema.parse(req.query);
  const user = currentUser(req);
  const serverTime = new Date();
  const scope = user.role === "TECHNICIAN" ? { assigneeId: user.id } : {};

  const [jobs, active] = await Promise.all([
    prisma.job.findMany({
      where: { ...scope, ...(since ? { updatedAt: { gt: since } } : {}) },
      include: jobInclude,
      orderBy: { updatedAt: "asc" },
    }),
    prisma.job.findMany({ where: scope, select: { id: true } }),
  ]);

  res.json({
    jobs: jobs.map(toJobDTO),
    activeJobIds: active.map((j) => j.id),
    serverTime: serverTime.toISOString(),
  });
});

// REST endpoints for clients that are online. They go through the same
// mutation pipeline as offline sync, so the rules are identical.

const restBody = z.object({
  mutationId: z.uuid().optional(),
  baseVersion: z.number().int().positive().optional(),
});

async function runRest(req: Request, type: string, payload: unknown) {
  const { id } = idParamSchema.parse(req.params);
  const user = currentUser(req);
  const job = await getJobForUser(user, id);
  const extra = restBody.parse(req.body);
  const mutation = mutationSchema.parse({
    id: extra.mutationId ?? randomUUID(),
    entityId: id,
    baseVersion: extra.baseVersion ?? job.version,
    clientTimestamp: new Date().toISOString(),
    type,
    payload,
  });
  return applyMutation(user, mutation);
}

function send(res: Response, result: MutationResult, created = false) {
  res.status(result.status === "rejected" ? 422 : created ? 201 : 200).json(result);
}

syncRouter.post("/jobs/:id/check-ins", requireAuth, async (req, res) => {
  const now = new Date().toISOString();
  const body = { checkInId: randomUUID(), capturedAt: now, ...req.body };
  send(res, await runRest(req, "CHECK_IN", body), true);
});

syncRouter.post("/jobs/:id/photos", requireAuth, async (req, res) => {
  const now = new Date().toISOString();
  const body = { photoId: randomUUID(), capturedAt: now, ...req.body };
  send(res, await runRest(req, "ADD_PHOTO", body), true);
});

syncRouter.post("/jobs/:id/status", requireAuth, async (req, res) => {
  send(res, await runRest(req, "UPDATE_STATUS", { status: req.body?.status }));
});

syncRouter.get("/jobs/:id/photos/:photoId", requireAuth, async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const photoId = z.uuid().parse(req.params.photoId);
  await getJobForUser(currentUser(req), id);
  const photo = await prisma.photo.findFirst({ where: { id: photoId, jobId: id } });
  if (!photo) throw notFound("Photo");
  res.setHeader("Content-Type", photo.mimeType);
  res.setHeader("Cache-Control", "private, max-age=86400");
  createReadStream(photoPath(photo.fileName)).on("error", () => res.status(404).end()).pipe(res);
});
