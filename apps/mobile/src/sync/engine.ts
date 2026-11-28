import { errorMessage, isAuthError, isRetryable } from "@/lib/errors";
import type { Job } from "@/lib/types";
import { type BackoffOptions, backoffDelay, DEFAULT_BACKOFF } from "./backoff";
import type { JobStore, MutationRequest, OutboxItem, OutboxStore, SyncReport, SyncTransport } from "./types";

export interface SyncEngineOptions {
  outbox: OutboxStore;
  jobs: JobStore;
  transport: SyncTransport;
  now?: () => number;
  random?: () => number;
  backoff?: BackoffOptions;
  /** Max items per push request. */
  batchSize?: number;
  /** Rough cap on the JSON size of one push request, so photo batches stay small. */
  maxBatchBytes?: number;
  /** After this many failed attempts an item is parked as dead. */
  maxAttempts?: number;
}

const MAX_ROUNDS = 20;

/**
 * Picks the next items to send. Keeps the original order per job: if an
 * older change for a job is waiting on backoff, newer changes for that same
 * job wait too. Otherwise "complete" could reach the server before "signature".
 */
export function selectReady(
  pending: OutboxItem[],
  now: number,
  { limit, maxBytes }: { limit: number; maxBytes: number },
): OutboxItem[] {
  const blocked = new Set<string>();
  const ready: OutboxItem[] = [];
  let bytes = 0;

  for (const item of [...pending].sort((a, b) => a.createdAt - b.createdAt)) {
    if (blocked.has(item.entityId)) continue;
    if (item.nextAttemptAt > now) {
      blocked.add(item.entityId);
      continue;
    }
    const size = JSON.stringify(item.payload).length;
    if (ready.length > 0 && (ready.length >= limit || bytes + size > maxBytes)) break;
    ready.push(item);
    bytes += size;
  }
  return ready;
}

export function toRequest(item: OutboxItem): MutationRequest {
  return {
    id: item.id,
    type: item.type,
    entityId: item.entityId,
    baseVersion: item.baseVersion,
    clientTimestamp: new Date(item.createdAt).toISOString(),
    payload: item.payload,
  };
}

/**
 * Pushes queued changes, then pulls server changes.
 *
 * - Runs one sync at a time. Calling sync() while one is running returns the same promise.
 * - Network errors leave items in the queue with exponential backoff.
 * - Server rejections park the item as dead so it does not block the queue.
 * - Server copies of a job are only written locally once that job has no
 *   pending changes left, so the user never sees their own edit disappear.
 */
export class SyncEngine {
  private inFlight: Promise<SyncReport> | null = null;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly backoff: BackoffOptions;
  private readonly batchSize: number;
  private readonly maxBatchBytes: number;
  private readonly maxAttempts: number;

  constructor(private readonly deps: SyncEngineOptions) {
    this.now = deps.now ?? Date.now;
    this.random = deps.random ?? Math.random;
    this.backoff = deps.backoff ?? DEFAULT_BACKOFF;
    this.batchSize = deps.batchSize ?? 10;
    this.maxBatchBytes = deps.maxBatchBytes ?? 6_000_000;
    this.maxAttempts = deps.maxAttempts ?? 8;
  }

  get isRunning() {
    return this.inFlight !== null;
  }

  sync(): Promise<SyncReport> {
    if (!this.inFlight) {
      this.inFlight = this.run().finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }

  private async run(): Promise<SyncReport> {
    const { outbox, jobs, transport } = this.deps;
    const report: SyncReport = {
      pushed: 0,
      merged: 0,
      rejected: 0,
      pulled: 0,
      pending: 0,
      error: null,
      offline: false,
      authFailed: false,
    };
    // Latest server copy of each job we heard about during this sync.
    const snapshots = new Map<string, Job>();
    const remember = (job: Job) => {
      const known = snapshots.get(job.id);
      if (!known || job.version >= known.version) snapshots.set(job.id, job);
    };

    try {
      const pushOk = await this.pushAll(report, remember);
      if (pushOk) {
        const pull = await transport.pull(await jobs.getCursor());
        pull.jobs.forEach(remember);
        const pending = await this.pendingEntityIds();
        await jobs.upsertMany([...snapshots.values()].filter((j) => !pending.has(j.id)));
        await jobs.removeMissing(pull.activeJobIds, pending);
        await jobs.setCursor(pull.serverTime);
        report.pulled = pull.jobs.length;
        snapshots.clear();
      }
    } catch (err) {
      report.error = errorMessage(err);
      report.offline = isRetryable(err);
      report.authFailed = isAuthError(err);
    }

    // Still save what we learned from push results if the pull failed.
    if (snapshots.size > 0) {
      const pending = await this.pendingEntityIds();
      await jobs.upsertMany([...snapshots.values()].filter((j) => !pending.has(j.id)));
    }

    report.pending = (await outbox.listPending()).length;
    return report;
  }

  /** Returns false when the push stopped because the device is offline. */
  private async pushAll(report: SyncReport, remember: (job: Job) => void): Promise<boolean> {
    const { outbox, jobs, transport } = this.deps;

    for (let round = 0; round < MAX_ROUNDS; round++) {
      const batch = selectReady(await outbox.listPending(), this.now(), {
        limit: this.batchSize,
        maxBytes: this.maxBatchBytes,
      });
      if (batch.length === 0) return true;

      let results;
      try {
        results = await transport.push(batch.map(toRequest));
      } catch (err) {
        if (isAuthError(err)) throw err;
        for (const item of batch) await this.fail(item, errorMessage(err));
        report.error = errorMessage(err);
        if (isRetryable(err)) {
          report.offline = true;
          return false;
        }
        // The whole batch was refused (for example a validation bug). Those
        // items now back off, so carry on and still pull fresh data.
        return true;
      }

      const byId = new Map(results.map((r) => [r.mutationId, r]));
      for (const item of batch) {
        const result = byId.get(item.id);
        if (!result) {
          await this.fail(item, "Server did not return a result");
          continue;
        }
        if (result.status === "rejected") {
          await outbox.markDead(item.id, result.reason ?? "Rejected by the server");
          report.rejected++;
        } else {
          await outbox.remove(item.id);
          report.pushed++;
          if (result.status === "merged") report.merged++;
        }
        if (result.job) {
          remember(result.job);
          // Our change applied cleanly, so the version only moved because of
          // us. Later changes made on top of it should use the new version.
          if (result.status === "applied") {
            await outbox.rebase(item.entityId, item.baseVersion, result.job.version);
            await jobs.bumpVersion(item.entityId, item.baseVersion, result.job.version);
          }
        }
      }
    }
    return true;
  }

  private async fail(item: OutboxItem, error: string) {
    const attempts = item.attempts + 1;
    if (attempts >= this.maxAttempts) {
      await this.deps.outbox.markDead(item.id, `Gave up after ${attempts} attempts: ${error}`);
      return;
    }
    await this.deps.outbox.markFailed(item.id, error, this.now() + backoffDelay(attempts, this.backoff, this.random));
  }

  private async pendingEntityIds() {
    return new Set((await this.deps.outbox.listPending()).map((i) => i.entityId));
  }
}
