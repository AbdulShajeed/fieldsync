import type { LocalJob } from "./types";

export type JobFilter = "active" | "done" | "all";

export const isActive = (job: Pick<LocalJob, "status">) => job.status === "ASSIGNED" || job.status === "IN_PROGRESS";

/** Lowercases and strips accents so "cafe" finds "Café". */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function haystack(job: LocalJob): string {
  return normalize([job.title, job.customerName, job.address, job.customerPhone ?? "", job.assignee?.name ?? ""].join("\n"));
}

/**
 * Narrows the local job list by status tab and a free-text search.
 * Every word in the query must appear somewhere in the job's title, customer,
 * address, phone or assignee, so "smith leak" finds the leak job for Smith.
 */
export function filterJobs<T extends LocalJob>(jobs: readonly T[], filter: JobFilter, query = ""): T[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return jobs.filter((job) => {
    if (filter === "active" && !isActive(job)) return false;
    if (filter === "done" && isActive(job)) return false;
    if (terms.length === 0) return true;
    const text = haystack(job);
    return terms.every((term) => text.includes(term));
  });
}
