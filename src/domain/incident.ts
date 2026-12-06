import type { EmergencyContactOption, IncidentAction } from "./action";
import type { EvidenceRecord } from "./evidence";

export type IncidentCategory =
  | "urban_flood"
  | "medical_emergency"
  | "road_accident"
  | "infrastructure_hazard"
  | "severe_weather"
  | "fire_rescue"
  | "multi_hazard"
  | "other_unclassified";

export type UrgencyLevel =
  | "CRITICAL"
  | "HIGH"
  | "MODERATE"
  | "LOW"
  | "INDETERMINATE";

export type ClaimStatus =
  | "directly_observed"
  | "user_reported"
  | "externally_supported"
  | "ai_inferred"
  | "contradicted"
  | "unknown";

export interface EvidenceClaim {
  claimId: string;
  statement: string;
  status: ClaimStatus;
  evidenceIds: string[];
  timestamp: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
  notes: string;
}

export interface ContradictionRecord {
  contradictionId: string;
  topic: string;
  claimA: string;
  evidenceIdA: string;
  claimB: string;
  evidenceIdB: string;
  safetyImpact: string;
  resolutionStep: string;
}

export interface CounterfactualScenario {
  scenarioId: string;
  originalAssumption: string;
  hypotheticalCondition: string;
  potentialUrgencyChange: string;
  actionsAffected: string[];
  requiredClarification: string;
  saferFallback: string;
  isHypothetical: true;
}

export type VerificationIssueCode =
  | "MISSING_EVIDENCE_REF"
  | "INVALID_EVIDENCE_ID"
  | "CONTRADICTORY_CLAIM_STATUS"
  | "UNSUPPORTED_EXTERNAL_VERIFICATION"
  | "MISSING_ACTION_PREREQUISITE"
  | "UNSUPPORTED_LOCATION_ASSERTION"
  | "STALE_SOURCE_TIMESTAMP"
  | "INCONSISTENT_INCIDENT_DATA"
  | "UNSAFE_URL"
  | "INJECTION_ARTIFACT_DETECTED";

export interface VerificationIssue {
  code: VerificationIssueCode;
  severity: "warning" | "error";
  message: string;
  targetId: string;
}

export interface VerificationSummary {
  passed: boolean;
  checkedAt: string;
  totalClaims: number;
  verifiedReferenceCount: number;
  issues: VerificationIssue[];
}

export interface ResponderBriefing {
  incidentId: string;
  incidentCategory: IncidentCategory;
  urgency: UrgencyLevel;
  location: string;
  affectedIndividuals: string;
  observedHazards: string[];
  reportedHazards: string[];
  assistanceRequired: string;
  relevantMedicalHistory: string;
  unknownInformation: string[];
  evidenceAndVerificationStatus: string;
  generatedAt: string;
  prototypeDisclaimer: string;
}

export interface ProcessingMetadata {
  provider: string;
  model: string;
  latencyMs: number;
  evidenceCount: number;
  modalitiesProcessed: string[];
  verificationIssueCount: number;
  inputTokens: number | null;
  outputTokens: number | null;
  processedAt: string;
}

export interface IncidentAnalysis {
  incidentId: string;
  incidentCategory: IncidentCategory;
  extractedHumanIntent: string;
  situationSummary: string;
  urgency: UrgencyLevel;
  urgencyRationale: string;
  location: string;
  affectedPeople: string;
  observedHazards: string[];
  reportedHazards: string[];
  evidenceRecords: EvidenceRecord[];
  claims: EvidenceClaim[];
  contradictions: ContradictionRecord[];
  unknownInformation: string[];
  immediateActions: IncidentAction[];
  actionsToAvoid: IncidentAction[];
  followUpActions: IncidentAction[];
  emergencyContacts: EmergencyContactOption[];
  counterfactualChecks: CounterfactualScenario[];
  verification: VerificationSummary;
  responderBriefing: ResponderBriefing;
  metadata: ProcessingMetadata;
}
