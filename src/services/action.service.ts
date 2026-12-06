import { randomUUID } from "node:crypto";
import type {
  ActionPriority,
  EmergencyContactOption,
  IncidentAction,
} from "@/domain/action";
import type {
  IncidentAnalysis,
  IncidentCategory,
  ResponderBriefing,
} from "@/domain/incident";
import { measureLatency } from "@/lib/performance";
import { sanitizeTelUri, sanitizeUntrustedText } from "@/lib/security";
import type { DecodedAttachment } from "@/lib/validation";
import type {
  AnalyzeRequestInput,
  ReassessRequestInput,
} from "@/schemas/request.schema";
import { evaluateCounterfactuals } from "./counterfactual.service";
import { normalizeEvidenceBundle } from "./evidence.service";
import type { IncidentReasonerProvider } from "./gemini.service";
import { verifyAndSanitizeModelOutput } from "./verification.service";

const PRIORITY_RANK: Record<ActionPriority, number> = {
  P0_IMMEDIATE: 0,
  P1_URGENT: 1,
  P2_FOLLOW_UP: 2,
  AVOID: 3,
};

export function prioritizeAndSortActions(
  actions: IncidentAction[],
): IncidentAction[] {
  return [...actions].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  );
}

export function selectEmergencyContacts(
  jurisdiction: "IN" | "US" | "GLOBAL",
  category: IncidentCategory,
): EmergencyContactOption[] {
  const buildContact = (
    contactId: string,
    label: string,
    number: string,
    jur: string,
    rationale: string,
    whenToUse: string,
    verifiedDefault: boolean,
  ): EmergencyContactOption => ({
    contactId,
    label,
    number,
    jurisdiction: jur,
    telUri: sanitizeTelUri(number) ?? "tel:112",
    rationale,
    whenToUse,
    verifiedDefault,
  });

  if (jurisdiction === "IN") {
    const contacts: EmergencyContactOption[] = [
      buildContact(
        "EC-IN-112",
        "India National Emergency Response (ERSS)",
        "112",
        "IN",
        "Unified emergency dispatch across Police, Fire, and Ambulance services in India.",
        "Use immediately for any life-threatening, flood, medical, or road accident emergency.",
        true,
      ),
    ];

    if (category === "medical_emergency" || category === "road_accident") {
      contacts.push(
        buildContact(
          "EC-IN-108",
          "Emergency Medical Ambulance",
          "108",
          "IN",
          "Dedicated emergency medical transport and trauma ambulance helpline across most Indian states.",
          "Use for acute medical emergencies, trauma, or patient transport.",
          true,
        ),
      );
    }

    if (category === "urban_flood" || category === "severe_weather") {
      contacts.push(
        buildContact(
          "EC-IN-1070",
          "State Disaster Management Control Room",
          "1070",
          "IN",
          "Disaster relief coordination helpline for flood rescue and evacuation alerts.",
          "Use for non-immediate flood relief coordination or verifying official shelter/closure status.",
          true,
        ),
      );
    }

    if (category === "fire_rescue") {
      contacts.push(
        buildContact(
          "EC-IN-101",
          "Fire & Rescue Services",
          "101",
          "IN",
          "Direct fire brigade and rescue dispatch.",
          "Use for active fire, smoke entrapment, or structural rescue.",
          true,
        ),
      );
    }

    return contacts;
  }

  if (jurisdiction === "US") {
    return [
      buildContact(
        "EC-US-911",
        "Emergency Services (Police / Fire / EMS)",
        "911",
        "US",
        "Unified emergency dispatch for the United States.",
        "Call immediately for any life safety, medical, fire, or traffic emergency.",
        true,
      ),
    ];
  }

  return [
    buildContact(
      "EC-GLOBAL-112",
      "International GSM Emergency Number",
      "112",
      "GLOBAL",
      "Standard emergency number recognized across mobile networks in most countries (or local equivalent such as 911/999).",
      "Call immediately or use your confirmed local emergency service number.",
      true,
    ),
  ];
}

