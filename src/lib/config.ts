export interface ServerConfig {
  geminiApiKey: string;
  geminiModel: string;
  timeoutMs: number;
  maxRetries: number;
  rateLimitMax: number;
  rateLimitWindowMs: number;
}

export interface HealthConfigStatus {
  status: "ok";
  geminiConfigured: boolean;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  timestamp: string;
}

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RATE_LIMIT_MAX = 20;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;

function parseBoundedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function getServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  const apiKey = (env.GEMINI_API_KEY ?? "").trim();
  const model = (env.GEMINI_MODEL ?? "").trim() || DEFAULT_MODEL;

  return {
    geminiApiKey: apiKey,
    geminiModel: model,
    timeoutMs: parseBoundedInt(
      env.GEMINI_TIMEOUT_MS,
      DEFAULT_TIMEOUT_MS,
      2_000,
      60_000,
    ),
    maxRetries: parseBoundedInt(
      env.GEMINI_MAX_RETRIES,
      DEFAULT_MAX_RETRIES,
      0,
      3,
    ),
    rateLimitMax: parseBoundedInt(
      env.RESQ_RATE_LIMIT_MAX,
      DEFAULT_RATE_LIMIT_MAX,
      1,
      200,
    ),
    rateLimitWindowMs: parseBoundedInt(
      env.RESQ_RATE_LIMIT_WINDOW_MS,
      DEFAULT_RATE_LIMIT_WINDOW_MS,
      1_000,
      3_600_000,
    ),
  };
}

export function getPublicHealthStatus(
  env: NodeJS.ProcessEnv = process.env,
): HealthConfigStatus {
  const config = getServerConfig(env);
  return {
    status: "ok",
    geminiConfigured: config.geminiApiKey.length > 0,
    model: config.geminiModel,
    timeoutMs: config.timeoutMs,
    maxRetries: config.maxRetries,
    timestamp: new Date().toISOString(),
  };
}
