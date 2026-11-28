/** The server answered with an error the client should not retry as is. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** No connection, a timeout, or a temporary server problem. Safe to retry later. */
export class NetworkError extends Error {
  constructor(message = "No connection") {
    super(message);
    this.name = "NetworkError";
  }
}

export const isRetryable = (err: unknown) => err instanceof NetworkError;
export const isAuthError = (err: unknown) => err instanceof ApiError && err.status === 401;

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Something went wrong";
}
