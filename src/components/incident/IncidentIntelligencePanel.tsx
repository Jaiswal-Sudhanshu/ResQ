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
        classes: "border-[#5c2026] bg-[#2c1417] text-[#fce8ea]",
        Icon: AlertOctagon,
      };
    case "HIGH":
      return {
        label: "HIGH URGENCY",
        classes: "border-[#5c2026] bg-[#241215] text-[#f5c2c7]",
        Icon: ShieldAlert,
      };
    case "MODERATE":
      return {
        label: "MODERATE URGENCY",
        classes: "border-[#573d14] bg-[#261d0f] text-[#fde6ba]",
        Icon: AlertTriangle,
      };
    case "LOW":
      return {
        label: "LOW URGENCY",
        classes: "border-[#204a36] bg-[#10241b] text-[#c3ebd7]",
        Icon: CheckCircle2,
      };
    case "INDETERMINATE":
      return {
        label: "INDETERMINATE — VERIFY",
        classes: "border-[#573d14] bg-[#261d0f] text-[#fde6ba]",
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
        classes: "border-[#204a36] bg-[#10241b] text-[#7ad9a9]",
      };
    case "externally_supported":
      return {
        label: "Externally Supported",
        classes: "border-[#204a36] bg-[#10241b] text-[#7ad9a9]",
      };
    case "user_reported":
      return {
        label: "User Reported",
        classes: "border-[#2d3663] bg-[#15192b] text-[#b4bdf5]",
      };
    case "ai_inferred":
      return {
        label: "AI Inferred",
        classes: "border-[#573d14] bg-[#261d0f] text-[#f4be64]",
      };
    case "contradicted":
      return {
        label: "Contradicted",
        classes: "border-[#5c2026] bg-[#2c1417] text-[#f59ba3]",
      };
    case "unknown":
      return {
        label: "Unknown",
        classes: "border-[#313643] bg-[#16181e] text-[#a1a7b3]",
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
      className="divide-y divide-[#22252e] rounded-lg border border-[#22252e] bg-[#101216]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div>
          <h2 id="intelligence-heading" className="text-sm font-semibold text-[#f4f5f7]">
            {copy.intelligenceHeading}
          </h2>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#a1a7b3]">
            {analysis.incidentId} · {analysis.incidentCategory.replaceAll("_", " ")} ·{" "}
            {analysis.metadata.latencyMs}ms · {analysis.metadata.model}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${urgencyBadge.classes}`}
        >
          <UrgencyIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{urgencyBadge.label}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#22252e] md:grid-cols-12 md:divide-x md:divide-y-0">
        <div className="space-y-3 p-4 md:col-span-7">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#a1a7b3]">
              Extracted Intent
            </h3>
            <p className="mt-1 text-sm font-medium text-[#f4f5f7]">
              {analysis.extractedHumanIntent}
            </p>
          </div>
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#a1a7b3]">
              Situation Summary
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#f4f5f7]">
              {analysis.situationSummary}
            </p>
            <p className="mt-1.5 text-xs text-[#f4be64]">
              Rationale: {analysis.urgencyRationale}
            </p>
          </div>
        </div>

        <dl className="space-y-3 bg-[#0c0d10] p-4 text-xs md:col-span-5">
          <div>
            <dt className="text-[11px] font-medium text-[#a1a7b3]">Location</dt>
            <dd className="mt-0.5 font-medium text-[#f4f5f7]">
              {analysis.location}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#a1a7b3]">
              Affected People
            </dt>
            <dd className="mt-0.5 text-[#f4f5f7]">{analysis.affectedPeople}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#a1a7b3]">
              Verification Engine
            </dt>
            <dd className="mt-1 flex items-center gap-1.5">
              {analysis.verification.passed ? (
                <ShieldCheck
                  className="h-3.5 w-3.5 text-[#30a46c]"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="h-3.5 w-3.5 text-[#f0a020]"
                  aria-hidden="true"
                />
              )}
              <span className="text-[#f4f5f7]">
                {analysis.verification.passed
                  ? "All evidence references & safety rules passed"
                  : `${analysis.verification.issues.length} verification flag(s) raised`}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      {analysis.verification.issues.length > 0 && (
        <div
          role="region"
          aria-label="Verification warnings"
          className="bg-[#1b150b] px-4 py-3"
        >
          <h3 className="flex items-center gap-2 text-xs font-semibold text-[#f4be64]">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Verification Flags ({analysis.verification.issues.length})
            </span>
          </h3>
          <ul className="mt-1.5 space-y-1 text-xs text-[#fde6ba]">
            {analysis.verification.issues.map((issue, idx) => (
              <li key={`${issue.code}-${issue.targetId}-${idx}`}>
                <span className="font-mono text-[11px] text-[#f0a020]">
                  [{issue.code}]
                </span>{" "}
                {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 divide-y divide-[#22252e] md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="space-y-3 p-4">
          <div>
            <h3 className="text-xs font-semibold text-[#f4f5f7]">
              Observed Hazards
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#f4f5f7]">
              {analysis.observedHazards.length > 0 ? (
                analysis.observedHazards.map((h) => <li key={h}>{h}</li>)
              ) : (
                <li className="text-[#a1a7b3]">
                  None directly observed in visual/audio evidence.
                </li>
              )}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#f4f5f7]">
              Reported Hazards
            </h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#f4f5f7]">
              {analysis.reportedHazards.length > 0 ? (
                analysis.reportedHazards.map((h) => <li key={h}>{h}</li>)
              ) : (
                <li className="text-[#a1a7b3]">None reported.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="p-4">
          <h3 className="text-xs font-semibold text-[#f4be64]">
            Unknown Information (Do Not Assume)
          </h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#fde6ba]">
            {analysis.unknownInformation.length > 0 ? (
              analysis.unknownInformation.map((u) => <li key={u}>{u}</li>)
            ) : (
              <li className="text-[#a1a7b3]">No critical unknowns flagged.</li>
            )}
          </ul>
        </div>
      </div>

      {analysis.contradictions.length > 0 && (
        <div className="bg-[#1b0f12] p-4">
          <h3 className="flex items-center gap-2 text-xs font-semibold text-[#f59ba3]">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Detected Contradictions ({analysis.contradictions.length})
            </span>
          </h3>
          <ul className="mt-2 divide-y divide-[#4c1d24] rounded-md border border-[#4c1d24] bg-[#101216] text-xs">
            {analysis.contradictions.map((c) => (
              <li key={c.contradictionId} className="space-y-1 p-3">
                <p className="font-semibold text-[#f4f5f7]">{c.topic}</p>
                <p className="text-[#f4f5f7]">
                  <span className="font-mono text-[#a1a7b3]">{c.evidenceIdA}:</span>{" "}
                  {c.claimA}
                </p>
                <p className="text-[#f4f5f7]">
                  <span className="font-mono text-[#a1a7b3]">{c.evidenceIdB}:</span>{" "}
                  {c.claimB}
                </p>
                <p className="text-[#f59ba3]">Impact: {c.safetyImpact}</p>
                <p className="text-[#f4be64]">Resolution: {c.resolutionStep}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="p-4">
        <h3 className="text-xs font-semibold text-[#f4f5f7]">
          Evidence-Linked Claims ({analysis.claims.length})
        </h3>
        <ul className="mt-2 divide-y divide-[#22252e] rounded-md border border-[#22252e] bg-[#0c0d10]">
          {analysis.claims.map((claim) => {
            const badge = getClaimBadgeStyle(claim.status);
            return (
              <li key={claim.claimId} className="px-3 py-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#f4f5f7]">
                    <span className="font-mono text-[#a1a7b3]">
                      {claim.claimId}
                    </span>{" "}
                    {claim.statement}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-medium ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#a1a7b3]">
                  Evidence:{" "}
                  <span className="font-mono">
                    {claim.evidenceIds.length > 0
                      ? claim.evidenceIds.join(", ")
                      : "None"}
                  </span>
                  {claim.notes ? ` · ${claim.notes}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="p-4">
        <h3 className="text-xs font-semibold text-[#f4f5f7]">
          Normalized Evidence Ledger ({analysis.evidenceRecords.length})
        </h3>
        <div className="mt-2 overflow-x-auto rounded-md border border-[#22252e]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[#0c0d10] text-[11px] text-[#a1a7b3]">
              <tr className="border-b border-[#22252e]">
                <th className="px-3 py-2 font-medium">ID</th>
                <th className="px-3 py-2 font-medium">Source</th>
                <th className="px-3 py-2 font-medium">Provenance</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Reference &amp; Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22252e] bg-[#101216]">
              {analysis.evidenceRecords.map((ev) => (
                <tr key={ev.evidenceId} className="hover:bg-[#16181e]">
                  <td className="px-3 py-2 font-mono font-medium tabular-nums text-[#f4f5f7]">
                    {ev.evidenceId}
                  </td>
                  <td className="px-3 py-2 text-[#f4f5f7]">
                    {ev.sourceType}{" "}
                    <span className="text-[#a1a7b3]">({ev.mimeType})</span>
                  </td>
                  <td className="px-3 py-2 text-[#a1a7b3]">{ev.provenance}</td>
                  <td className="px-3 py-2 text-[#f4f5f7]">
                    {ev.validationStatus}
                  </td>
                  <td className="px-3 py-2 text-[#a1a7b3]">
                    <p className="text-[#f4f5f7]">{ev.contentReference}</p>
                    <p className="mt-0.5 tabular-nums">
                      Timestamp: {ev.timestamp ?? "Not provided"}
                    </p>
                    {ev.warnings.length > 0 && (
                      <p className="mt-0.5 text-[#f4be64]">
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
        <div className="p-4">
          <h3 className="flex items-center gap-2 text-xs font-semibold text-[#f4be64]">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Counterfactual Safety Checks (Hypothetical Only — Not Verified
              Facts)
            </span>
          </h3>
          <ul className="mt-2 divide-y divide-[#22252e] rounded-md border border-[#22252e] bg-[#0c0d10] text-xs">
            {analysis.counterfactualChecks.map((cf) => (
              <li key={cf.scenarioId} className="space-y-1 px-3 py-2.5">
                <p className="font-medium text-[#f4be64]">
                  <span className="font-mono">[{cf.scenarioId} · HYPOTHETICAL]</span>{" "}
                  {cf.hypotheticalCondition}
                </p>
                <p className="text-[#a1a7b3]">
                  Assumption: {cf.originalAssumption}
                </p>
                <p className="text-[#f4f5f7]">
                  Potential impact: {cf.potentialUrgencyChange}
                </p>
                <p className="text-[#f4f5f7]">
                  Clarify: {cf.requiredClarification}
                </p>
                <p className="text-[#7ad9a9]">
                  Safer fallback: {cf.saferFallback}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center gap-2 bg-[#0c0d10] px-4 py-2.5 text-[11px] text-[#a1a7b3]">
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{analysis.responderBriefing.prototypeDisclaimer}</span>
      </div>
    </section>
  );
}
