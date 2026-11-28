import NetInfo from "@react-native-community/netinfo";
import type { QueryClient } from "@tanstack/react-query";
import { AppState } from "react-native";
import { jobStore } from "@/db/jobsRepo";
import { outboxStore } from "@/db/outboxRepo";
import { useAuth } from "@/store/auth";
import { useSyncStatus } from "@/store/sync";
import { SyncEngine } from "./engine";
import { httpTransport } from "./transport";

/**
 * Wires the sync engine to the app: runs it when the app comes online, comes
 * to the foreground, on a timer, and shortly after any local change.
 */

const engine = new SyncEngine({ outbox: outboxStore, jobs: jobStore, transport: httpTransport });

const PERIODIC_MS = 60_000;
const DEBOUNCE_MS = 400;

let queryClient: QueryClient | null = null;
let debounce: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

async function runSync() {
  if (!useAuth.getState().token) return;
  const status = useSyncStatus.getState();
  if (!status.online) {
    useSyncStatus.setState({ state: "offline" });
    return;
  }

  useSyncStatus.setState({ state: "syncing" });
  const report = await engine.sync();

  if (report.authFailed) {
    await useAuth.getState().signOut();
    return;
  }

  useSyncStatus.setState({
    state: report.offline ? "offline" : report.error ? "error" : "idle",
    pending: report.pending,
    lastError: report.error,
    ...(report.error ? {} : { lastSyncedAt: new Date().toISOString() }),
  });
  await queryClient?.invalidateQueries();

  // Items waiting on backoff: check again soon instead of waiting for the timer.
  if (retryTimer) clearTimeout(retryTimer);
  if (report.pending > 0) retryTimer = setTimeout(() => requestSync(), 15_000);
}

/** Ask for a sync. Calls close together are merged into one run. */
export function requestSync() {
  if (debounce) clearTimeout(debounce);
  debounce = setTimeout(() => {
    debounce = null;
    void runSync();
  }, DEBOUNCE_MS);
}

/** Call after writing to the local database so screens refresh and a sync is queued. */
export async function afterLocalChange() {
  await queryClient?.invalidateQueries();
  const pending = (await outboxStore.listPending()).length;
  useSyncStatus.setState({ pending });
  requestSync();
}

export function startSyncRuntime(client: QueryClient): () => void {
  queryClient = client;

  const unsubscribeNet = NetInfo.addEventListener((net) => {
    const online = net.isConnected === true && net.isInternetReachable !== false;
    const wasOnline = useSyncStatus.getState().online;
    useSyncStatus.setState({ online, ...(online ? {} : { state: "offline" }) });
    if (online && !wasOnline) requestSync();
  });

  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") requestSync();
  });

  const interval = setInterval(requestSync, PERIODIC_MS);
  requestSync();

  return () => {
    unsubscribeNet();
    appState.remove();
    clearInterval(interval);
    if (debounce) clearTimeout(debounce);
    if (retryTimer) clearTimeout(retryTimer);
  };
}
