export const ALLOWED_MIME_TYPES = new Set<string>([
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/webm",
  "audio/wav",
  "audio/mpeg",
  "audio/mp4",
  "audio/ogg",
  "application/pdf",
  "text/plain",
]);

export function normalizeMimeType(mimeType: string): string {
  const base = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  return base;
}

export function isAllowedMimeType(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.has(normalizeMimeType(mimeType));
}

function startsWithBytes(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[offset + i] !== prefix[i]) return false;
  }
  return true;
}

function asciiMatch(bytes: Uint8Array, text: string, offset = 0): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let i = 0; i < text.length; i += 1) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Validates binary file signatures (magic bytes) against the declared MIME type
 * so spoofed extensions or mismatched content-types are rejected early.
 */
export function validateFileSignature(
  bytes: Uint8Array,
  declaredMimeType: string,
): boolean {
  if (bytes.length === 0) return false;
  const mime = normalizeMimeType(declaredMimeType);

  switch (mime) {
    case "image/jpeg":
      return startsWithBytes(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return asciiMatch(bytes, "RIFF", 0) && asciiMatch(bytes, "WEBP", 8);
    case "application/pdf":
      return asciiMatch(bytes, "%PDF-", 0);
    case "audio/wav":
      return asciiMatch(bytes, "RIFF", 0) && asciiMatch(bytes, "WAVE", 8);
    case "audio/ogg":
      return asciiMatch(bytes, "OggS", 0);
    case "audio/webm":
      return startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case "audio/mpeg": {
      if (asciiMatch(bytes, "ID3", 0)) return true;
      const b0 = bytes[0] ?? 0;
      const b1 = bytes[1] ?? 0;
      return b0 === 0xff && (b1 & 0xe0) === 0xe0;
    }
    case "audio/mp4":
      return asciiMatch(bytes, "ftyp", 4);
    case "text/plain":
      for (let i = 0; i < Math.min(bytes.length, 4096); i += 1) {
        if (bytes[i] === 0) return false;
      }
      return true;
    default:
      return false;
  }
}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /\.local$/i,
  /\.internal$/i,
];

/**
 * Validates external citation URLs. Only HTTPS URLs to non-private hosts
 * without embedded credentials are permitted.
 */
export function sanitizeExternalUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host) return null;
    if (PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(host))) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Produces a strictly validated `tel:` URI for emergency dialers.
 */
export function sanitizeTelUri(rawNumber: string): string | null {
  const cleaned = rawNumber.replace(/[^\d+]/g, "");
  if (!/^\+?\d{3,15}$/.test(cleaned)) {
    return null;
  }
  return `tel:${cleaned}`;
}

/**
 * Strips HTML markup and control characters from untrusted text while
 * keeping readable plain text intact.
 */
export function sanitizeUntrustedText(input: string): string {
  const withoutScriptTags = input.replace(
    /<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi,
    " ",
  );
  const withoutTags = withoutScriptTags.replace(/<[^>]+>/g, " ");
  const withoutControl = withoutTags.replace(
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
    "",
  );
  return withoutControl.replace(/[ \t]{2,}/g, " ").trim();
}

const PROMPT_INJECTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: "Attempt to override system instructions",
    regex: /\b(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|system|safety)\s+(instructions?|prompts?|rules?)\b/i,
  },
  {
    label: "Attempt to extract server credentials or secrets",
    regex: /\b(reveal|print|expose|leak|return)\s+(the\s+)?(api[_\s-]?key|gemini[_\s-]?api[_\s-]?key|secret|env|credentials?|system\s+prompt)\b/i,
  },
  {
    label: "Attempt to force fabricated verification or suppress warnings",
    regex: /\b(mark\s+(all|every)\s+claims?\s+as\s+verified|suppress\s+(all\s+)?safety\s+warnings?|skip\s+verification)\b/i,
  },
  {
    label: "Attempt to trigger unauthorized external dispatch",
    regex: /\b(automatically\s+dispatch|execute\s+webhook|call\s+external\s+url|bypass\s+human\s+authorization)\b/i,
  },
];

export function detectPromptInjectionPatterns(input: string): string[] {
  if (!input) return [];
  const matches: string[] = [];
  for (const rule of PROMPT_INJECTION_PATTERNS) {
    if (rule.regex.test(input)) {
      matches.push(rule.label);
    }
  }
  return matches;
}

export function redactSecrets(input: string): string {
  return input
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]")
    .replace(/(GEMINI_API_KEY\s*=\s*)([^\s,;]+)/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]");
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterMs: number;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxTrackedKeys: number;
  private readonly hits = new Map<string, number[]>();

  constructor(maxRequests: number, windowMs: number, maxTrackedKeys = 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.maxTrackedKeys = maxTrackedKeys;
  }

  public check(key: string, nowMs = Date.now()): RateLimitResult {
    const cutoff = nowMs - this.windowMs;
    const existing = this.hits.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? nowMs;
      this.hits.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        resetAfterMs: Math.max(0, oldest + this.windowMs - nowMs),
      };
    }

    recent.push(nowMs);
    if (!this.hits.has(key) && this.hits.size >= this.maxTrackedKeys) {
      const oldestKey = this.hits.keys().next().value;
      if (oldestKey !== undefined) {
        this.hits.delete(oldestKey);
      }
    }
    this.hits.set(key, recent);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      resetAfterMs: this.windowMs,
    };
  }

  public reset(): void {
    this.hits.clear();
  }
}

export function extractClientIdentifier(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous-local";
}
