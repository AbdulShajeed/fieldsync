import { EventEmitter } from "node:events";

export interface JobChangedEvent {
  jobId: string;
  version: number;
  assigneeId: string | null;
  /** Set when a job moved from one technician to another. */
  previousAssigneeId?: string | null;
}

export interface JobAssignedEvent {
  jobId: string;
  title: string;
  assigneeId: string;
}

/**
 * In-process event bus. Services publish here and the realtime and push
 * modules subscribe, so business logic never talks to sockets directly.
 */
export const jobEvents = new EventEmitter<{
  changed: [JobChangedEvent];
  assigned: [JobAssignedEvent];
}>();
