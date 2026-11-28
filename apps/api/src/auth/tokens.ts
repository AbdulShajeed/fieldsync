import jwt, { type SignOptions } from "jsonwebtoken";
import { z } from "zod";
import { config } from "../config.js";

export const roleSchema = z.enum(["ADMIN", "TECHNICIAN"]);
export type Role = z.infer<typeof roleSchema>;

export interface AuthUser {
  id: string;
  role: Role;
  name: string;
}

const payloadSchema = z.object({
  sub: z.string(),
  role: roleSchema,
  name: z.string(),
});

export function signToken(user: AuthUser): string {
  return jwt.sign({ role: user.role, name: user.name }, config.JWT_SECRET, {
    subject: user.id,
    expiresIn: config.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

/** Returns the user for a valid token, or null for anything else. */
export function verifyToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    const payload = payloadSchema.parse(decoded);
    return { id: payload.sub, role: payload.role, name: payload.name };
  } catch {
    return null;
  }
}

const reportPayloadSchema = z.object({ purpose: z.literal("report"), jobId: z.string() });

/**
 * A short-lived token for one job's PDF report. It lets the phone open the
 * report in the system browser, which cannot send an Authorization header.
 */
export function signReportToken(jobId: string): string {
  return jwt.sign({ purpose: "report", jobId }, config.JWT_SECRET, { expiresIn: "5m" });
}

export function verifyReportToken(token: string, jobId: string): boolean {
  try {
    const payload = reportPayloadSchema.parse(jwt.verify(token, config.JWT_SECRET));
    return payload.jobId === jobId;
  } catch {
    return false;
  }
}
