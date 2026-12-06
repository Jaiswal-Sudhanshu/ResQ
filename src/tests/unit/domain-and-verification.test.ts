import { describe, expect, it } from "vitest";
import { getPublicHealthStatus, getServerConfig } from "@/lib/config";
import {
  AppError,
  ConfigurationError,
  toSafeErrorResponse,
  ValidationError,
} from "@/lib/errors";
import {
  isAllowedMimeType,
  sanitizeExternalUrl,
  sanitizeTelUri,
  validateFileSignature,
} from "@/lib/security";
import { decodeAndValidateAttachments } from "@/lib/validation";
import {
  analyzeRequestSchema,
  MAX_FILE_SIZE_BYTES,
} from "@/schemas/request.schema";
import {
  formatIncidentTextReport,
  orchestrateIncidentAnalysis,
  prioritizeAndSortActions,
  selectEmergencyContacts,
} from "@/services/action.service";
import { evaluateCounterfactuals } from "@/services/counterfactual.service";
import { normalizeEvidenceBundle } from "@/services/evidence.service";
import { verifyAndSanitizeModelOutput } from "@/services/verification.service";
import {
  buildDefaultScenarioOutput,
  MockIncidentProvider,
} from "@/tests/fixtures/mock-provider";

const VALID_PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCC",
  "base64",
);

