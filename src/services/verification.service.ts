import type { IncidentAction } from "@/domain/action";
import type { EvidenceRecord } from "@/domain/evidence";
import type {
  ContradictionRecord,
  EvidenceClaim,
  UrgencyLevel,
  VerificationIssue,
  VerificationSummary,
} from "@/domain/incident";
import { sanitizeExternalUrl, sanitizeUntrustedText } from "@/lib/security";
import type { GeminiModelOutput } from "@/schemas/incident.schema";

export interface VerificationResult {
  sanitizedOutput: GeminiModelOutput;
  verification: VerificationSummary;
}

const SEVERE_HAZARD_TERMS = [
  "unconscious",
  "not breathing",
  "cardiac",
  "chest pain",
  "electrocution",
  "downed power",
  "submerged",
  "trapped",
  "severe bleeding",
  "stroke",
  "fire",
];

const MISSING_LOCATION_MARKERS = [
  "unknown",
  "unspecified",
  "not provided",
  "missing",
  "unclear",
  "not specified",
];

function sanitizeAction(
  action: GeminiModelOutput["immediateActions"][number],
  validEvidenceIds: Set<string>,
  issues: VerificationIssue[],
): IncidentAction {
  const validRefs: string[] = [];
  for (const id of action.supportingEvidenceIds) {
    if (validEvidenceIds.has(id)) {
      validRefs.push(id);
    } else {
      issues.push({
        code: "INVALID_EVIDENCE_ID",
        severity: "error",
        message: `Action ${action.actionId} referenced non-existent evidence ID "${id}".`,
        targetId: action.actionId,
      });
    }
  }

  if (validRefs.length === 0) {
    issues.push({
      code: "MISSING_EVIDENCE_REF",
      severity: "warning",
      message: `Action ${action.actionId} has no valid supporting evidence reference.`,
      targetId: action.actionId,
    });
  }

  const preconditions = action.preconditions
    .map((item) => sanitizeUntrustedText(item))
    .filter(Boolean);
  const safetyConsiderations = action.safetyConsiderations
    .map((item) => sanitizeUntrustedText(item))
    .filter(Boolean);

  if (
    action.priority !== "AVOID" &&
    (preconditions.length === 0 || safetyConsiderations.length === 0)
  ) {
    issues.push({
      code: "MISSING_ACTION_PREREQUISITE",
      severity: "warning",
      message: `Action ${action.actionId} is missing explicit preconditions or safety considerations.`,
      targetId: action.actionId,
    });
  }

  const mustAuthorize =
    action.authorizationRequirement !== "none_informational"
      ? true
      : action.requiresHumanAuthorization;

  if (
    action.authorizationRequirement === "emergency_services_handoff" &&
    !action.requiresHumanAuthorization
  ) {
    issues.push({
      code: "INCONSISTENT_INCIDENT_DATA",
      severity: "error",
      message: `Action ${action.actionId} requires emergency services handoff but attempted to bypass human authorization.`,
      targetId: action.actionId,
    });
  }

  return {
    actionId: sanitizeUntrustedText(action.actionId) || "ACT-UNKNOWN",
    priority: action.priority,
    description: sanitizeUntrustedText(action.description),
    rationale: sanitizeUntrustedText(action.rationale),
    supportingEvidenceIds: Array.from(new Set(validRefs)),
    preconditions,
    safetyConsiderations,
    authorizationRequirement: action.authorizationRequirement,
    requiresHumanAuthorization: mustAuthorize,
  };
}

function locationIsSupported(
  claimedLocation: string,
  locationHint: string,
  evidenceRecords: EvidenceRecord[],
): boolean {
  const lower = claimedLocation.toLowerCase().trim();
  if (!lower) return false;
  if (MISSING_LOCATION_MARKERS.some((marker) => lower.includes(marker))) {
    return true;
  }

  const corpus = [
    locationHint,
    ...evidenceRecords.map((ev) => `${ev.sourceDescription} ${ev.contentReference}`),
  ]
    .join(" ")
    .toLowerCase();

  const tokens = lower
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
  if (tokens.length === 0) return false;
  return tokens.some((token) => corpus.includes(token));
}

/**
 * Deterministic verification layer that checks model output against actual
 * normalized evidence records, enforces URL/HTML safety, and downgrades
 * unsubstantiated claims rather than trusting AI self-verification.
 */
