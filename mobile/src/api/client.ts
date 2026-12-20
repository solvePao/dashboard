import { logger } from "../lib/logger";

function createRequestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `mobile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function safeRoute(path: string): string {
  const segments = path.split("?", 1)[0].split("/").filter(Boolean);
  return segments.length > 2 ? `/${segments.slice(0, 2).join("/")}/:route` : `/${segments.join("/")}`;
}

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8787";

if (!import.meta.env.VITE_API_URL && import.meta.env.PROD) {
  logger.error("api", "VITE_API_URL is missing; using the local backend URL");
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export async function apiClient<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const requestId = createRequestId();
  const startedAt = performance.now();
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(options.headers || {});
  headers.set("X-Request-ID", requestId);

  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const raw = await res.text().catch((error: unknown) => {
      if (res.ok) {
        logger.error("api", "successful response body could not be read", {
          requestId,
          method: options.method || "GET",
          route: safeRoute(path),
          status: res.status,
          durationMs: Math.round(performance.now() - startedAt),
          error,
        });
      }
      return "";
    });
    let body: (Record<string, unknown> & { error?: string }) | null = null;
    if (raw) {
      try {
        body = JSON.parse(raw) as Record<string, unknown> & { error?: string };
      } catch (error) {
        body = null;
        if (res.ok) {
          logger.error("api", "successful response was not valid JSON", {
            requestId,
            method: options.method || "GET",
            route: safeRoute(path),
            status: res.status,
            durationMs: Math.round(performance.now() - startedAt),
            error,
          });
        }
      }
    }

    if (!res.ok) {
      const errorMessage =
        (body && typeof body.error === "string" && body.error) ||
        `Request failed with status ${res.status}`;
      if (res.status >= 500) {
        logger.error("api", "backend request failed", {
          requestId,
          method: options.method || "GET",
          route: safeRoute(path),
          status: res.status,
          durationMs: Math.round(performance.now() - startedAt),
          error: errorMessage,
        });
      }
      throw new ApiError(errorMessage, res.status, body);
    }

    if (res.status === 204 || !raw) {
      return undefined as T;
    }

    return body as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    const isAborted =
      Boolean(options.signal?.aborted) ||
      (err instanceof Error && (err.name === "AbortError" || err.message.toLowerCase().includes("aborted")));
    if (isAborted) {
      throw new ApiError("Request aborted", 0);
    }
    const message = err instanceof Error ? err.message : "Network error occurred";
    logger.error("api", "network request failed", {
      requestId,
      method: options.method || "GET",
      route: safeRoute(path),
      durationMs: Math.round(performance.now() - startedAt),
      error: err,
    });
    throw new ApiError(message, 0);
  }
}

