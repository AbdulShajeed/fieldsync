import type { SQLiteDatabase } from "expo-sqlite";
import type { Job, LocalJob } from "@/lib/types";
import type { JobStore } from "@/sync/types";
import { getDb, getMeta, setMeta } from "./database";

interface JobRow {
  data: string;
  pending: number;
}

const CURSOR_KEY = "sync.cursor";

const SELECT_WITH_PENDING = `
  SELECT j.data AS data,
    EXISTS (SELECT 1 FROM outbox o WHERE o.entity_id = j.id) AS pending
  FROM jobs j`;

const toLocal = (row: JobRow): LocalJob => ({ ...(JSON.parse(row.data) as Job), hasPendingChanges: row.pending === 1 });

export async function listJobs(): Promise<LocalJob[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<JobRow>(`${SELECT_WITH_PENDING} ORDER BY j.scheduled_at ASC`);
  return rows.map(toLocal);
}

export async function getJob(id: string, db?: SQLiteDatabase): Promise<LocalJob | null> {
  const conn = db ?? (await getDb());
  const row = await conn.getFirstAsync<JobRow>(`${SELECT_WITH_PENDING} WHERE j.id = ?`, id);
  return row ? toLocal(row) : null;
}

export async function saveJob(job: Job, db?: SQLiteDatabase) {
  const conn = db ?? (await getDb());
  // Strip the UI-only flag before storing.
  const { hasPendingChanges: _ignored, ...plain } = job as LocalJob;
  await conn.runAsync(
    "INSERT OR REPLACE INTO jobs (id, data, status, scheduled_at, version) VALUES (?, ?, ?, ?, ?)",
    plain.id,
    JSON.stringify(plain),
    plain.status,
    plain.scheduledAt,
    plain.version,
  );
}

/** SQLite implementation of the sync engine's JobStore. */
export const jobStore: JobStore = {
  async upsertMany(jobs) {
    if (jobs.length === 0) return;
    const db = await getDb();
    await db.withExclusiveTransactionAsync(async (tx) => {
      for (const job of jobs) await saveJob(job, tx);
    });
  },

  async removeMissing(activeIds, keep) {
    const db = await getDb();
    const allowed = new Set([...activeIds, ...keep]);
    const rows = await db.getAllAsync<{ id: string }>("SELECT id FROM jobs");
    for (const { id } of rows) {
      if (!allowed.has(id)) await db.runAsync("DELETE FROM jobs WHERE id = ?", id);
    }
  },

  async bumpVersion(id, fromVersion, toVersion) {
    const db = await getDb();
    const job = await getJob(id, db);
    if (!job || job.version !== fromVersion) return;
    await saveJob({ ...job, version: toVersion }, db);
  },

  getCursor: () => getMeta(CURSOR_KEY),
  setCursor: (cursor) => setMeta(CURSOR_KEY, cursor),
};
