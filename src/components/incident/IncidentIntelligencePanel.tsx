"use client";

import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  ClaimStatus,
  IncidentAnalysis,
  UrgencyLevel,
} from "@/domain/incident";
import type { UiCopy } from "@/lib/i18n";

interface IncidentIntelligencePanelProps {
  copy: UiCopy;
  analysis: IncidentAnalysis;
}

function getUrgencyBadge(urgency: UrgencyLevel) {
  switch (urgency) {
    case "CRITICAL":
      return {
        label: "CRITICAL URGENCY",
        classes: "border-red-500 bg-red-950/80 text-red-100",
        Icon: AlertOctagon,
      };
    case "HIGH":
      return {
        label: "HIGH URGENCY",
        classes: "border-red-400/70 bg-red-950/50 text-red-100",
        Icon: ShieldAlert,
      };
    case "MODERATE":
      return {
        label: "MODERATE URGENCY",
        classes: "border-amber-400 bg-amber-950/60 text-amber-100",
        Icon: AlertTriangle,
      };
    case "LOW":
      return {
        label: "LOW URGENCY",
        classes: "border-emerald-500 bg-emerald-950/60 text-emerald-100",
        Icon: CheckCircle2,
      };
    case "INDETERMINATE":
      return {
        label: "INDETERMINATE — VERIFY",
        classes: "border-amber-400 bg-amber-950/70 text-amber-100",
        Icon: HelpCircle,
      };
  }
}

function getClaimBadgeStyle(status: ClaimStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "directly_observed":
      return {
        label: "Directly Observed",
        classes: "border-emerald-500/70 bg-emerald-950/50 text-emerald-200",
      };
    case "externally_supported":
      return {
        label: "Externally Supported",
        classes: "border-emerald-500/70 bg-emerald-950/50 text-emerald-200",
      };
    case "user_reported":
      return {
        label: "User Reported",
        classes: "border-blue-400/60 bg-blue-950/50 text-blue-200",
      };
    case "ai_inferred":
      return {
        label: "AI Inferred (Unverified)",
        classes: "border-amber-400/70 bg-amber-950/50 text-amber-200",
      };
    case "contradicted":
      return {
        label: "Contradicted",
        classes: "border-red-500 bg-red-950/60 text-red-200",
      };
    case "unknown":
      return {
        label: "Unknown",
        classes: "border-slate-400/60 bg-slate-900 text-slate-200",
      };
  }
}

