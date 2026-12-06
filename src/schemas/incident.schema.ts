import { z } from "zod";

export const incidentCategorySchema = z.enum([
  "urban_flood",
  "medical_emergency",
  "road_accident",
  "infrastructure_hazard",
  "severe_weather",
  "fire_rescue",
  "multi_hazard",
  "other_unclassified",
]);

export const urgencyLevelSchema = z.enum([
  "CRITICAL",
  "HIGH",
  "MODERATE",
  "LOW",
  "INDETERMINATE",
]);

export const claimStatusSchema = z.enum([
  "directly_observed",
  "user_reported",
  "externally_supported",
  "ai_inferred",
  "contradicted",
  "unknown",
]);

export const actionPrioritySchema = z.enum([
  "P0_IMMEDIATE",
  "P1_URGENT",
  "P2_FOLLOW_UP",
  "AVOID",
]);

export const authorizationRequirementSchema = z.enum([
  "none_informational",
  "user_confirmation",
  "emergency_services_handoff",
]);

export const evidenceClaimSchema = z.object({
  claimId: z.string().trim().min(1).max(64),
  statement: z.string().trim().min(1).max(600),
  status: claimStatusSchema,
  evidenceIds: z.array(z.string().trim().min(1).max(64)).max(20),
  timestamp: z.string().trim().max(64).nullable(),
  sourceUrl: z.string().trim().max(500).nullable(),
  retrievedAt: z.string().trim().max(64).nullable(),
  notes: z.string().trim().max(400),
});

export const contradictionRecordSchema = z.object({
  contradictionId: z.string().trim().min(1).max(64),
  topic: z.string().trim().min(1).max(200),
  claimA: z.string().trim().min(1).max(400),
  evidenceIdA: z.string().trim().min(1).max(64),
  claimB: z.string().trim().min(1).max(400),
  evidenceIdB: z.string().trim().min(1).max(64),
  safetyImpact: z.string().trim().min(1).max(400),
  resolutionStep: z.string().trim().min(1).max(400),
});

export const incidentActionSchema = z.object({
  actionId: z.string().trim().min(1).max(64),
  priority: actionPrioritySchema,
  description: z.string().trim().min(1).max(400),
  rationale: z.string().trim().min(1).max(500),
  supportingEvidenceIds: z.array(z.string().trim().min(1).max(64)).max(20),
  preconditions: z.array(z.string().trim().min(1).max(240)).max(10),
  safetyConsiderations: z.array(z.string().trim().min(1).max(240)).max(10),
  authorizationRequirement: authorizationRequirementSchema,
  requiresHumanAuthorization: z.boolean(),
});

export const counterfactualModelItemSchema = z.object({
  scenarioId: z.string().trim().min(1).max(64),
  originalAssumption: z.string().trim().min(1).max(300),
  hypotheticalCondition: z.string().trim().min(1).max(300),
  potentialUrgencyChange: z.string().trim().min(1).max(200),
  actionsAffected: z.array(z.string().trim().min(1).max(120)).max(10),
  requiredClarification: z.string().trim().min(1).max(300),
  saferFallback: z.string().trim().min(1).max(300),
});

export const geminiModelOutputSchema = z.object({
  incidentCategory: incidentCategorySchema,
  extractedHumanIntent: z.string().trim().min(1).max(600),
  situationSummary: z.string().trim().min(1).max(1200),
  urgency: urgencyLevelSchema,
  urgencyRationale: z.string().trim().min(1).max(600),
  location: z.string().trim().min(1).max(300),
  affectedPeople: z.string().trim().min(1).max(400),
  observedHazards: z.array(z.string().trim().min(1).max(240)).max(20),
  reportedHazards: z.array(z.string().trim().min(1).max(240)).max(20),
  relevantMedicalHistory: z.string().trim().max(500),
  claims: z.array(evidenceClaimSchema).min(1).max(40),
  contradictions: z.array(contradictionRecordSchema).max(20),
  unknownInformation: z.array(z.string().trim().min(1).max(300)).max(20),
  immediateActions: z.array(incidentActionSchema).max(15),
  actionsToAvoid: z.array(incidentActionSchema).max(15),
  followUpActions: z.array(incidentActionSchema).max(15),
  counterfactualChecks: z.array(counterfactualModelItemSchema).max(10),
});

export type GeminiModelOutput = z.infer<typeof geminiModelOutputSchema>;

/**
 * Explicit JSON Schema sent to the Gemini API (`responseJsonSchema`).
 * Kept strictly within Gemini's supported JSON Schema subset so structured
 * generation remains reliable across Gemini 2.5 models.
 */
