import type { AuthUser } from "../auth/tokens.js";
import { prisma } from "../db.js";
import { jobEvents } from "../events.js";
import { forbidden, HttpError, notFound } from "../lib/errors.js";
import { type JobWithRelations, jobInclude, toJobDTO } from "./dto.js";
import type { createJobSchema, JobStatus, updateJobSchema } from "./schemas.js";
import type { z } from "zod";

export async function loadJob(id: string): Promise<JobWithRelations> {
  const job = await prisma.job.findUnique({ where: { id }, include: jobInclude });
  if (!job) throw notFound("Job");
  return job;
}

export function assertCanAccess(user: AuthUser, job: { assigneeId: string | null }) {
  if (user.role === "ADMIN") return;
  if (job.assigneeId !== user.id) throw forbidden("This job is not assigned to you");
}

export async function getJobForUser(user: AuthUser, id: string) {
  const job = await loadJob(id);
  assertCanAccess(user, job);
  return job;
}

export async function listJobsForUser(user: AuthUser, filter: { status?: JobStatus }) {
  return prisma.job.findMany({
    where: {
      ...(user.role === "TECHNICIAN" ? { assigneeId: user.id } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    },
    include: jobInclude,
    orderBy: { scheduledAt: "asc" },
  });
}

async function assertTechnician(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!user || user.role !== "TECHNICIAN") {
    throw new HttpError(400, "Jobs can only be assigned to a technician");
  }
}

export async function createJob(admin: AuthUser, input: z.infer<typeof createJobSchema>) {
  if (input.assigneeId) await assertTechnician(input.assigneeId);

  const job = await prisma.job.create({
    data: { ...input, assigneeId: input.assigneeId ?? null, createdById: admin.id },
    include: jobInclude,
  });

  jobEvents.emit("changed", { jobId: job.id, version: job.version, assigneeId: job.assigneeId });
  if (job.assigneeId) {
    jobEvents.emit("assigned", { jobId: job.id, title: job.title, assigneeId: job.assigneeId });
  }
  return job;
}

export async function updateJob(id: string, input: z.infer<typeof updateJobSchema>) {
  const { version, ...changes } = input;
  const current = await loadJob(id);

  if (current.version !== version) {
    throw new HttpError(409, "This job was changed by someone else. Reload and try again.", {
      job: toJobDTO(current),
    });
  }
  if (changes.assigneeId) await assertTechnician(changes.assigneeId);
  if (changes.status === "ASSIGNED" && current.status !== "CANCELLED") {
    throw new HttpError(400, "Only a cancelled job can be reopened");
  }

  // The version check in `where` makes the write atomic: if another request
  // won the race, no row matches and we report a conflict.
  const result = await prisma.job.updateMany({
    where: { id, version },
    data: { ...changes, version: { increment: 1 } },
  });
  if (result.count === 0) {
    throw new HttpError(409, "This job was changed by someone else. Reload and try again.", {
      job: toJobDTO(await loadJob(id)),
    });
  }

  const job = await loadJob(id);
  const reassigned = changes.assigneeId !== undefined && changes.assigneeId !== current.assigneeId;
  jobEvents.emit("changed", {
    jobId: job.id,
    version: job.version,
    assigneeId: job.assigneeId,
    previousAssigneeId: reassigned ? current.assigneeId : undefined,
  });
  if (reassigned && job.assigneeId) {
    jobEvents.emit("assigned", { jobId: job.id, title: job.title, assigneeId: job.assigneeId });
  }
  return job;
}
