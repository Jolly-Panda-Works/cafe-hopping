export type ApiErrorKind = "network" | "timeout" | "http" | "canceled";

/** Normalized HTTP-layer error; the UI and retry policy know only this, never AxiosError. */
export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Only transient failures (network, timeout, 5xx) are worth retrying; 4xx and schema errors are not. */
export function isRetryableError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.kind === "network" || error.kind === "timeout") return true;
  return error.kind === "http" && (error.status ?? 0) >= 500;
}
