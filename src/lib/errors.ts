import { redactSecrets } from "./security";

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly retryable: boolean;

  constructor(
    code: string,
    message: string,
    statusCode: number,
    retryable = false,
  ) {
    super(redactSecrets(message));
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super("VALIDATION_ERROR", message, 400, false);
    this.name = "ValidationError";
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message: string) {
    super("PAYLOAD_TOO_LARGE", message, 413, false);
    this.name = "PayloadTooLargeError";
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor(message: string) {
    super("UNSUPPORTED_MEDIA_TYPE", message, 415, false);
    this.name = "UnsupportedMediaTypeError";
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests. Please wait and try again.") {
    super("RATE_LIMIT_EXCEEDED", message, 429, true);
    this.name = "RateLimitError";
  }
}

export class ConfigurationError extends AppError {
  constructor(
    message = "AI analysis service is not configured on the server.",
  ) {
    super("SERVICE_NOT_CONFIGURED", message, 503, false);
    this.name = "ConfigurationError";
  }
}

export class UpstreamTimeoutError extends AppError {
  constructor(
    message = "Analysis timed out waiting for the AI service. Please retry or call emergency services directly.",
  ) {
    super("UPSTREAM_TIMEOUT", message, 504, true);
    this.name = "UpstreamTimeoutError";
  }
}

export class UpstreamRateLimitError extends AppError {
  constructor(
    message = "AI service is currently rate-limited. Please retry shortly.",
  ) {
    super("UPSTREAM_RATE_LIMITED", message, 429, true);
    this.name = "UpstreamRateLimitError";
  }
}

export class ModelOutputError extends AppError {
  constructor(
    message = "AI service returned malformed or unsafe structured output.",
  ) {
    super("INVALID_MODEL_OUTPUT", message, 502, true);
    this.name = "ModelOutputError";
  }
}

export interface SafeErrorBody {
  error: {
    code: string;
    message: string;
    retryable: boolean;
  };
}

export function toSafeErrorResponse(err: unknown): {
  status: number;
  body: SafeErrorBody;
} {
  if (err instanceof AppError) {
    return {
      status: err.statusCode,
      body: {
        error: {
          code: err.code,
          message: redactSecrets(err.message),
          retryable: err.retryable,
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
        retryable: false,
      },
    },
  };
}
