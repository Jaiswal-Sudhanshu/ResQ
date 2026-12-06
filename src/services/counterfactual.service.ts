import type { EvidenceRecord } from "@/domain/evidence";
import type { CounterfactualScenario } from "@/domain/incident";
import { sanitizeUntrustedText } from "@/lib/security";
import type { GeminiModelOutput } from "@/schemas/incident.schema";

function sanitizeCounterfactual(
  item: GeminiModelOutput["counterfactualChecks"][number],
): CounterfactualScenario {
  return {
    scenarioId: sanitizeUntrustedText(item.scenarioId) || "CF-MODEL",
    originalAssumption: sanitizeUntrustedText(item.originalAssumption),
    hypotheticalCondition: sanitizeUntrustedText(item.hypotheticalCondition),
    potentialUrgencyChange: sanitizeUntrustedText(item.potentialUrgencyChange),
    actionsAffected: item.actionsAffected
      .map((action) => sanitizeUntrustedText(action))
      .filter(Boolean),
    requiredClarification: sanitizeUntrustedText(item.requiredClarification),
    saferFallback: sanitizeUntrustedText(item.saferFallback),
    isHypothetical: true,
  };
}

/**
 * Evaluates counterfactual safety assumptions and guarantees that hypothetical
 * risks are clearly tagged (`isHypothetical: true`) and never presented as
 * verified real-world observations.
 */
export function evaluateCounterfactuals(
  modelOutput: GeminiModelOutput,
  evidenceRecords: EvidenceRecord[],
  includeCounterfactuals: boolean,
): CounterfactualScenario[] {
  if (!includeCounterfactuals) {
    return [];
  }

  const results: CounterfactualScenario[] = modelOutput.counterfactualChecks.map(
    sanitizeCounterfactual,
  );
  const existingTopics = new Set(
    results.map((item) => item.hypotheticalCondition.toLowerCase()),
  );

  const addIfMissing = (candidate: Omit<CounterfactualScenario, "scenarioId" | "isHypothetical">) => {
    const key = candidate.hypotheticalCondition.toLowerCase();
    if (existingTopics.has(key)) return;
    if (results.length >= 6) return;
    existingTopics.add(key);
    results.push({
      ...candidate,
      scenarioId: `CF-${String(results.length + 1).padStart(2, "0")}`,
      isHypothetical: true,
    });
  };

  if (modelOutput.incidentCategory === "urban_flood") {
    addIfMissing({
      originalAssumption: "Standing or flowing floodwater is a physical depth hazard only.",
      hypotheticalCondition:
        "Hypothetical: Floodwater may conceal energized downed power lines or open storm drains.",
      potentialUrgencyChange: "Escalates immediately to CRITICAL life-safety hazard.",
      actionsAffected: modelOutput.immediateActions.slice(0, 2).map((a) => a.actionId),
      requiredClarification:
        "Confirm whether power lines or electrical panels are submerged before anyone enters water.",
      saferFallback:
        "Do not wade into floodwater; move vertically to a higher floor and contact 112 rescue.",
    });
  }

  if (modelOutput.incidentCategory === "medical_emergency") {
    addIfMissing({
      originalAssumption: "Provided medical history accurately belongs to the symptomatic patient and is current.",
      hypotheticalCondition:
        "Hypothetical: Attached medical document could belong to a different individual or omit recent prescriptions/allergies.",
      potentialUrgencyChange: "Requires verification before responders rely on history for treatment.",
      actionsAffected: modelOutput.immediateActions.slice(0, 2).map((a) => a.actionId),
      requiredClarification:
        "Verify patient identity, date of document, and current medications directly with patient or family.",
      saferFallback:
        "Hand over unverified history clearly labeled as unconfirmed and escalate immediately to emergency medical services.",
    });
  }

  if (modelOutput.incidentCategory === "road_accident") {
    addIfMissing({
      originalAssumption: "Scene perimeter is stable and vehicles pose no secondary hazard.",
      hypotheticalCondition:
        "Hypothetical: Fuel leakage, battery fire, or oncoming high-speed traffic may endanger bystanders.",
      potentialUrgencyChange: "Increases scene risk from HIGH to CRITICAL.",
      actionsAffected: modelOutput.immediateActions.slice(0, 2).map((a) => a.actionId),
      requiredClarification:
        "Check from a safe distance for smoke, fuel odor, or blind-curve traffic.",
      saferFallback:
        "Keep bystanders clear of traffic lanes, do not move injured occupants unless fire is imminent, and call 112.",
    });
  }

  const hasStaleOrContradicted =
    evidenceRecords.some((ev) => ev.validationStatus === "stale") ||
    modelOutput.contradictions.length > 0;

  if (hasStaleOrContradicted) {
    addIfMissing({
      originalAssumption: "Reported route or infrastructure status reflects current ground conditions.",
      hypotheticalCondition:
        "Hypothetical: An apparently open road, bridge, or clinic may be closed, damaged, or unsafe due to stale/conflicting reports.",
      potentialUrgencyChange: "Requires route hold or escalation if evacuation is delayed.",
      actionsAffected: modelOutput.immediateActions.slice(0, 2).map((a) => a.actionId),
      requiredClarification:
        "Confirm live status with official traffic/disaster authorities before committing an evacuation route.",
      saferFallback:
        "Shelter in a structurally safe location or choose a verified alternate route instead of crossing contested infrastructure.",
    });
  }

  return results;
}
