import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

/**
 * Local SQLite database. It is the source of truth for the UI: screens read
 * from here, and the sync engine keeps it in step with the server.
 */

const MIGRATIONS: string[] = [
  `
  CREATE TABLE jobs (
    id TEXT PRIMARY KEY NOT NULL,
    data TEXT NOT NULL,
    status TEXT NOT NULL,
    scheduled_at TEXT NOT NULL,
    version INTEGER NOT NULL
  );
  CREATE INDEX jobs_scheduled ON jobs (scheduled_at);

  CREATE TABLE outbox (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    base_version INTEGER NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    last_error TEXT
  );
  CREATE INDEX outbox_order ON outbox (status, created_at);

  CREATE TABLE meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  dbPromise ??= open();
  return dbPromise;
}

async function open() {
  const db = await SQLite.openDatabaseAsync("fieldsync.db");
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  await migrate(db);
  return db;
}

/**
 * Runs `task` in one transaction. Phones use an exclusive transaction, which
 * blocks other queries until it finishes. Web does not support that, so it
 * falls back to a plain transaction on the same connection.
 */
export async function inTransaction(
  db: SQLite.SQLiteDatabase,
  task: (tx: SQLite.SQLiteDatabase) => Promise<void>,
): Promise<void> {
  if (Platform.OS === "web") {
    await db.withTransactionAsync(() => task(db));
    return;
  }
  await db.withExclusiveTransactionAsync((tx) => task(tx as unknown as SQLite.SQLiteDatabase));
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await inTransaction(db, async (tx) => {
      await tx.execAsync(MIGRATIONS[v]!);
      await tx.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}

/** Wipes everything. Used on sign out so the next user starts clean. */
export async function clearLocalData() {
  const db = await getDb();
  await db.execAsync("DELETE FROM jobs; DELETE FROM outbox; DELETE FROM meta;");
}

export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM meta WHERE key = ?", key);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string) {
  const db = await getDb();
  await db.runAsync("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)", key, value);
}