export function buildResponderBriefing(
  analysisCore: Omit<
    IncidentAnalysis,
    "responderBriefing" | "metadata" | "emergencyContacts"
  > & { relevantMedicalHistory: string },
  generatedAt: string,
): ResponderBriefing {
  const verifiedCount = analysisCore.claims.filter(
    (c) => c.status === "directly_observed" || c.status === "externally_supported",
  ).length;
  const reportedCount = analysisCore.claims.filter(
    (c) => c.status === "user_reported",
  ).length;
  const contradictedCount = analysisCore.contradictions.length;

  const assistanceSummary =
    analysisCore.immediateActions[0]?.description ??
    "Human assessment and emergency triage requested.";

  return {
    incidentId: analysisCore.incidentId,
    incidentCategory: analysisCore.incidentCategory,
    urgency: analysisCore.urgency,
    location: analysisCore.location,
    affectedIndividuals: analysisCore.affectedPeople,
    observedHazards: analysisCore.observedHazards,
    reportedHazards: analysisCore.reportedHazards,
    assistanceRequired: assistanceSummary,
    relevantMedicalHistory:
      analysisCore.relevantMedicalHistory || "None provided or unconfirmed.",
    unknownInformation: analysisCore.unknownInformation,
    evidenceAndVerificationStatus: `${analysisCore.evidenceRecords.length} evidence item(s) normalized; ${verifiedCount} directly observed/externally supported claim(s), ${reportedCount} user-reported claim(s), ${contradictedCount} contradiction(s), ${analysisCore.verification.issues.length} verification flag(s).`,
    generatedAt,
    prototypeDisclaimer:
      "RESQ is a decision-support prototype. No emergency service has been automatically contacted; human authorization and direct calling are required.",
  };
}

export function formatIncidentTextReport(analysis: IncidentAnalysis): string {
  const b = analysis.responderBriefing;
  const lines: string[] = [
    `RESQ RESPONDER BRIEFING — ${b.incidentId}`,
    `Generated: ${b.generatedAt}`,
    `Category: ${b.incidentCategory} | Urgency: ${b.urgency}`,
    `Location: ${b.location}`,
    `Affected People: ${b.affectedIndividuals}`,
    `Extracted Intent: ${analysis.extractedHumanIntent}`,
    "",
    `SUMMARY: ${analysis.situationSummary}`,
    `URGENCY RATIONALE: ${analysis.urgencyRationale}`,
    "",
    "OBSERVED HAZARDS:",
    ...(b.observedHazards.length > 0
      ? b.observedHazards.map((h) => `- ${h}`)
      : ["- None directly observed"]),
    "",
    "REPORTED HAZARDS:",
    ...(b.reportedHazards.length > 0
      ? b.reportedHazards.map((h) => `- ${h}`)
      : ["- None reported"]),
    "",
    `RELEVANT MEDICAL HISTORY: ${b.relevantMedicalHistory}`,
    "",
    "IMMEDIATE ACTIONS (HUMAN AUTHORIZATION REQUIRED):",
    ...analysis.immediateActions.map(
      (a) =>
        `- [${a.actionId} | ${a.priority}] ${a.description} (Evidence: ${a.supportingEvidenceIds.join(", ") || "none"})`,
    ),
    "",
    "ACTIONS TO AVOID:",
    ...(analysis.actionsToAvoid.length > 0
      ? analysis.actionsToAvoid.map((a) => `- [${a.actionId}] ${a.description}`)
      : ["- None identified"]),
    "",
    "UNKNOWN INFORMATION:",
    ...(b.unknownInformation.length > 0
      ? b.unknownInformation.map((u) => `- ${u}`)
      : ["- None flagged"]),
    "",
    `VERIFICATION STATUS: ${b.evidenceAndVerificationStatus}`,
    `DISCLAIMER: ${b.prototypeDisclaimer}`,
  ];
  return lines.join("\n");
}

