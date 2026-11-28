import { create } from "zustand";

export type SyncState = "idle" | "syncing" | "offline" | "error";

interface SyncStatus {
  state: SyncState;
  online: boolean;
  pending: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export const useSyncStatus = create<SyncStatus>(() => ({
  state: "idle",
  online: true,
  pending: 0,
  lastSyncedAt: null,
  lastError: null,
}));
