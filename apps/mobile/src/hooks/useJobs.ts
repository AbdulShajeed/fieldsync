import { useQuery } from "@tanstack/react-query";
import { getJob, listJobs } from "@/db/jobsRepo";
import { listOutbox } from "@/db/outboxRepo";

// These read from the local database, never the network, so they work offline.
// The sync runtime invalidates them after every sync.

export function useJobs() {
  return useQuery({ queryKey: ["local", "jobs"], queryFn: listJobs, staleTime: Infinity });
}

export function useJob(id: string) {
  return useQuery({ queryKey: ["local", "job", id], queryFn: () => getJob(id), staleTime: Infinity });
}

export function useOutbox() {
  return useQuery({ queryKey: ["local", "outbox"], queryFn: listOutbox, staleTime: Infinity });
}
