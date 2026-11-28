import type { Prisma } from "../generated/prisma/client.js";
import { ON_SITE_RADIUS_M } from "../lib/geo.js";

export const jobInclude = {
  assignee: { select: { id: true, name: true } },
  checkIns: { orderBy: { capturedAt: "asc" } },
  photos: { orderBy: { capturedAt: "asc" } },
} satisfies Prisma.JobInclude;

export type JobWithRelations = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

/** The shape of a job as the mobile app sees it. */
export function toJobDTO(job: JobWithRelations) {
  return {
    id: job.id,
    title: job.title,
    description: job.description,
    customerName: job.customerName,
    customerPhone: job.customerPhone,
    address: job.address,
    lat: job.lat,
    lng: job.lng,
    scheduledAt: job.scheduledAt.toISOString(),
    priority: job.priority,
    status: job.status,
    notes: job.notes,
    notesUpdatedAt: job.notesUpdatedAt?.toISOString() ?? null,
    version: job.version,
    updatedAt: job.updatedAt.toISOString(),
    completedAt: job.completedAt?.toISOString() ?? null,
    assignee: job.assignee,
    signature:
      job.signatureSvg && job.signedBy && job.signedAt
        ? {
            svgPath: job.signatureSvg,
            width: job.signatureWidth ?? 300,
            height: job.signatureHeight ?? 150,
            signedBy: job.signedBy,
            signedAt: job.signedAt.toISOString(),
          }
        : null,
    checkIns: job.checkIns.map((c) => ({
      id: c.id,
      lat: c.lat,
      lng: c.lng,
      accuracy: c.accuracy,
      distanceMeters: Math.round(c.distanceMeters),
      onSite: c.distanceMeters <= ON_SITE_RADIUS_M,
      capturedAt: c.capturedAt.toISOString(),
    })),
    photos: job.photos.map((p) => ({
      id: p.id,
      note: p.note,
      capturedAt: p.capturedAt.toISOString(),
      url: `/jobs/${job.id}/photos/${p.id}`,
    })),
  };
}

export type JobDTO = ReturnType<typeof toJobDTO>;
