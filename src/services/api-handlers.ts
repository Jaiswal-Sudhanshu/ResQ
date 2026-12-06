import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/config";
import {
  PayloadTooLargeError,
  RateLimitError,
  toSafeErrorResponse,
  ValidationError,
} from "@/lib/errors";
import {
  extractClientIdentifier,
  SlidingWindowRateLimiter,
} from "@/lib/security";
import { decodeAndValidateAttachments } from "@/lib/validation";
import {
  analyzeRequestSchema,
  MAX_AGGREGATE_UPLOAD_BYTES,
  reassessRequestSchema,
} from "@/schemas/request.schema";
import { orchestrateIncidentAnalysis } from "./action.service";
import {
  LiveGeminiProvider,
  type IncidentReasonerProvider,
} from "./gemini.service";

const MAX_REQUEST_JSON_BYTES = Math.ceil((MAX_AGGREGATE_UPLOAD_BYTES * 4) / 3) + 256_000;

let sharedRateLimiter: SlidingWindowRateLimiter | null = null;

function getSharedRateLimiter(): SlidingWindowRateLimiter {
  if (!sharedRateLimiter) {
    const cfg = getServerConfig();
    sharedRateLimiter = new SlidingWindowRateLimiter(
      cfg.rateLimitMax,
      cfg.rateLimitWindowMs,
    );
  }
  return sharedRateLimiter;
}

export interface ApiHandlerDeps {
  provider?: IncidentReasonerProvider;
  rateLimiter?: SlidingWindowRateLimiter;
}

async function parseJsonRequestBody(request: Request): Promise<unknown> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_JSON_BYTES) {
      throw new PayloadTooLargeError("Request payload exceeds maximum allowed size.");
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    throw new ValidationError("Unable to read request body.");
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_REQUEST_JSON_BYTES) {
    throw new PayloadTooLargeError("Request payload exceeds maximum allowed size.");
  }

  try {
    return JSON.parse(rawBody);
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}

export function createAnalyzePostHandler(deps: ApiHandlerDeps = {}) {
  return async function handleAnalyzePost(request: Request): Promise<NextResponse> {
    try {
      const limiter = deps.rateLimiter ?? getSharedRateLimiter();
      const clientId = extractClientIdentifier(request.headers);
      const limitCheck = limiter.check(clientId);
      if (!limitCheck.allowed) {
        throw new RateLimitError();
      }

      const rawJson = await parseJsonRequestBody(request);
      const parsed = analyzeRequestSchema.safeParse(rawJson);
      if (!parsed.success) {
        const message = parsed.error.issues[0]?.message ?? "Invalid request payload.";
        throw new ValidationError(message);
      }

      const decodedAttachments = decodeAndValidateAttachments(
        parsed.data.attachments,
      );

      const provider = deps.provider ?? new LiveGeminiProvider();
      const analysis = await orchestrateIncidentAnalysis(
        parsed.data,
        decodedAttachments,
        provider,
        { signal: request.signal },
      );

      return NextResponse.json(analysis, {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (err) {
      const { status, body } = toSafeErrorResponse(err);
      return NextResponse.json(body, {
        status,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    }
  };
}

export function createReassessPostHandler(deps: ApiHandlerDeps = {}) {
  return async function handleReassessPost(request: Request): Promise<NextResponse> {
    try {
      const limiter = deps.rateLimiter ?? getSharedRateLimiter();
      const clientId = extractClientIdentifier(request.headers);
      const limitCheck = limiter.check(clientId);
      if (!limitCheck.allowed) {
        throw new RateLimitError();
      }

      const rawJson = await parseJsonRequestBody(request);
      const parsed = reassessRequestSchema.safeParse(rawJson);
      if (!parsed.success) {
        const message = parsed.error.issues[0]?.message ?? "Invalid reassessment payload.";
        throw new ValidationError(message);
      }

      const decodedAttachments = decodeAndValidateAttachments(
        parsed.data.attachments,
      );

      const provider = deps.provider ?? new LiveGeminiProvider();
      const analysis = await orchestrateIncidentAnalysis(
        parsed.data,
        decodedAttachments,
        provider,
        { signal: request.signal },
      );

      return NextResponse.json(analysis, {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    } catch (err) {
      const { status, body } = toSafeErrorResponse(err);
      return NextResponse.json(body, {
        status,
        headers: {
          "Cache-Control": "no-store",
        },
      });
    }
  };
}
