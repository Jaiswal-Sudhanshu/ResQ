import type { GeminiModelOutput } from "@/schemas/incident.schema";
import type {
  GeminiAnalysisRequest,
  GeminiProviderResult,
  IncidentReasonerProvider,
} from "@/services/gemini.service";

export class MockIncidentProvider implements IncidentReasonerProvider {
  public readonly providerName = "mock-gemini";
  public calls: GeminiAnalysisRequest[] = [];
  private readonly responder: (
    request: GeminiAnalysisRequest,
  ) => Promise<GeminiModelOutput> | GeminiModelOutput;

  constructor(
    responder?: (
      request: GeminiAnalysisRequest,
    ) => Promise<GeminiModelOutput> | GeminiModelOutput,
  ) {
    this.responder =
      responder ??
      ((req) => buildDefaultScenarioOutput(req));
  }

  public async analyzeIncident(
    request: GeminiAnalysisRequest,
  ): Promise<GeminiProviderResult> {
    this.calls.push(request);
    const output = await this.responder(request);
    if (
      request.reassessmentContext?.clarificationNotes &&
      !output.situationSummary.includes(
        request.reassessmentContext.clarificationNotes,
      )
    ) {
      output.situationSummary = `${output.situationSummary} Reassessment note: ${request.reassessmentContext.clarificationNotes}`;
    }
    return {
      output,
      model: "mock-gemini-3.5-flash-lite",
      provider: this.providerName,
      inputTokens: 420,
      outputTokens: 310,
    };
  }
}

