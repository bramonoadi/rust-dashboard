import type { ApiResponse } from "@/types/api"

/** An error the API answered with, carrying its HTTP status and message. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "ApiError"
    this.status = status
  }
}

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api"

/**
 * Calls the Rust API and unwraps `{ success, data, message }`.
 * Throws ApiError for any non-success answer, so callers only see data.
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection.")
  }

  let body: ApiResponse<T> | null = null
  try {
    body = (await response.json()) as ApiResponse<T>
  } catch {
    // Not JSON (a proxy error page, for example); handled below.
  }

  if (!response.ok || !body?.success) {
    throw new ApiError(response.status, body?.message ?? `Request failed (${response.status})`)
  }
  return body.data as T
}

export const api = {
  get: <T>(path: string): Promise<T> => apiRequest<T>(path),
  post: <T>(path: string, data?: unknown): Promise<T> =>
    apiRequest<T>(path, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data) }),
  put: <T>(path: string, data: unknown): Promise<T> =>
    apiRequest<T>(path, { method: "PUT", body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown): Promise<T> =>
    apiRequest<T>(path, { method: "PATCH", body: JSON.stringify(data) }),
  delete: <T>(path: string): Promise<T> => apiRequest<T>(path, { method: "DELETE" }),
}

/** `?a=1&b=x` from an object, skipping empty values; "" when nothing is set. */
export function toQueryString(params: object): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value))
  }
  const qs = search.toString()
  return qs ? `?${qs}` : ""
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong"
}
