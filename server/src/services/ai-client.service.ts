import axios, { AxiosError, type AxiosInstance } from "axios";
import { ENV } from "../config/env.js";

export class AIServiceError extends Error {
  public readonly statusCode: number;
  public readonly path: string;
  public readonly isRetryable: boolean;

  constructor(
    message: string,
    path: string,
    statusCode = 503,
    isRetryable = true,
  ) {
    super(message);
    this.name = "AIServiceError";
    this.path = path;
    this.statusCode = statusCode;
    this.isRetryable = isRetryable;
  }
}

export interface AICallOptions {
  timeoutMs?: number;
  context?: string;
}

export interface AIFallbackResult<T> {
  data: T;
  source: "ai" | "fallback";
}

const aiHttpClient: AxiosInstance = axios.create({
  baseURL: ENV.aiServiceUrl,
  timeout: ENV.aiServiceTimeoutMs,
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": ENV.aiServiceApiKey,
  },
});

function normalizeAxiosError(error: unknown, path: string): AIServiceError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string }>;
    const status = axiosErr.response?.status ?? 503;
    const detail =
      axiosErr.response?.data?.detail ??
      axiosErr.message ??
      "AI service request failed";
    const isRetryable =
      !axiosErr.response || status >= 500 || axiosErr.code === "ECONNABORTED";

    return new AIServiceError(detail, path, status, isRetryable);
  }

  const message =
    error instanceof Error ? error.message : "Unknown AI service error";
  return new AIServiceError(message, path, 503, true);
}

/**
 * Send a typed POST request to the Python FastAPI AI service.
 * Throws AIServiceError on network failure, timeout, or non-2xx status.
 */
export async function callAI<TResponse, TRequest = unknown>(
  path: string,
  body: TRequest,
  options?: AICallOptions,
): Promise<TResponse> {
  try {
    const response = await aiHttpClient.post<TResponse>(path, body, {
      timeout: options?.timeoutMs ?? ENV.aiServiceTimeoutMs,
    });
    return response.data;
  } catch (error) {
    throw normalizeAxiosError(error, path);
  }
}

/**
 * Execute an AI service call with automatic deterministic fallback.
 * Guarantees Express routes never fail with 500 if FastAPI is offline,
 * timed out, or missing an API key.
 */
export async function callAIWithFallback<TResponse, TRequest = unknown>(
  path: string,
  body: TRequest,
  fallbackFn: () => TResponse | Promise<TResponse>,
  options?: AICallOptions,
): Promise<AIFallbackResult<TResponse>> {
  try {
    const data = await callAI<TResponse, TRequest>(path, body, options);
    return { data, source: "ai" };
  } catch (error) {
    const normalized =
      error instanceof AIServiceError
        ? error
        : normalizeAxiosError(error, path);
    const label = options?.context ? ` [${options.context}]` : "";

    console.warn(
      `[AI-Client]${label} Fallback triggered for ${path} (status=${normalized.statusCode}): ${normalized.message}`,
    );

    const fallbackData = await fallbackFn();
    return { data: fallbackData, source: "fallback" };
  }
}

/**
 * Check connectivity and readiness of the Python FastAPI service.
 */
export async function checkAIServiceHealth(): Promise<{
  reachable: boolean;
  status?: string;
  version?: string;
}> {
  try {
    const response = await aiHttpClient.get<{
      status: string;
      version: string;
    }>("/health", { timeout: 5_000 });
    return {
      reachable: true,
      status: response.data.status,
      version: response.data.version,
    };
  } catch {
    return { reachable: false };
  }
}
