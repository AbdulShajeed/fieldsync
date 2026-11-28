import type { Job } from "@/lib/types";

export type MutationType = "CHECK_IN" | "ADD_PHOTO" | "SET_SIGNATURE" | "UPDATE_STATUS" | "UPDATE_NOTES";

/** A change made on the device, waiting to be sent to the server. */
export interface OutboxItem {
  id: string;
  type: MutationType;
  entityId: string;
  /** The job version this change was based on. */
  baseVersion: number;
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  nextAttemptAt: number;
  /** `dead` items were rejected or failed too many times and need a person to look at them. */
  status: "pending" | "dead";
  lastError: string | null;
}

export interface MutationRequest {
  id: string;
  type: MutationType;
  entityId: string;
  baseVersion: number;
  clientTimestamp: string;
  payload: Record<string, unknown>;
}

export interface PushResult {
  mutationId: string;
  status: "applied" | "merged" | "rejected";
  reason?: string;
  job?: Job;
}

export interface PullResponse {
  jobs: Job[];
  activeJobIds: string[];
  serverTime: string;
}

export interface OutboxStore {
  /** Pending items, oldest first. */
  listPending(): Promise<OutboxItem[]>;
  remove(id: string): Promise<void>;
  markFailed(id: string, error: string, nextAttemptAt: number): Promise<void>;
  markDead(id: string, error: string): Promise<void>;
  /** Moves pending items for a job from one base version to another. */
  rebase(entityId: string, fromVersion: number, toVersion: number): Promise<void>;
}

export interface JobStore {
  upsertMany(jobs: Job[]): Promise<void>;
  /** Deletes local jobs that are not in `activeIds`, except the ones in `keep`. */
  removeMissing(activeIds: string[], keep: Set<string>): Promise<void>;
  /** Updates the local version of a job, only if it still equals `fromVersion`. */
  bumpVersion(id: string, fromVersion: number, toVersion: number): Promise<void>;
  getCursor(): Promise<string | null>;
  setCursor(cursor: string): Promise<void>;
}

export interface SyncTransport {
  push(mutations: MutationRequest[]): Promise<PushResult[]>;
  pull(since: string | null): Promise<PullResponse>;
}

export interface SyncReport {
  pushed: number;
  merged: number;
  rejected: number;
  pulled: number;
  pending: number;
  error: string | null;
  offline: boolean;
  authFailed: boolean;
}