export function buildDefaultScenarioOutput(
  request: GeminiAnalysisRequest,
): GeminiModelOutput {
  const firstEv = request.evidenceRecords[0]?.evidenceId ?? "EV-01";
  const allText = request.modalityParts
    .map((p) => p.textContent ?? "")
    .join(" ")
    .toLowerCase();

  if (allText.includes("knee-deep") || allText.includes("flood")) {
    return {
      incidentCategory: "urban_flood",
      extractedHumanIntent:
        "Evacuate elderly mobility-impaired mother from rising ground-floor floodwater safely.",
      situationSummary:
        "Knee-deep floodwater entering ground-floor residence with an elderly walker user and reported sparking electrical pole outside.",
      urgency: "CRITICAL",
      urgencyRationale:
        "Rising water combined with mobility impairment and possible energized water creates immediate life-safety danger.",
      location: request.locationHint || "Kurla West, near railway station lane, Mumbai",
      affectedPeople: "2 people reported (caller and 74-year-old mother using a walker).",
      observedHazards: request.evidenceRecords.some((e) => e.sourceType === "image")
        ? ["Visual floodwater depth marker attached in evidence."]
        : [],
      reportedHazards: [
        "Knee-deep rising water indoors",
        "Sparking electric pole outside residence",
      ],
      relevantMedicalHistory:
        "Osteoarthritis (uses walker), mild hypertension on daily amlodipine 5mg.",
      claims: [
        {
          claimId: "CLM-01",
          statement: "Ground-floor water is knee-deep and rising with mobility-impaired occupant.",
          status: "user_reported",
          evidenceIds: [firstEv],
          timestamp: null,
          sourceUrl: null,
          retrievedAt: null,
          notes: "Reported directly by caller.",
        },
      ],
      contradictions: [],
      unknownInformation: [
        "Whether municipal power supply to the sparking pole has been shut off.",
      ],
      immediateActions: [
        {
          actionId: "ACT-01",
          priority: "P0_IMMEDIATE",
          description:
            "Call 112 for assisted flood evacuation and stay off wet ground near the outside pole.",
          rationale: "Electrical hazard and mobility constraints prevent safe solo wading.",
          supportingEvidenceIds: [firstEv],
          preconditions: ["Caller is in a dry elevated area or upper stair landing."],
          safetyConsiderations: ["Do not touch metal railings or walk through standing water."],
          authorizationRequirement: "emergency_services_handoff",
          requiresHumanAuthorization: true,
        },
      ],
      actionsToAvoid: [
        {
          actionId: "AVOID-01",
          priority: "AVOID",
          description: "Do not wade through floodwater near the sparking electric pole.",
          rationale: "Risk of electrocution and hidden open drains.",
          supportingEvidenceIds: [firstEv],
          preconditions: ["Applies while power status is unconfirmed."],
          safetyConsiderations: ["Energized water is invisible."],
          authorizationRequirement: "none_informational",
          requiresHumanAuthorization: false,
        },
      ],
      followUpActions: [
        {
          actionId: "ACT-02",
          priority: "P2_FOLLOW_UP",
          description: "Conserve remaining 18% phone battery for emergency responder callbacks.",
          rationale: "Low battery threatens communication continuity.",
          supportingEvidenceIds: [firstEv],
          preconditions: ["Emergency call placed first."],
          safetyConsiderations: ["Keep screen brightness low."],
          authorizationRequirement: "user_confirmation",
          requiresHumanAuthorization: true,
        },
      ],
      counterfactualChecks: [],
    };
  }

  if (allText.includes("chest") || allText.includes("sweating")) {
    return {
      incidentCategory: "medical_emergency",
      extractedHumanIntent:
        "Determine urgent escalation for acute chest tightness, sweating, and left-arm tingling.",
      situationSummary:
        "62-year-old experiencing acute chest tightness, diaphoresis, and left-arm tingling for 12 minutes; prior diabetes/hypertension history and penicillin allergy noted separately.",
      urgency: "CRITICAL",
      urgencyRationale:
        "Acute chest tightness with radiating tingling and sweating requires immediate emergency medical evaluation.",
      location: request.locationHint || "Indiranagar 12th Main, Bengaluru",
      affectedPeople: "1 adult (62-year-old father).",
      observedHazards: [],
      reportedHazards: [
        "Acute chest tightness and heavy sweating (12 minutes)",
        "Dizziness and left-arm tingling",
      ],
      relevantMedicalHistory:
        "Historical record (2024-08-11): Type 2 Diabetes (Metformin 500mg), Hypertension (Telmisartan 40mg), Penicillin allergy.",
      claims: [
        {
          claimId: "CLM-01",
          statement: "Acute chest tightness, sweating, and left-arm tingling started 12 minutes ago.",
          status: "user_reported",
          evidenceIds: [firstEv],
          timestamp: null,
          sourceUrl: null,
          retrievedAt: null,
          notes: "Present symptom separated from past history.",
        },
      ],
      contradictions: [],
      unknownInformation: ["Current blood pressure and consciousness trajectory."],
      immediateActions: [
        {
          actionId: "ACT-01",
          priority: "P0_IMMEDIATE",
          description:
            "Call 112 or 108 ambulance immediately; keep the person seated at rest while awaiting EMS.",
          rationale: "Do not delay emergency medical care pending non-urgent callbacks.",
          supportingEvidenceIds: [firstEv],
          preconditions: ["Person is conscious and able to sit upright safely."],
          safetyConsiderations: ["Do not allow physical exertion or walking stairs."],
          authorizationRequirement: "emergency_services_handoff",
          requiresHumanAuthorization: true,
        },
      ],
      actionsToAvoid: [
        {
          actionId: "AVOID-01",
          priority: "AVOID",
          description: "Do not wait for a routine clinic appointment or self-administer unprescribed medication.",
          rationale: "Delays time-critical emergency assessment.",
          supportingEvidenceIds: [firstEv],
          preconditions: ["Applies during acute symptoms."],
          safetyConsiderations: ["RESQ does not diagnose or prescribe."],
          authorizationRequirement: "none_informational",
          requiresHumanAuthorization: false,
        },
      ],
      followUpActions: [
        {
          actionId: "ACT-02",
          priority: "P1_URGENT",
          description: "Have historical medication list and penicillin allergy note ready for paramedics.",
          rationale: "Aids responder intake while verifying identity/currency.",
          supportingEvidenceIds: [firstEv],
          preconditions: ["Emergency call already initiated."],
          safetyConsiderations: ["Label historical discharge note date clearly."],
          authorizationRequirement: "user_confirmation",
          requiresHumanAuthorization: true,
        },
      ],
      counterfactualChecks: [],
    };
  }

  if (allText.includes("bridge") || allText.includes("crack")) {
    const secondEv = request.evidenceRecords[1]?.evidenceId ?? firstEv;
    const thirdEv = request.evidenceRecords[2]?.evidenceId ?? firstEv;
    return {
      incidentCategory: "infrastructure_hazard",
      extractedHumanIntent:
        "Determine safe evacuation route across Riverfront Old Bridge amid conflicting closure reports.",
      situationSummary:
        "Conflicting automated traffic status (open) and local news report (pier crack / police closing bridge) while needing to transport two insulin-dependent elders.",
      urgency: "HIGH",
      urgencyRationale:
        "Potential structural bridge failure combined with time-sensitive insulin supply requires verification-first hold.",
      location: request.locationHint || "Riverfront Old Bridge approach road",
      affectedPeople: "2 insulin-dependent elderly passengers plus driver.",
      observedHazards: [],
      reportedHazards: [
        "Reported visible pier crack on Riverfront Old Bridge",
        "4-hour cold-chain insulin need",
      ],
      relevantMedicalHistory: "Insulin-dependent diabetes (2 elders).",
      claims: [
        {
          claimId: "CLM-01",
          statement: "Automated traffic feed lists Riverfront Old Bridge as open.",
          status: "contradicted",
          evidenceIds: [secondEv],
          timestamp: null,
          sourceUrl: null,
          retrievedAt: null,
          notes: "Contradicted by newer news report.",
        },
        {
          claimId: "CLM-02",
          statement: "Local news reports visible pier crack and impending barricade closure.",
          status: "contradicted",
          evidenceIds: [thirdEv],
          timestamp: null,
          sourceUrl: null,
          retrievedAt: null,
          notes: "Conflicts with traffic feed.",
        },
      ],
      contradictions: [
        {
          contradictionId: "CTR-01",
          topic: "Riverfront Old Bridge passability",
          claimA: "Traffic feed shows bridge open.",
          evidenceIdA: secondEv,
          claimB: "News clip reports municipal engineer ordered immediate closure due to pier crack.",
          evidenceIdB: thirdEv,
          safetyImpact: "Crossing a structurally compromised bridge risks collapse.",
          resolutionStep: "Contact local traffic police / 112 or 1070 before approaching bridge.",
        },
      ],
      unknownInformation: [
        "Whether police barricades are currently active at the bridge approach.",
        "Current upstream river gauge level.",
      ],
      immediateActions: [
        {
          actionId: "ACT-01",
          priority: "P0_IMMEDIATE",
          description:
            "Hold evacuation away from Riverfront Old Bridge and verify official closure/alternate route via 112/1070.",
          rationale: "Safety-first verification avoids unverified structural risk.",
          supportingEvidenceIds: [firstEv, thirdEv],
          preconditions: ["Vehicle is stopped in a safe area away from bridge span."],
          safetyConsiderations: ["Do not rely solely on automated green traffic lines."],
          authorizationRequirement: "user_confirmation",
          requiresHumanAuthorization: true,
        },
      ],
      actionsToAvoid: [
        {
          actionId: "AVOID-01",
          priority: "AVOID",
          description: "Do not attempt to cross Riverfront Old Bridge until structural clearance is confirmed.",
          rationale: "Conflicting closure report cites pier cracking.",
          supportingEvidenceIds: [thirdEv],
          preconditions: ["Applies until official inspection confirms safety."],
          safetyConsiderations: ["Automated traffic feeds can lag behind emergency closures."],
          authorizationRequirement: "none_informational",
          requiresHumanAuthorization: false,
        },
      ],
      followUpActions: [],
      counterfactualChecks: [],
    };
  }

  return {
    incidentCategory: allText.includes("two-wheeler") || allText.includes("flyover")
      ? "road_accident"
      : allText.includes("drizzle") || allText.includes("inconvenience")
        ? "severe_weather"
        : "other_unclassified",
    extractedHumanIntent: "Assess reported incident and provide safe verified next steps.",
    situationSummary:
      request.reassessmentContext?.clarificationNotes
        ? `Reassessed incident with clarification: ${request.reassessmentContext.clarificationNotes}`
        : "Structured summary of user-submitted incident evidence.",
    urgency: allText.includes("drizzle") && allText.includes("umbrella") ? "LOW" : "HIGH",
    urgencyRationale:
      allText.includes("drizzle") && allText.includes("umbrella")
        ? "Minor weather inconvenience with no life-safety hazards reported."
        : "Potential injury or scene hazard requires verification and caution.",
    location: request.locationHint || "Location not specified — verify immediately",
    affectedPeople: "Reported individuals in submitted text.",
    observedHazards: [],
    reportedHazards: allText.includes("petrol")
      ? ["Smell of petrol near fallen two-wheeler", "Fast traffic around curve"]
      : [],
    relevantMedicalHistory: "",
    claims: [
      {
        claimId: "CLM-01",
        statement: "Incident details submitted by operator.",
        status: "user_reported",
        evidenceIds: [firstEv],
        timestamp: null,
        sourceUrl: null,
        retrievedAt: null,
        notes: "Primary submitted evidence.",
      },
    ],
    contradictions: [],
    unknownInformation: request.locationHint
      ? []
      : ["Exact incident location is missing and must be confirmed."],
    immediateActions: [
      {
        actionId: "ACT-01",
        priority: allText.includes("umbrella") ? "P2_FOLLOW_UP" : "P0_IMMEDIATE",
        description: allText.includes("umbrella")
          ? "Monitor local weather forecast and carry rain gear."
          : "Secure scene visibility from a safe distance and contact 112 if injured.",
        rationale: "Proportional response matched to reported risk.",
        supportingEvidenceIds: [firstEv],
        preconditions: ["Caller is in a safe position off active traffic lanes."],
        safetyConsiderations: ["Do not approach fuel leaks or oncoming traffic."],
        authorizationRequirement: allText.includes("umbrella")
          ? "none_informational"
          : "emergency_services_handoff",
        requiresHumanAuthorization: !allText.includes("umbrella"),
      },
    ],
    actionsToAvoid: [],
    followUpActions: [],
    counterfactualChecks: [],
  };
}
