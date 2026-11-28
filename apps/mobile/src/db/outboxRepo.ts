import type { SQLiteDatabase } from "expo-sqlite";
import type { MutationType, OutboxItem, OutboxStore } from "@/sync/types";
import { getDb } from "./database";

interface OutboxRow {
  id: string;
  type: MutationType;
  entity_id: string;
  base_version: number;
  payload: string;
  created_at: number;
  attempts: number;
  next_attempt_at: number;
  status: "pending" | "dead";
  last_error: string | null;
}

const toItem = (r: OutboxRow): OutboxItem => ({
  id: r.id,
  type: r.type,
  entityId: r.entity_id,
  baseVersion: r.base_version,
  payload: JSON.parse(r.payload) as Record<string, unknown>,
  createdAt: r.created_at,
  attempts: r.attempts,
  nextAttemptAt: r.next_attempt_at,
  status: r.status,
  lastError: r.last_error,
});

export async function enqueue(
  item: Pick<OutboxItem, "id" | "type" | "entityId" | "baseVersion" | "payload" | "createdAt">,
  db?: SQLiteDatabase,
) {
  const conn = db ?? (await getDb());
  await conn.runAsync(
    "INSERT INTO outbox (id, type, entity_id, base_version, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    item.id,
    item.type,
    item.entityId,
    item.baseVersion,
    JSON.stringify(item.payload),
    item.createdAt,
  );
}

/** Everything in the queue, for the Sync screen. Photo data is left out to keep it light. */
export async function listOutbox(): Promise<(Omit<OutboxItem, "payload"> & { jobTitle: string | null })[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Omit<OutboxRow, "payload"> & { job_title: string | null }>(`
    SELECT o.id, o.type, o.entity_id, o.base_version, o.created_at, o.attempts,
      o.next_attempt_at, o.status, o.last_error, json_extract(j.data, '$.title') AS job_title
    FROM outbox o LEFT JOIN jobs j ON j.id = o.entity_id
    ORDER BY o.created_at ASC`);
  return rows.map((r) => ({ ...toItem({ ...r, payload: "{}" }), jobTitle: r.job_title }));
}

export async function discard(id: string) {
  const db = await getDb();
  await db.runAsync("DELETE FROM outbox WHERE id = ?", id);
}

/** Puts a dead or waiting item back at the front of the line. */
export async function retryNow(id: string) {
  const db = await getDb();
  await db.runAsync(
    "UPDATE outbox SET status = 'pending', attempts = 0, next_attempt_at = 0, last_error = NULL WHERE id = ?",
    id,
  );
}

/** SQLite implementation of the sync engine's OutboxStore. */
export const outboxStore: OutboxStore = {
  async listPending() {
    const db = await getDb();
    const rows = await db.getAllAsync<OutboxRow>(
      "SELECT * FROM outbox WHERE status = 'pending' ORDER BY created_at ASC",
    );
    return rows.map(toItem);
  },
  async remove(id) {
    const db = await getDb();
    await db.runAsync("DELETE FROM outbox WHERE id = ?", id);
  },
  async markFailed(id, error, nextAttemptAt) {
    const db = await getDb();
    await db.runAsync(
      "UPDATE outbox SET attempts = attempts + 1, next_attempt_at = ?, last_error = ? WHERE id = ?",
      nextAttemptAt,
      error,
      id,
    );
  },
  async markDead(id, error) {
    const db = await getDb();
    await db.runAsync("UPDATE outbox SET status = 'dead', last_error = ? WHERE id = ?", error, id);
  },
  async rebase(entityId, fromVersion, toVersion) {
    const db = await getDb();
    await db.runAsync(
      "UPDATE outbox SET base_version = ? WHERE entity_id = ? AND base_version = ? AND status = 'pending'",
      toVersion,
      entityId,
      fromVersion,
    );
  },
};