export const GEMINI_RESPONSE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "incidentCategory",
    "extractedHumanIntent",
    "situationSummary",
    "urgency",
    "urgencyRationale",
    "location",
    "affectedPeople",
    "observedHazards",
    "reportedHazards",
    "relevantMedicalHistory",
    "claims",
    "contradictions",
    "unknownInformation",
    "immediateActions",
    "actionsToAvoid",
    "followUpActions",
    "counterfactualChecks",
  ],
  properties: {
    incidentCategory: {
      type: "string",
      enum: [
        "urban_flood",
        "medical_emergency",
        "road_accident",
        "infrastructure_hazard",
        "severe_weather",
        "fire_rescue",
        "multi_hazard",
        "other_unclassified",
      ],
    },
    extractedHumanIntent: { type: "string" },
    situationSummary: { type: "string" },
    urgency: {
      type: "string",
      enum: ["CRITICAL", "HIGH", "MODERATE", "LOW", "INDETERMINATE"],
    },
    urgencyRationale: { type: "string" },
    location: { type: "string" },
    affectedPeople: { type: "string" },
    observedHazards: { type: "array", items: { type: "string" } },
    reportedHazards: { type: "array", items: { type: "string" } },
    relevantMedicalHistory: { type: "string" },
    claims: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "claimId",
          "statement",
          "status",
          "evidenceIds",
          "timestamp",
          "sourceUrl",
          "retrievedAt",
          "notes",
        ],
        properties: {
          claimId: { type: "string" },
          statement: { type: "string" },
          status: {
            type: "string",
            enum: [
              "directly_observed",
              "user_reported",
              "externally_supported",
              "ai_inferred",
              "contradicted",
              "unknown",
            ],
          },
          evidenceIds: { type: "array", items: { type: "string" } },
          timestamp: { type: ["string", "null"] },
          sourceUrl: { type: ["string", "null"] },
          retrievedAt: { type: ["string", "null"] },
          notes: { type: "string" },
        },
      },
    },
    contradictions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "contradictionId",
          "topic",
          "claimA",
          "evidenceIdA",
          "claimB",
          "evidenceIdB",
          "safetyImpact",
          "resolutionStep",
        ],
        properties: {
          contradictionId: { type: "string" },
          topic: { type: "string" },
          claimA: { type: "string" },
          evidenceIdA: { type: "string" },
          claimB: { type: "string" },
          evidenceIdB: { type: "string" },
          safetyImpact: { type: "string" },
          resolutionStep: { type: "string" },
        },
      },
    },
    unknownInformation: { type: "array", items: { type: "string" } },
    immediateActions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "actionId",
          "priority",
          "description",
          "rationale",
          "supportingEvidenceIds",
          "preconditions",
          "safetyConsiderations",
          "authorizationRequirement",
          "requiresHumanAuthorization",
        ],
        properties: {
          actionId: { type: "string" },
          priority: {
            type: "string",
            enum: ["P0_IMMEDIATE", "P1_URGENT", "P2_FOLLOW_UP", "AVOID"],
          },
          description: { type: "string" },
          rationale: { type: "string" },
          supportingEvidenceIds: { type: "array", items: { type: "string" } },
          preconditions: { type: "array", items: { type: "string" } },
          safetyConsiderations: { type: "array", items: { type: "string" } },
          authorizationRequirement: {
            type: "string",
            enum: [
              "none_informational",
              "user_confirmation",
              "emergency_services_handoff",
            ],
          },
          requiresHumanAuthorization: { type: "boolean" },
        },
      },
    },
    actionsToAvoid: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "actionId",
          "priority",
          "description",
          "rationale",
          "supportingEvidenceIds",
          "preconditions",
          "safetyConsiderations",
          "authorizationRequirement",
          "requiresHumanAuthorization",
        ],
        properties: {
          actionId: { type: "string" },
          priority: {
            type: "string",
            enum: ["P0_IMMEDIATE", "P1_URGENT", "P2_FOLLOW_UP", "AVOID"],
          },
          description: { type: "string" },
          rationale: { type: "string" },
          supportingEvidenceIds: { type: "array", items: { type: "string" } },
          preconditions: { type: "array", items: { type: "string" } },
          safetyConsiderations: { type: "array", items: { type: "string" } },
          authorizationRequirement: {
            type: "string",
            enum: [
              "none_informational",
              "user_confirmation",
              "emergency_services_handoff",
            ],
          },
          requiresHumanAuthorization: { type: "boolean" },
        },
      },
    },
    followUpActions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "actionId",
          "priority",
          "description",
          "rationale",
          "supportingEvidenceIds",
          "preconditions",
          "safetyConsiderations",
          "authorizationRequirement",
          "requiresHumanAuthorization",
        ],
        properties: {
          actionId: { type: "string" },
          priority: {
            type: "string",
            enum: ["P0_IMMEDIATE", "P1_URGENT", "P2_FOLLOW_UP", "AVOID"],
          },
          description: { type: "string" },
          rationale: { type: "string" },
          supportingEvidenceIds: { type: "array", items: { type: "string" } },
          preconditions: { type: "array", items: { type: "string" } },
          safetyConsiderations: { type: "array", items: { type: "string" } },
          authorizationRequirement: {
            type: "string",
            enum: [
              "none_informational",
              "user_confirmation",
              "emergency_services_handoff",
            ],
          },
          requiresHumanAuthorization: { type: "boolean" },
        },
      },
    },
    counterfactualChecks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "scenarioId",
          "originalAssumption",
          "hypotheticalCondition",
          "potentialUrgencyChange",
          "actionsAffected",
          "requiredClarification",
          "saferFallback",
        ],
        properties: {
          scenarioId: { type: "string" },
          originalAssumption: { type: "string" },
          hypotheticalCondition: { type: "string" },
          potentialUrgencyChange: { type: "string" },
          actionsAffected: { type: "array", items: { type: "string" } },
          requiredClarification: { type: "string" },
          saferFallback: { type: "string" },
        },
      },
    },
  },
} as const;
