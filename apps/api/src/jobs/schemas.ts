import { z } from "zod";

export const jobStatusSchema = z.enum(["ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
export type JobStatus = z.infer<typeof jobStatusSchema>;

export const createJobSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).default(""),
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().max(30).optional(),
  address: z.string().trim().min(5).max(300),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  scheduledAt: z.coerce.date(),
  priority: z.enum(["LOW", "NORMAL", "HIGH"]).default("NORMAL"),
  assigneeId: z.uuid().nullable().optional(),
});

export const updateJobSchema = createJobSchema
  .omit({ description: true, priority: true })
  .partial()
  .extend({
    description: z.string().trim().max(2000).optional(),
    priority: z.enum(["LOW", "NORMAL", "HIGH"]).optional(),
    // Admins can cancel a job or reopen a cancelled one.
    status: z.enum(["ASSIGNED", "CANCELLED"]).optional(),
    // The version the admin was looking at. A mismatch returns 409.
    version: z.number().int().positive(),
  });

export const listJobsQuerySchema = z.object({
  status: jobStatusSchema.optional(),
});

export const idParamSchema = z.object({ id: z.uuid() });
