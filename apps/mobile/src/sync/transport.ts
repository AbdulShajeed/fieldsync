import { api } from "@/lib/api";
import type { PullResponse, PushResult, SyncTransport } from "./types";

export const httpTransport: SyncTransport = {
  async push(mutations) {
    const res = await api<{ results: PushResult[] }>("/sync/push", {
      method: "POST",
      body: { mutations },
      timeoutMs: 60_000,
    });
    return res.results;
  },
  async pull(since) {
    const query = since ? `?since=${encodeURIComponent(since)}` : "";
    return api<PullResponse>(`/sync/pull${query}`);
  },
};