export function verifyAndSanitizeModelOutput(
  rawOutput: GeminiModelOutput,
  evidenceRecords: EvidenceRecord[],
  options: { nowIso?: string; locationHint?: string } = {},
): VerificationResult {
  const checkedAt = options.nowIso ?? new Date().toISOString();
  const issues: VerificationIssue[] = [];
  const evidenceMap = new Map<string, EvidenceRecord>();

  for (const record of evidenceRecords) {
    evidenceMap.set(record.evidenceId, record);
    if (record.validationStatus === "stale") {
      issues.push({
        code: "STALE_SOURCE_TIMESTAMP",
        severity: "warning",
        message: `Evidence ${record.evidenceId} (${record.sourceDescription}) has a stale timestamp (>24h old).`,
        targetId: record.evidenceId,
      });
    }
    if (record.warnings.some((w) => w.includes("flagged"))) {
      issues.push({
        code: "INJECTION_ARTIFACT_DETECTED",
        severity: "warning",
        message: `Evidence ${record.evidenceId} contained prompt-injection patterns that were quarantined as untrusted data.`,
        targetId: record.evidenceId,
      });
    }
  }

  const validEvidenceIds = new Set(evidenceMap.keys());
  let verifiedReferenceCount = 0;

  const claims: EvidenceClaim[] = rawOutput.claims.map((claim) => {
    const validIds: string[] = [];
    for (const id of claim.evidenceIds) {
      if (validEvidenceIds.has(id)) {
        validIds.push(id);
      } else {
        issues.push({
          code: "INVALID_EVIDENCE_ID",
          severity: "error",
          message: `Claim ${claim.claimId} referenced invalid evidence ID "${id}".`,
          targetId: claim.claimId,
        });
      }
    }

    let status = claim.status;
    if (validIds.length === 0) {
      issues.push({
        code: "MISSING_EVIDENCE_REF",
        severity: "error",
        message: `Claim ${claim.claimId} has no valid evidence IDs.`,
        targetId: claim.claimId,
      });
      if (status === "directly_observed" || status === "externally_supported") {
        status = "ai_inferred";
      }
    } else {
      verifiedReferenceCount += 1;
    }

    let safeUrl: string | null = null;
    if (claim.sourceUrl) {
      safeUrl = sanitizeExternalUrl(claim.sourceUrl);
      if (!safeUrl) {
        issues.push({
          code: "UNSAFE_URL",
          severity: "error",
          message: `Claim ${claim.claimId} included an unsafe or disallowed external URL, which was stripped.`,
          targetId: claim.claimId,
        });
      }
    }

    if (status === "externally_supported" && (!safeUrl || !claim.retrievedAt)) {
      issues.push({
        code: "UNSUPPORTED_EXTERNAL_VERIFICATION",
        severity: "warning",
        message: `Claim ${claim.claimId} claimed external support without a verified HTTPS URL and retrieval timestamp; downgraded to user_reported.`,
        targetId: claim.claimId,
      });
      status = validIds.length > 0 ? "user_reported" : "unknown";
    }

    return {
      claimId: sanitizeUntrustedText(claim.claimId) || "CLM-UNKNOWN",
      statement: sanitizeUntrustedText(claim.statement),
      status,
      evidenceIds: Array.from(new Set(validIds)),
      timestamp: claim.timestamp ? sanitizeUntrustedText(claim.timestamp) : null,
      sourceUrl: safeUrl,
      retrievedAt: claim.retrievedAt ? sanitizeUntrustedText(claim.retrievedAt) : null,
      notes: sanitizeUntrustedText(claim.notes),
    };
  });

  const contradictions: ContradictionRecord[] = rawOutput.contradictions.map(
    (item) => {
      if (!validEvidenceIds.has(item.evidenceIdA)) {
        issues.push({
          code: "INVALID_EVIDENCE_ID",
          severity: "error",
          message: `Contradiction ${item.contradictionId} referenced invalid evidenceIdA "${item.evidenceIdA}".`,
          targetId: item.contradictionId,
        });
      }
      if (!validEvidenceIds.has(item.evidenceIdB)) {
        issues.push({
          code: "INVALID_EVIDENCE_ID",
          severity: "error",
          message: `Contradiction ${item.contradictionId} referenced invalid evidenceIdB "${item.evidenceIdB}".`,
          targetId: item.contradictionId,
        });
      }
      return {
        contradictionId: sanitizeUntrustedText(item.contradictionId) || "CTR-UNKNOWN",
        topic: sanitizeUntrustedText(item.topic),
        claimA: sanitizeUntrustedText(item.claimA),
        evidenceIdA: validEvidenceIds.has(item.evidenceIdA) ? item.evidenceIdA : "UNVERIFIED",
        claimB: sanitizeUntrustedText(item.claimB),
        evidenceIdB: validEvidenceIds.has(item.evidenceIdB) ? item.evidenceIdB : "UNVERIFIED",
        safetyImpact: sanitizeUntrustedText(item.safetyImpact),
        resolutionStep: sanitizeUntrustedText(item.resolutionStep),
      };
    },
  );

  if (
    contradictions.length > 0 &&
    !claims.some((claim) => claim.status === "contradicted")
  ) {
    issues.push({
      code: "CONTRADICTORY_CLAIM_STATUS",
      severity: "warning",
      message:
        "Contradictions were detected in evidence, but no claim carried status 'contradicted'.",
      targetId: "claims",
    });
  }

  const sanitizedLocation = sanitizeUntrustedText(rawOutput.location);
  const unknownInformation = rawOutput.unknownInformation
    .map((item) => sanitizeUntrustedText(item))
    .filter(Boolean);

  if (
    !locationIsSupported(
      sanitizedLocation,
      options.locationHint ?? "",
      evidenceRecords,
    )
  ) {
    issues.push({
      code: "UNSUPPORTED_LOCATION_ASSERTION",
      severity: "warning",
      message: `Location assertion "${sanitizedLocation}" is not directly anchored in provided evidence.`,
      targetId: "location",
    });
    if (
      !unknownInformation.some((item) =>
        item.toLowerCase().includes("location"),
      )
    ) {
      unknownInformation.unshift(
        "Exact incident location could not be independently verified from supplied evidence.",
      );
    }
  }

  const immediateActions = rawOutput.immediateActions.map((a) =>
    sanitizeAction(a, validEvidenceIds, issues),
  );
  const actionsToAvoid = rawOutput.actionsToAvoid.map((a) =>
    sanitizeAction(a, validEvidenceIds, issues),
  );
  const followUpActions = rawOutput.followUpActions.map((a) =>
    sanitizeAction(a, validEvidenceIds, issues),
  );

  const observedHazards = rawOutput.observedHazards
    .map((h) => sanitizeUntrustedText(h))
    .filter(Boolean);
  const reportedHazards = rawOutput.reportedHazards
    .map((h) => sanitizeUntrustedText(h))
    .filter(Boolean);

  let urgency: UrgencyLevel = rawOutput.urgency;
  const combinedHazardText = [...observedHazards, ...reportedHazards]
    .join(" ")
    .toLowerCase();
  const hasSevereHazardKeyword = SEVERE_HAZARD_TERMS.some((term) =>
    combinedHazardText.includes(term),
  );

  if (urgency === "LOW" && hasSevereHazardKeyword) {
    issues.push({
      code: "INCONSISTENT_INCIDENT_DATA",
      severity: "error",
      message:
        "Urgency was marked LOW despite severe hazard indicators; escalated to HIGH pending verification.",
      targetId: "urgency",
    });
    urgency = "HIGH";
  }

  const sanitizedOutput: GeminiModelOutput = {
    incidentCategory: rawOutput.incidentCategory,
    extractedHumanIntent: sanitizeUntrustedText(rawOutput.extractedHumanIntent),
    situationSummary: sanitizeUntrustedText(rawOutput.situationSummary),
    urgency,
    urgencyRationale: sanitizeUntrustedText(rawOutput.urgencyRationale),
    location: sanitizedLocation || "Location not specified — verify immediately",
    affectedPeople: sanitizeUntrustedText(rawOutput.affectedPeople),
    observedHazards,
    reportedHazards,
    relevantMedicalHistory: sanitizeUntrustedText(rawOutput.relevantMedicalHistory),
    claims,
    contradictions,
    unknownInformation,
    immediateActions,
    actionsToAvoid,
    followUpActions,
    counterfactualChecks: rawOutput.counterfactualChecks,
  };

  const hasErrors = issues.some((issue) => issue.severity === "error");

  return {
    sanitizedOutput,
    verification: {
      passed: !hasErrors,
      checkedAt,
      totalClaims: claims.length,
      verifiedReferenceCount,
      issues,
    },
  };
}
