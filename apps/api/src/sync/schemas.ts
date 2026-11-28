import { z } from "zod";

const isoDate = z.iso.datetime({ offset: true }).transform((s) => new Date(s));

const base = {
  /** Generated on the device. Used to make retries idempotent. */
  id: z.uuid(),
  /** The job this mutation targets. */
  entityId: z.uuid(),
  /** The job version the device had when the change was made offline. */
  baseVersion: z.number().int().positive(),
  clientTimestamp: isoDate,
};

// Only straight line segments, which is what the signature pad produces.
const svgPathSchema = z
  .string()
  .min(3)
  .max(100_000)
  .regex(/^[MLml0-9.,\s-]+$/, "Signature path may only contain M and L commands");

export const mutationSchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("CHECK_IN"),
    payload: z.object({
      checkInId: z.uuid(),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracy: z.number().nonnegative().nullable().optional(),
      capturedAt: isoDate,
    }),
  }),
  z.object({
    ...base,
    type: z.literal("ADD_PHOTO"),
    payload: z.object({
      photoId: z.uuid(),
      // About 7.5 MB of image data once decoded.
      base64: z.string().min(16).max(10_000_000),
      note: z.string().trim().max(500).default(""),
      capturedAt: isoDate,
    }),
  }),
  z.object({
    ...base,
    type: z.literal("SET_SIGNATURE"),
    payload: z.object({
      signedBy: z.string().trim().min(2).max(120),
      svgPath: svgPathSchema,
      width: z.number().int().positive().max(4000),
      height: z.number().int().positive().max(4000),
      signedAt: isoDate,
    }),
  }),
  z.object({
    ...base,
    type: z.literal("UPDATE_STATUS"),
    payload: z.object({ status: z.enum(["IN_PROGRESS", "COMPLETED"]) }),
  }),
  z.object({
    ...base,
    type: z.literal("UPDATE_NOTES"),
    payload: z.object({ notes: z.string().max(5000) }),
  }),
]);

export type Mutation = z.infer<typeof mutationSchema>;
export type MutationType = Mutation["type"];

export const pushBodySchema = z.object({
  mutations: z.array(mutationSchema).min(1).max(50),
});

export const pullQuerySchema = z.object({
  since: isoDate.optional(),
});
