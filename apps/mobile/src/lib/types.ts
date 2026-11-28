// Mirrors the API's job DTO (apps/api/src/jobs/dto.ts).

export type Role = "ADMIN" | "TECHNICIAN";
export type JobStatus = "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type Priority = "LOW" | "NORMAL" | "HIGH";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface CheckIn {
  id: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  distanceMeters: number;
  onSite: boolean;
  capturedAt: string;
}

export interface Photo {
  id: string;
  note: string;
  capturedAt: string;
  /** Server path. Null until the photo has synced. */
  url: string | null;
  /** File on the device, kept until the server copy arrives. */
  localUri?: string;
}

export interface Signature {
  svgPath: string;
  width: number;
  height: number;
  signedBy: string;
  signedAt: string;
}

export interface Job {
  id: string;
  title: string;
  description: string;
  customerName: string;
  customerPhone: string | null;
  address: string;
  lat: number;
  lng: number;
  scheduledAt: string;
  priority: Priority;
  status: JobStatus;
  notes: string;
  notesUpdatedAt: string | null;
  version: number;
  updatedAt: string;
  completedAt: string | null;
  assignee: { id: string; name: string } | null;
  signature: Signature | null;
  checkIns: CheckIn[];
  photos: Photo[];
}

export interface LocalJob extends Job {
  /** True while the device has changes for this job that are not synced yet. */
  hasPendingChanges: boolean;
}