export function IncidentIntelligencePanel({
  copy,
  analysis,
}: IncidentIntelligencePanelProps) {
  const urgencyBadge = getUrgencyBadge(analysis.urgency);
  const UrgencyIcon = urgencyBadge.Icon;

  return (
    <section
      aria-labelledby="intelligence-heading"
      className="space-y-5 rounded-lg border border-[#2a3952] bg-[#121a28] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a3952] pb-4">
        <div>
          <h2 id="intelligence-heading" className="text-lg font-bold text-white">
            {copy.intelligenceHeading}
          </h2>
          <p className="text-xs text-[#bcc8dc]">
            Incident ID: {analysis.incidentId} · Category:{" "}
            {analysis.incidentCategory.replaceAll("_", " ")} · Processed in{" "}
            {analysis.metadata.latencyMs}ms ({analysis.metadata.model})
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-bold tracking-wide ${urgencyBadge.classes}`}
        >
          <UrgencyIcon className="h-4 w-4" aria-hidden="true" />
          <span>{urgencyBadge.label}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-md border border-[#2a3952] bg-[#0b111b] p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#bcc8dc]">
            Extracted Human Intent
          </h3>
          <p className="mt-1 text-sm font-medium text-white">
            {analysis.extractedHumanIntent}
          </p>
          <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-[#bcc8dc]">
            Situation Summary
          </h3>
          <p className="mt-1 text-sm text-[#f3f6fc]">
            {analysis.situationSummary}
          </p>
          <p className="mt-2 text-xs text-amber-200">
            Urgency rationale: {analysis.urgencyRationale}
          </p>
        </div>

        <div className="rounded-md border border-[#2a3952] bg-[#0b111b] p-4 text-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#bcc8dc]">
            Scene &amp; Verification Overview
          </h3>
          <dl className="mt-2 space-y-2 text-xs">
            <div>
              <dt className="font-semibold text-[#bcc8dc]">Location</dt>
              <dd className="text-white">{analysis.location}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#bcc8dc]">Affected People</dt>
              <dd className="text-white">{analysis.affectedPeople}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#bcc8dc]">
                Deterministic Verification Engine
              </dt>
              <dd className="mt-0.5 flex items-center gap-1.5">
                {analysis.verification.passed ? (
                  <ShieldCheck
                    className="h-4 w-4 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="h-4 w-4 text-amber-400"
                    aria-hidden="true"
                  />
                )}
                <span className="text-white">
                  {analysis.verification.passed
                    ? "All evidence references & safety rules passed"
                    : `${analysis.verification.issues.length} verification flag(s) raised`}
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {analysis.verification.issues.length > 0 && (
        <div
          role="region"
          aria-label="Verification warnings"
          className="rounded-md border border-amber-500/60 bg-amber-950/30 p-4"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-200">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>
              Verification Flags ({analysis.verification.issues.length})
            </span>
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-amber-100">
            {analysis.verification.issues.map((issue, idx) => (
              <li key={`${issue.code}-${issue.targetId}-${idx}`}>
                [{issue.code}] {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-md border border-[#2a3952] bg-[#0b111b] p-4">
          <h3 className="text-sm font-bold text-white">Observed Hazards</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#f3f6fc]">
            {analysis.observedHazards.length > 0 ? (
              analysis.observedHazards.map((h) => <li key={h}>{h}</li>)
            ) : (
              <li className="text-[#bcc8dc]">
                None directly observed in visual/audio evidence.
              </li>
            )}
          </ul>
          <h3 className="mt-4 text-sm font-bold text-white">Reported Hazards</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#f3f6fc]">
            {analysis.reportedHazards.length > 0 ? (
              analysis.reportedHazards.map((h) => <li key={h}>{h}</li>)
            ) : (
              <li className="text-[#bcc8dc]">None reported.</li>
            )}
          </ul>
        </div>

        <div className="rounded-md border border-[#2a3952] bg-[#0b111b] p-4">
          <h3 className="text-sm font-bold text-amber-200">
            Unknown Information (Do Not Assume)
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-100">
            {analysis.unknownInformation.length > 0 ? (
              analysis.unknownInformation.map((u) => <li key={u}>{u}</li>)
            ) : (
              <li>No critical unknowns flagged.</li>
            )}
          </ul>
        </div>
      </div>

      {analysis.contradictions.length > 0 && (
        <div className="rounded-md border border-red-500/70 bg-red-950/30 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-red-200">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            <span>
              Detected Contradictions ({analysis.contradictions.length})
            </span>
          </h3>
          <ul className="mt-2 space-y-3 text-xs">
            {analysis.contradictions.map((c) => (
              <li
                key={c.contradictionId}
                className="rounded border border-red-800/70 bg-[#0b111b] p-3"
              >
                <p className="font-bold text-white">{c.topic}</p>
                <p className="mt-1 text-[#f3f6fc]">
                  Claim A ({c.evidenceIdA}): {c.claimA}
                </p>
                <p className="mt-1 text-[#f3f6fc]">
                  Claim B ({c.evidenceIdB}): {c.claimB}
                </p>
                <p className="mt-1 text-red-200">
                  Safety impact: {c.safetyImpact}
                </p>
                <p className="mt-1 text-amber-200">
                  Resolution step: {c.resolutionStep}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold text-white">
          Evidence-Linked Claims ({analysis.claims.length})
        </h3>
        <ul className="mt-2 space-y-2">
          {analysis.claims.map((claim) => {
            const badge = getClaimBadgeStyle(claim.status);
            return (
              <li
                key={claim.claimId}
                className="rounded-md border border-[#2a3952] bg-[#0b111b] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {claim.claimId}: {claim.statement}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 font-semibold ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-1 text-[#bcc8dc]">
                  Evidence IDs:{" "}
                  {claim.evidenceIds.length > 0
                    ? claim.evidenceIds.join(", ")
                    : "None"}{" "}
                  {claim.notes ? `· ${claim.notes}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 className="text-sm font-bold text-white">
          Normalized Evidence Ledger ({analysis.evidenceRecords.length})
        </h3>
        <div className="mt-2 overflow-x-auto rounded-md border border-[#2a3952]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#0b111b] text-[#bcc8dc]">
              <tr>
                <th className="p-2.5">ID</th>
                <th className="p-2.5">Type</th>
                <th className="p-2.5">Provenance</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Reference &amp; Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a3952]">
              {analysis.evidenceRecords.map((ev) => (
                <tr key={ev.evidenceId} className="bg-[#121a28]">
                  <td className="p-2.5 font-mono font-semibold text-white">
                    {ev.evidenceId}
                  </td>
                  <td className="p-2.5 text-[#f3f6fc]">
                    {ev.sourceType} ({ev.mimeType})
                  </td>
                  <td className="p-2.5 text-[#bcc8dc]">{ev.provenance}</td>
                  <td className="p-2.5 text-[#f3f6fc]">{ev.validationStatus}</td>
                  <td className="p-2.5 text-[#bcc8dc]">
                    <p className="text-[#f3f6fc]">{ev.contentReference}</p>
                    <p>Timestamp: {ev.timestamp ?? "Not provided"}</p>
                    {ev.warnings.length > 0 && (
                      <p className="text-amber-300">
                        Warning: {ev.warnings.join(" ")}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {analysis.counterfactualChecks.length > 0 && (
        <div className="rounded-md border border-amber-500/50 bg-[#0b111b] p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-200">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span>
              Counterfactual Safety Checks (Hypothetical Only — Not Verified
              Facts)
            </span>
          </h3>
          <ul className="mt-2 space-y-2 text-xs">
            {analysis.counterfactualChecks.map((cf) => (
              <li
                key={cf.scenarioId}
                className="rounded border border-[#2a3952] bg-[#121a28] p-3"
              >
                <p className="font-semibold text-amber-200">
                  [{cf.scenarioId} · HYPOTHETICAL] {cf.hypotheticalCondition}
                </p>
                <p className="mt-1 text-[#bcc8dc]">
                  Assumption challenged: {cf.originalAssumption}
                </p>
                <p className="mt-1 text-[#f3f6fc]">
                  Potential impact: {cf.potentialUrgencyChange}
                </p>
                <p className="mt-1 text-[#f3f6fc]">
                  Clarify: {cf.requiredClarification}
                </p>
                <p className="mt-1 text-emerald-200">
                  Safer fallback: {cf.saferFallback}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2 text-xs text-[#bcc8dc]">
        <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{analysis.responderBriefing.prototypeDisclaimer}</span>
      </div>
    </section>
  );
}
