import axios, { isAxiosError, isCancel, type AxiosInstance } from "axios";

import { ApiError } from "./api-error";

/** Inlined at build time (NEXT_PUBLIC_). Empty = local (mock) services. */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || undefined;

function toApiError(error: unknown): unknown {
  if (isCancel(error)) return new ApiError("canceled", "درخواست لغو شد");
  if (!isAxiosError(error)) return error;
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return new ApiError("timeout", "پاسخ سرور دیر رسید");
  }
  if (error.response) {
    return new ApiError("http", `HTTP ${error.response.status}`, error.response.status);
  }
  return new ApiError("network", "اتصال به سرور برقرار نشد");
}

export function createHttpClient({ baseURL, timeout = 10_000 }: { baseURL: string; timeout?: number }): AxiosInstance {
  const client = axios.create({ baseURL, timeout, headers: { Accept: "application/json" } });
  // Auth later: client.interceptors.request.use(...) for the Authorization header.
  client.interceptors.response.use(undefined, (error: unknown) => Promise.reject(toApiError(error)));
  return client;
}

let sharedClient: AxiosInstance | undefined;

/** Single axios instance for API_BASE_URL; modules inject it into their HTTP services. */
export function getHttpClient(): AxiosInstance {
  if (!API_BASE_URL) throw new Error("NEXT_PUBLIC_API_BASE_URL تنظیم نشده است");
  return (sharedClient ??= createHttpClient({ baseURL: API_BASE_URL }));
}
