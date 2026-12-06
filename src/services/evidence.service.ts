import type {
  EvidenceProvenance,
  EvidenceRecord,
  EvidenceSourceType,
  EvidenceValidationStatus,
} from "@/domain/evidence";
import { sha256Hex } from "@/lib/performance";
import {
  detectPromptInjectionPatterns,
  sanitizeUntrustedText,
} from "@/lib/security";
import type { DecodedAttachment } from "@/lib/validation";
import type {
  AnalyzeRequestInput,
  ReassessRequestInput,
} from "@/schemas/request.schema";

export const STALE_EVIDENCE_AGE_MS = 24 * 60 * 60 * 1000;

export interface PreparedModalityPart {
  evidenceId: string;
  sourceType: EvidenceSourceType;
  mimeType: string;
  sourceDescription: string;
  timestamp: string | null;
  provenance: EvidenceProvenance;
  textContent?: string;
  base64Data?: string;
}

export interface NormalizedEvidenceBundle {
  records: EvidenceRecord[];
  modalityParts: PreparedModalityPart[];
  modalitiesProcessed: string[];
}

function parseTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

function evaluateTimestampStatus(
  timestamp: string | null,
  nowMs: number,
): { status: EvidenceValidationStatus; warnings: string[] } {
  if (!timestamp) {
    return { status: "accepted", warnings: [] };
  }
  const parsedMs = parseTimestampMs(timestamp);
  if (parsedMs === null) {
    return {
      status: "unverified",
      warnings: ["Provided timestamp could not be parsed as an ISO date."],
    };
  }
  if (nowMs - parsedMs > STALE_EVIDENCE_AGE_MS) {
    return {
      status: "stale",
      warnings: ["Evidence timestamp is older than 24 hours and may be outdated."],
    };
  }
  if (parsedMs - nowMs > 5 * 60 * 1000) {
    return {
      status: "unverified",
      warnings: ["Evidence timestamp appears to be in the future."],
    };
  }
  return { status: "accepted", warnings: [] };
}

function summarizeContentReference(
  sourceType: EvidenceSourceType,
  sourceDescription: string,
  mimeType: string,
  textContent?: string,
): string {
  if (textContent && textContent.trim().length > 0) {
    const cleaned = sanitizeUntrustedText(textContent);
    return cleaned.length > 140 ? `${cleaned.slice(0, 137)}...` : cleaned;
  }
  return `${sourceType.toUpperCase()} (${mimeType}): ${sanitizeUntrustedText(sourceDescription)}`;
}

export function normalizeEvidenceBundle(
  input: AnalyzeRequestInput | Partial<ReassessRequestInput>,
  decodedAttachments: DecodedAttachment[],
  nowIso = new Date().toISOString(),
): NormalizedEvidenceBundle {
  const nowMs = Date.parse(nowIso);
  const records: EvidenceRecord[] = [];
  const modalityParts: PreparedModalityPart[] = [];
  const seenHashes = new Set<string>();
  const defaultProvenance: EvidenceProvenance = input.isSyntheticDemo
    ? "synthetic_demo"
    : "user_submitted";

  const addTextSource = (
    sourceType: EvidenceSourceType,
    sourceDescription: string,
    rawText: string | undefined,
    provenance: EvidenceProvenance,
  ) => {
    const trimmed = (rawText ?? "").trim();
    if (!trimmed) return;
    const sanitized = sanitizeUntrustedText(trimmed);
    const hash = sha256Hex(`${sourceType}:${sanitized}`);
    if (seenHashes.has(hash)) return;
    seenHashes.add(hash);

    const evidenceId = `EV-${String(records.length + 1).padStart(2, "0")}`;
    const injectionWarnings = detectPromptInjectionPatterns(trimmed);
    const warnings = injectionWarnings.map(
      (label) => `Untrusted input flagged (${label}); treated strictly as data.`,
    );

    records.push({
      evidenceId,
      sourceType,
      mimeType: "text/plain",
      sourceDescription,
      timestamp: null,
      contentReference: summarizeContentReference(
        sourceType,
        sourceDescription,
        "text/plain",
        sanitized,
      ),
      provenance,
      validationStatus: "accepted",
      byteSize: Buffer.byteLength(sanitized, "utf8"),
      sha256: hash,
      warnings,
    });

    modalityParts.push({
      evidenceId,
      sourceType,
      mimeType: "text/plain",
      sourceDescription,
      timestamp: null,
      provenance,
      textContent: sanitized,
    });
  };

  addTextSource(
    "text",
    "Primary incident description",
    input.primaryText,
    defaultProvenance,
  );
  addTextSource(
    "weather",
    "Pasted weather report",
    input.weatherContext,
    input.isSyntheticDemo ? "synthetic_demo" : "pasted_report",
  );
  addTextSource(
    "traffic",
    "Pasted traffic report",
    input.trafficContext,
    input.isSyntheticDemo ? "synthetic_demo" : "pasted_report",
  );
  addTextSource(
    "news",
    "Pasted news report",
    input.newsContext,
    input.isSyntheticDemo ? "synthetic_demo" : "pasted_report",
  );
  addTextSource(
    "medical_history",
    "Medical history summary",
    input.medicalHistoryContext,
    defaultProvenance,
  );

  if ("clarificationNotes" in input && input.clarificationNotes?.trim()) {
    addTextSource(
      "text",
      "Operator reassessment clarification",
      input.clarificationNotes,
      "user_submitted",
    );
  }

  for (const attachment of decodedAttachments) {
    const dedupeKey = `${attachment.sourceType}:${attachment.sha256}`;
    if (seenHashes.has(dedupeKey)) {
      continue;
    }
    seenHashes.add(dedupeKey);

    const evidenceId = `EV-${String(records.length + 1).padStart(2, "0")}`;
    const timestamp = attachment.timestamp ?? null;
    const { status, warnings } = evaluateTimestampStatus(timestamp, nowMs);

    const cleanText = attachment.textContent
      ? sanitizeUntrustedText(attachment.textContent)
      : undefined;

    if (cleanText) {
      const injectionWarnings = detectPromptInjectionPatterns(attachment.textContent ?? "");
      for (const label of injectionWarnings) {
        warnings.push(
          `Untrusted attachment text flagged (${label}); treated strictly as data.`,
        );
      }
    }

    const cleanDescription = sanitizeUntrustedText(attachment.sourceDescription) || "Uploaded attachment";

    records.push({
      evidenceId,
      sourceType: attachment.sourceType,
      mimeType: attachment.mimeType,
      sourceDescription: cleanDescription,
      timestamp,
      contentReference: summarizeContentReference(
        attachment.sourceType,
        cleanDescription,
        attachment.mimeType,
        cleanText,
      ),
      provenance: input.isSyntheticDemo ? "synthetic_demo" : attachment.provenance,
      validationStatus: status,
      byteSize: attachment.byteSize,
      sha256: attachment.sha256,
      warnings,
    });

    modalityParts.push({
      evidenceId,
      sourceType: attachment.sourceType,
      mimeType: attachment.mimeType,
      sourceDescription: cleanDescription,
      timestamp,
      provenance: input.isSyntheticDemo ? "synthetic_demo" : attachment.provenance,
      textContent: cleanText,
      base64Data:
        attachment.mimeType === "text/plain" ? undefined : attachment.base64Data,
    });
  }

  const modalitiesProcessed = Array.from(
    new Set(records.map((item) => item.sourceType)),
  );

  return {
    records,
    modalityParts,
    modalitiesProcessed,
  };
}