export async function orchestrateIncidentAnalysis(
  input: AnalyzeRequestInput | ReassessRequestInput,
  decodedAttachments: DecodedAttachment[],
  provider: IncidentReasonerProvider,
  options: { signal?: AbortSignal; nowIso?: string } = {},
): Promise<IncidentAnalysis> {
  const nowIso = options.nowIso ?? new Date().toISOString();
  const incidentId =
    ("previousIncidentId" in input && input.previousIncidentId) ||
    input.incidentId ||
    `RESQ-${randomUUID().slice(0, 8).toUpperCase()}`;

  const bundle = normalizeEvidenceBundle(input, decodedAttachments, nowIso);

  const reassessmentContext =
    "previousIncidentId" in input
      ? {
          previousIncidentId: input.previousIncidentId,
          previousSummary: sanitizeUntrustedText(input.previousSummary),
          completedActionIds: input.completedActionIds,
          clarificationNotes: sanitizeUntrustedText(input.clarificationNotes),
        }
      : undefined;

  const { result: providerResult, latencyMs } = await measureLatency(() =>
    provider.analyzeIncident({
      incidentId,
      evidenceRecords: bundle.records,
      modalityParts: bundle.modalityParts,
      locationHint: sanitizeUntrustedText(input.locationHint),
      jurisdiction: input.jurisdiction,
      language: input.language,
      includeCounterfactuals: input.includeCounterfactuals,
      reassessmentContext,
      signal: options.signal,
    }),
  );

  const { sanitizedOutput, verification } = verifyAndSanitizeModelOutput(
    providerResult.output,
    bundle.records,
    {
      nowIso,
      locationHint: input.locationHint,
    },
  );

  const counterfactualChecks = evaluateCounterfactuals(
    sanitizedOutput,
    bundle.records,
    input.includeCounterfactuals,
  );

  const immediateActions = prioritizeAndSortActions(sanitizedOutput.immediateActions);
  const actionsToAvoid = prioritizeAndSortActions(sanitizedOutput.actionsToAvoid);
  const followUpActions = prioritizeAndSortActions(sanitizedOutput.followUpActions);
  const emergencyContacts = selectEmergencyContacts(
    input.jurisdiction,
    sanitizedOutput.incidentCategory,
  );

  const responderBriefing = buildResponderBriefing(
    {
      incidentId,
      incidentCategory: sanitizedOutput.incidentCategory,
      urgency: sanitizedOutput.urgency,
      location: sanitizedOutput.location,
      affectedPeople: sanitizedOutput.affectedPeople,
      observedHazards: sanitizedOutput.observedHazards,
      reportedHazards: sanitizedOutput.reportedHazards,
      relevantMedicalHistory: sanitizedOutput.relevantMedicalHistory,
      extractedHumanIntent: sanitizedOutput.extractedHumanIntent,
      situationSummary: sanitizedOutput.situationSummary,
      urgencyRationale: sanitizedOutput.urgencyRationale,
      evidenceRecords: bundle.records,
      claims: sanitizedOutput.claims,
      contradictions: sanitizedOutput.contradictions,
      unknownInformation: sanitizedOutput.unknownInformation,
      immediateActions,
      actionsToAvoid,
      followUpActions,
      counterfactualChecks,
      verification,
    },
    nowIso,
  );

  return {
    incidentId,
    incidentCategory: sanitizedOutput.incidentCategory,
    extractedHumanIntent: sanitizedOutput.extractedHumanIntent,
    situationSummary: sanitizedOutput.situationSummary,
    urgency: sanitizedOutput.urgency,
    urgencyRationale: sanitizedOutput.urgencyRationale,
    location: sanitizedOutput.location,
    affectedPeople: sanitizedOutput.affectedPeople,
    observedHazards: sanitizedOutput.observedHazards,
    reportedHazards: sanitizedOutput.reportedHazards,
    evidenceRecords: bundle.records,
    claims: sanitizedOutput.claims,
    contradictions: sanitizedOutput.contradictions,
    unknownInformation: sanitizedOutput.unknownInformation,
    immediateActions,
    actionsToAvoid,
    followUpActions,
    emergencyContacts,
    counterfactualChecks,
    verification,
    responderBriefing,
    metadata: {
      provider: providerResult.provider,
      model: providerResult.model,
      latencyMs,
      evidenceCount: bundle.records.length,
      modalitiesProcessed: bundle.modalitiesProcessed,
      verificationIssueCount: verification.issues.length,
      inputTokens: providerResult.inputTokens,
      outputTokens: providerResult.outputTokens,
      processedAt: nowIso,
    },
  };
}
