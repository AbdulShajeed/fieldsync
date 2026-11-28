export interface BackoffOptions {
  baseMs: number;
  maxMs: number;
  /** 0.2 means the delay is randomly moved up to 20% either way. */
  jitter: number;
}

export const DEFAULT_BACKOFF: BackoffOptions = { baseMs: 2_000, maxMs: 5 * 60_000, jitter: 0.2 };

/**
 * Exponential backoff with jitter: about 2s, 4s, 8s, ... up to 5 minutes.
 * Jitter stops many devices from retrying at the same moment after an outage.
 */
export function backoffDelay(attempt: number, options = DEFAULT_BACKOFF, random: () => number = Math.random): number {
  const exp = Math.min(options.maxMs, options.baseMs * 2 ** Math.max(0, attempt - 1));
  const spread = exp * options.jitter;
  const delay = exp - spread + random() * spread * 2;
  return Math.round(Math.min(options.maxMs, Math.max(0, delay)));
}
