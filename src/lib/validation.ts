import {
  MAX_AGGREGATE_UPLOAD_BYTES,
  MAX_FILE_SIZE_BYTES,
  type AnalyzeRequestInput,
} from "@/schemas/request.schema";
import {
  PayloadTooLargeError,
  UnsupportedMediaTypeError,
  ValidationError,
} from "./errors";
import { sha256Hex } from "./performance";
import {
  isAllowedMimeType,
  normalizeMimeType,
  validateFileSignature,
} from "./security";

export interface DecodedAttachment {
  id?: string;
  sourceType: AnalyzeRequestInput["attachments"][number]["sourceType"];
  mimeType: string;
  sourceDescription: string;
  timestamp: string | null;
  provenance: AnalyzeRequestInput["attachments"][number]["provenance"];
  textContent?: string;
  bytes?: Uint8Array;
  base64Data?: string;
  byteSize: number;
  sha256: string;
}

function decodeBase64Strict(base64Raw: string): Uint8Array {
  const cleaned = base64Raw.replace(/^data:[^;]+;base64,/, "").trim();
  if (!cleaned || cleaned.length % 4 === 1 || !/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
    throw new ValidationError("Attachment contains invalid base64 encoding.");
  }
  const buffer = Buffer.from(cleaned, "base64");
  if (buffer.length === 0) {
    throw new ValidationError("Attachment payload is empty.");
  }
  return new Uint8Array(buffer);
}

/**
 * Decodes, size-checks, and signature-validates all attachments on the server
 * before any evidence normalization or Gemini API invocation occurs.
 */
export function decodeAndValidateAttachments(
  attachments: AnalyzeRequestInput["attachments"],
): DecodedAttachment[] {
  let aggregateBytes = 0;
  const decoded: DecodedAttachment[] = [];

  for (const item of attachments) {
    const normalizedMime = normalizeMimeType(item.mimeType);
    if (!isAllowedMimeType(normalizedMime)) {
      throw new UnsupportedMediaTypeError(
        `Unsupported attachment MIME type: ${normalizedMime || "unknown"}.`,
      );
    }

    if (item.base64Data) {
      const bytes = decodeBase64Strict(item.base64Data);
      if (bytes.byteLength > MAX_FILE_SIZE_BYTES) {
        throw new PayloadTooLargeError(
          `Attachment "${item.sourceDescription}" exceeds the ${Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB per-file limit.`,
        );
      }

      aggregateBytes += bytes.byteLength;
      if (aggregateBytes > MAX_AGGREGATE_UPLOAD_BYTES) {
        throw new PayloadTooLargeError(
          `Total attachment payload exceeds the ${Math.round(MAX_AGGREGATE_UPLOAD_BYTES / (1024 * 1024))} MB limit.`,
        );
      }

      if (!validateFileSignature(bytes, normalizedMime)) {
        throw new UnsupportedMediaTypeError(
          `Attachment "${item.sourceDescription}" failed file signature verification for ${normalizedMime}.`,
        );
      }

      const cleanBase64 = Buffer.from(bytes).toString("base64");
      const textContent =
        normalizedMime === "text/plain"
          ? new TextDecoder("utf-8", { fatal: false }).decode(bytes)
          : item.textContent;

      decoded.push({
        id: item.id,
        sourceType: item.sourceType,
        mimeType: normalizedMime,
        sourceDescription: item.sourceDescription,
        timestamp: item.timestamp ?? null,
        provenance: item.provenance,
        textContent,
        bytes,
        base64Data: cleanBase64,
        byteSize: bytes.byteLength,
        sha256: sha256Hex(bytes),
      });
      continue;
    }

    if (item.textContent && item.textContent.trim().length > 0) {
      const textBytes = Buffer.byteLength(item.textContent, "utf8");
      if (textBytes > MAX_FILE_SIZE_BYTES) {
        throw new PayloadTooLargeError(
          `Text attachment "${item.sourceDescription}" exceeds maximum size.`,
        );
      }
      aggregateBytes += textBytes;
      if (aggregateBytes > MAX_AGGREGATE_UPLOAD_BYTES) {
        throw new PayloadTooLargeError(
          `Total attachment payload exceeds the ${Math.round(MAX_AGGREGATE_UPLOAD_BYTES / (1024 * 1024))} MB limit.`,
        );
      }
      decoded.push({
        id: item.id,
        sourceType: item.sourceType,
        mimeType: normalizedMime,
        sourceDescription: item.sourceDescription,
        timestamp: item.timestamp ?? null,
        provenance: item.provenance,
        textContent: item.textContent,
        byteSize: textBytes,
        sha256: sha256Hex(item.textContent),
      });
      continue;
    }

    throw new ValidationError(
      `Attachment "${item.sourceDescription}" has neither binary data nor text content.`,
    );
  }

  return decoded;
}
