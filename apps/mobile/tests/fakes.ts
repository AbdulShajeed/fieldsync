import type { Job } from "@/lib/types";
import type { JobStore, MutationRequest, OutboxItem, OutboxStore, PullResponse, PushResult, SyncTransport } from "@/sync/types";

export function makeJob(id: string, over: Partial<Job> = {}): Job {
  return {
    id,
    title: `Job ${id}`,
    description: "",
    customerName: "Customer",
    customerPhone: null,
    address: "Somewhere",
    lat: 0,
    lng: 0,
    scheduledAt: "2026-01-01T10:00:00.000Z",
    priority: "NORMAL",
    status: "ASSIGNED",
    notes: "",
    notesUpdatedAt: null,
    version: 1,
    updatedAt: "2026-01-01T09:00:00.000Z",
    completedAt: null,
    assignee: null,
    signature: null,
    checkIns: [],
    photos: [],
    ...over,
  };
}

let seq = 0;
export function makeItem(entityId: string, over: Partial<OutboxItem> = {}): OutboxItem {
  seq++;
  return {
    id: `m${seq}`,
    type: "UPDATE_NOTES",
    entityId,
    baseVersion: 1,
    payload: { notes: `n${seq}` },
    createdAt: seq,
    attempts: 0,
    nextAttemptAt: 0,
    status: "pending",
    lastError: null,
    ...over,
  };
}

export class MemoryOutbox implements OutboxStore {
  items: OutboxItem[];
  constructor(items: OutboxItem[] = []) {
    this.items = items.map((i) => ({ ...i }));
  }
  async listPending() {
    return this.items.filter((i) => i.status === "pending").sort((a, b) => a.createdAt - b.createdAt);
  }
  async remove(id: string) {
    this.items = this.items.filter((i) => i.id !== id);
  }
  async markFailed(id: string, error: string, nextAttemptAt: number) {
    const item = this.get(id);
    item.attempts++;
    item.lastError = error;
    item.nextAttemptAt = nextAttemptAt;
  }
  async markDead(id: string, error: string) {
    const item = this.get(id);
    item.status = "dead";
    item.lastError = error;
  }
  async rebase(entityId: string, from: number, to: number) {
    for (const i of this.items) {
      if (i.entityId === entityId && i.baseVersion === from && i.status === "pending") i.baseVersion = to;
    }
  }
  get(id: string) {
    const item = this.items.find((i) => i.id === id);
    if (!item) throw new Error(`no item ${id}`);
    return item;
  }
}

export class MemoryJobs implements JobStore {
  jobs = new Map<string, Job>();
  cursor: string | null = null;
  constructor(jobs: Job[] = []) {
    for (const j of jobs) this.jobs.set(j.id, j);
  }
  async upsertMany(jobs: Job[]) {
    for (const j of jobs) this.jobs.set(j.id, j);
  }
  async removeMissing(activeIds: string[], keep: Set<string>) {
    for (const id of [...this.jobs.keys()]) {
      if (!activeIds.includes(id) && !keep.has(id)) this.jobs.delete(id);
    }
  }
  async bumpVersion(id: string, from: number, to: number) {
    const job = this.jobs.get(id);
    if (job && job.version === from) this.jobs.set(id, { ...job, version: to });
  }
  async getCursor() {
    return this.cursor;
  }
  async setCursor(c: string) {
    this.cursor = c;
  }
}

type PushHandler = (mutations: MutationRequest[]) => Promise<PushResult[]> | PushResult[];

export class FakeTransport implements SyncTransport {
  pushed: MutationRequest[][] = [];
  pulls: (string | null)[] = [];
  pullResponse: PullResponse = { jobs: [], activeJobIds: [], serverTime: "2026-01-01T12:00:00.000Z" };
  pullError: Error | null = null;

  constructor(private handler: PushHandler = (ms) => ms.map((m) => ({ mutationId: m.id, status: "applied" }))) {}

  async push(mutations: MutationRequest[]) {
    this.pushed.push(mutations);
    return this.handler(mutations);
  }
  async pull(since: string | null) {
    this.pulls.push(since);
    if (this.pullError) throw this.pullError;
    return this.pullResponse;
  }
}