describe("Request & domain validation", () => {
  it("rejects empty request with no evidence sources", () => {
    const parsed = analyzeRequestSchema.safeParse({
      primaryText: "   ",
      attachments: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("validates MIME allowlist and binary file signatures", () => {
    expect(isAllowedMimeType("image/png")).toBe(true);
    expect(isAllowedMimeType("audio/webm;codecs=opus")).toBe(true);
    expect(isAllowedMimeType("application/x-msdownload")).toBe(false);

    expect(validateFileSignature(new Uint8Array(VALID_PNG_BYTES), "image/png")).toBe(true);
    expect(
      validateFileSignature(new TextEncoder().encode("not a png"), "image/png"),
    ).toBe(false);
    expect(
      validateFileSignature(new TextEncoder().encode("%PDF-1.7\n"), "application/pdf"),
    ).toBe(true);
  });

  it("rejects oversized attachment decoded payload", () => {
    const oversizedBase64 = Buffer.alloc(MAX_FILE_SIZE_BYTES + 10, 0x41).toString(
      "base64",
    );
    expect(() =>
      decodeAndValidateAttachments([
        {
          sourceType: "text",
          mimeType: "text/plain",
          sourceDescription: "huge.txt",
          provenance: "user_submitted",
          base64Data: oversizedBase64,
        },
      ]),
    ).toThrow(/exceeds/i);
  });

  it("maps AppError and unknown errors to safe redacted HTTP payloads", () => {
    const cfgErr = new ConfigurationError(
      "Failed with AIzaSyDUMMYSECRETKEY1234567890123456789",
    );
    const mapped = toSafeErrorResponse(cfgErr);
    expect(mapped.status).toBe(503);
    expect(mapped.body.error.message).toContain("[REDACTED_API_KEY]");
    expect(mapped.body.error.message).not.toContain("AIzaSyDUMMY");

    const unknownMapped = toSafeErrorResponse(new Error("Internal stack detail"));
    expect(unknownMapped.status).toBe(500);
    expect(unknownMapped.body.error.message).toBe("An unexpected server error occurred.");
  });

  it("parses bounded server config and hides secrets in health status", () => {
    const env = {
      GEMINI_API_KEY: "AIzaSyFakeSecretValueForTesting123456",
      GEMINI_MODEL: "gemini-3.5-flash-lite",
      GEMINI_TIMEOUT_MS: "999999",
    } as unknown as NodeJS.ProcessEnv;

    const cfg = getServerConfig(env);
    expect(cfg.timeoutMs).toBe(60_000);

    const health = getPublicHealthStatus(env);
    expect(health.geminiConfigured).toBe(true);
    expect(JSON.stringify(health)).not.toContain("AIzaSy");
  });
});

describe("Evidence normalization & verification engine", () => {
  it("normalizes multimodal sources, deduplicates hashes, and flags stale timestamps", () => {
    const nowIso = "2026-12-06T12:00:00.000Z";
    const staleIso = "2026-12-04T09:00:00.000Z";

    const parsed = analyzeRequestSchema.parse({
      primaryText: "Water rising in ground floor.",
      weatherContext: "Heavy rain alert",
      attachments: [
        {
          sourceType: "weather",
          mimeType: "text/plain",
          sourceDescription: "Old weather bulletin",
          timestamp: staleIso,
          provenance: "pasted_report",
          textContent: "Old flood advisory",
        },
        {
          sourceType: "weather",
          mimeType: "text/plain",
          sourceDescription: "Duplicate bulletin",
          timestamp: staleIso,
          provenance: "pasted_report",
          textContent: "Old flood advisory",
        },
      ],
    });

    const decoded = decodeAndValidateAttachments(parsed.attachments);
    const bundle = normalizeEvidenceBundle(parsed, decoded, nowIso);

    expect(bundle.records).toHaveLength(3);
    expect(bundle.records.map((r) => r.evidenceId)).toEqual([
      "EV-01",
      "EV-02",
      "EV-03",
    ]);
    expect(bundle.records[0]?.timestamp).toBeNull();
    expect(bundle.records[2]?.validationStatus).toBe("stale");
  });

  it("catches invalid evidence IDs, unsupported external claims, and LOW urgency inconsistency", () => {
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({
        primaryText: "Person unconscious near downed power line.",
      }),
      [],
      "2026-12-06T12:00:00.000Z",
    );

    const modelOutput = buildDefaultScenarioOutput({
      incidentId: "RESQ-TEST",
      evidenceRecords: bundle.records,
      modalityParts: bundle.modalityParts,
      locationHint: "",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
    });

    modelOutput.urgency = "LOW";
    modelOutput.observedHazards = ["Person unconscious next to downed power line"];
    modelOutput.location = "123 Hallucinated Boulevard, Fake City";
    modelOutput.claims = [
      {
        claimId: "CLM-BAD-ID",
        statement: "Claim pointing to missing ID",
        status: "directly_observed",
        evidenceIds: ["EV-99"],
        timestamp: null,
        sourceUrl: "javascript:alert(1)",
        retrievedAt: null,
        notes: "",
      },
      {
        claimId: "CLM-UNVERIFIED-EXT",
        statement: "External claim without retrieval metadata",
        status: "externally_supported",
        evidenceIds: ["EV-01"],
        timestamp: null,
        sourceUrl: "https://example.com/advisory",
        retrievedAt: null,
        notes: "",
      },
    ];
    modelOutput.immediateActions[0] = {
      ...modelOutput.immediateActions[0]!,
      authorizationRequirement: "emergency_services_handoff",
      requiresHumanAuthorization: false,
      preconditions: [],
    };

    const result = verifyAndSanitizeModelOutput(modelOutput, bundle.records, {
      locationHint: "",
    });

    expect(result.verification.passed).toBe(false);
    const codes = result.verification.issues.map((i) => i.code);
    expect(codes).toContain("INVALID_EVIDENCE_ID");
    expect(codes).toContain("UNSAFE_URL");
    expect(codes).toContain("UNSUPPORTED_EXTERNAL_VERIFICATION");
    expect(codes).toContain("UNSUPPORTED_LOCATION_ASSERTION");
    expect(codes).toContain("INCONSISTENT_INCIDENT_DATA");
    expect(codes).toContain("MISSING_ACTION_PREREQUISITE");
    expect(result.sanitizedOutput.urgency).toBe("HIGH");
    expect(result.sanitizedOutput.claims[0]?.status).toBe("ai_inferred");
    expect(result.sanitizedOutput.claims[1]?.status).toBe("user_reported");
    expect(
      result.sanitizedOutput.immediateActions[0]?.requiresHumanAuthorization,
    ).toBe(true);
  });

  it("enforces counterfactual hypothetical tagging and domain augmentations", () => {
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({
        primaryText: "Floodwater rising outside our building.",
      }),
      [],
    );
    const output = buildDefaultScenarioOutput({
      incidentId: "RESQ-CF",
      evidenceRecords: bundle.records,
      modalityParts: bundle.modalityParts,
      locationHint: "Kurla",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
    });
    output.incidentCategory = "urban_flood";

    const enabled = evaluateCounterfactuals(output, bundle.records, true);
    expect(enabled.length).toBeGreaterThan(0);
    expect(enabled.every((cf) => cf.isHypothetical === true)).toBe(true);
    expect(
      enabled.some((cf) => cf.hypotheticalCondition.toLowerCase().includes("power")),
    ).toBe(true);

    const disabled = evaluateCounterfactuals(output, bundle.records, false);
    expect(disabled).toHaveLength(0);
  });
});

describe("Actions, contacts, URLs, and responder reporting", () => {
  it("sorts actions by priority and selects jurisdiction-appropriate contacts", () => {
    const sorted = prioritizeAndSortActions([
      {
        actionId: "A3",
        priority: "AVOID",
        description: "Avoid",
        rationale: "r",
        supportingEvidenceIds: ["EV-01"],
        preconditions: [],
        safetyConsiderations: [],
        authorizationRequirement: "none_informational",
        requiresHumanAuthorization: false,
      },
      {
        actionId: "A2",
        priority: "P2_FOLLOW_UP",
        description: "Later",
        rationale: "r",
        supportingEvidenceIds: ["EV-01"],
        preconditions: [],
        safetyConsiderations: [],
        authorizationRequirement: "user_confirmation",
        requiresHumanAuthorization: true,
      },
      {
        actionId: "A1",
        priority: "P0_IMMEDIATE",
        description: "Now",
        rationale: "r",
        supportingEvidenceIds: ["EV-01"],
        preconditions: [],
        safetyConsiderations: [],
        authorizationRequirement: "emergency_services_handoff",
        requiresHumanAuthorization: true,
      },
    ]);
    expect(sorted.map((a) => a.actionId)).toEqual(["A1", "A2", "A3"]);

    const indiaFlood = selectEmergencyContacts("IN", "urban_flood");
    expect(indiaFlood.map((c) => c.number)).toContain("112");
    expect(indiaFlood.map((c) => c.number)).toContain("1070");

    const usMedical = selectEmergencyContacts("US", "medical_emergency");
    expect(usMedical[0]?.number).toBe("911");
  });

  it("validates external URLs and tel URIs strictly", () => {
    expect(sanitizeExternalUrl("https://ndma.gov.in/alerts")).toBe(
      "https://ndma.gov.in/alerts",
    );
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("http://127.0.0.1:8080/internal")).toBeNull();
    expect(sanitizeExternalUrl("https://169.254.169.254/latest")).toBeNull();
    expect(sanitizeTelUri("112")).toBe("tel:112");
    expect(sanitizeTelUri("abc")).toBeNull();
  });

  it("generates complete responder handoff report via orchestrator", async () => {
    const provider = new MockIncidentProvider();
    const input = analyzeRequestSchema.parse({
      primaryText: "Knee-deep floodwater near Kurla West station.",
      locationHint: "Kurla West",
      jurisdiction: "IN",
    });

    const analysis = await orchestrateIncidentAnalysis(input, [], provider);
    const report = formatIncidentTextReport(analysis);

    expect(report).toContain(analysis.incidentId);
    expect(report).toContain("Kurla West");
    expect(report).toContain("decision-support prototype");
    expect(new AppError("TEST", "ok", 400)).toBeInstanceOf(Error);
    expect(new ValidationError("bad").statusCode).toBe(400);
  });
});
