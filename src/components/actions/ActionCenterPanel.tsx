"use client";

import { useState, type FormEvent } from "react";
import {
  Ban,
  CheckCircle2,
  ClipboardCopy,
  Download,
  PhoneCall,
  RefreshCw,
  Share2,
  ShieldCheck,
} from "lucide-react";
import type { IncidentAction } from "@/domain/action";
import type { IncidentAnalysis } from "@/domain/incident";
import { formatClientResponderReport } from "@/lib/client-media";
import type { UiCopy } from "@/lib/i18n";
import { AuthorizationDialog } from "@/components/accessibility/AuthorizationDialog";

interface ActionCenterPanelProps {
  copy: UiCopy;
  analysis: IncidentAnalysis;
  completedActionIds: string[];
  onAuthorizeAction: (actionId: string) => void;
  isReassessing: boolean;
  onReassess: (clarificationNotes: string) => void;
}

export function ActionCenterPanel({
  copy,
  analysis,
  completedActionIds,
  onAuthorizeAction,
  isReassessing,
  onReassess,
}: ActionCenterPanelProps) {
  const [pendingAuthAction, setPendingAuthAction] =
    useState<IncidentAction | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [clarificationNotes, setClarificationNotes] = useState("");

  const completedSet = new Set(completedActionIds);
  const textReport = formatClientResponderReport(analysis);

  const handleCopyBriefing = async () => {
    try {
      await navigator.clipboard.writeText(textReport);
      setStatusFeedback("Responder briefing copied to clipboard.");
    } catch {
      setStatusFeedback("Clipboard unavailable. Use Download Report instead.");
    }
  };

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusFeedback(`Downloaded ${filename}.`);
  };

  const handleNativeShare = async () => {
    if (typeof navigator === "undefined" || !navigator.share) {
      setStatusFeedback("Native browser sharing is not supported here.");
      return;
    }
    try {
      await navigator.share({
        title: `RESQ Briefing ${analysis.incidentId}`,
        text: textReport,
      });
      setStatusFeedback("Responder briefing shared.");
    } catch {
      setStatusFeedback("Share cancelled.");
    }
  };

  const handleReassessSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isReassessing) return;
    onReassess(clarificationNotes);
    setClarificationNotes("");
  };

  return (
    <section
      aria-labelledby="action-center-heading"
      className="divide-y divide-[#22252e] rounded-lg border border-[#22252e] bg-[#101216]"
    >
      <div className="px-4 py-3.5">
        <h2 id="action-center-heading" className="text-sm font-semibold text-[#f4f5f7]">
          {copy.actionCenterHeading}
        </h2>
        <p className="mt-0.5 text-xs text-[#a1a7b3]">
          Verify evidence and preconditions before authorizing any action.
        </p>
      </div>

      <div className="p-4">
        <h3 className="text-xs font-semibold text-[#f4f5f7]">
          Emergency Assistance Contacts
        </h3>
        <ul className="mt-2 divide-y divide-[#4c1d24] rounded-md border border-[#4c1d24] bg-[#170c0f]">
          {analysis.emergencyContacts.map((contact) => (
            <li
              key={contact.contactId}
              className="flex items-center justify-between gap-3 px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#fce8ea]">
                  {contact.label} ·{" "}
                  <span className="font-mono tabular-nums">{contact.number}</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#f5c2c7]">
                  {contact.whenToUse}
                </p>
              </div>
              <a
                href={contact.telUri}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-[#8c2d38] bg-[#b91c1c] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#dc2626]"
              >
                <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dial {contact.number}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="p-4">
        <h3 className="text-xs font-semibold text-[#f4f5f7]">
          Immediate Safe Actions ({analysis.immediateActions.length})
        </h3>
        <ul className="mt-2 divide-y divide-[#22252e] rounded-md border border-[#22252e] bg-[#0c0d10]">
          {analysis.immediateActions.map((action) => {
            const isDone = completedSet.has(action.actionId);
            return (
              <li
                key={action.actionId}
                className={`p-3 text-xs ${isDone ? "bg-[#0d1c15]" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#f4f5f7]">
                      <span className="font-mono text-[#a1a7b3]">
                        [{action.actionId} · {action.priority}]
                      </span>{" "}
                      {action.description}
                    </p>
                    <p className="mt-1 text-[#a1a7b3]">{action.rationale}</p>
                    <p className="mt-1 font-mono text-[11px] text-[#b4bdf5]">
                      Evidence:{" "}
                      {action.supportingEvidenceIds.join(", ") || "None"} ·{" "}
                      {action.authorizationRequirement}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (isDone) return;
                      if (action.requiresHumanAuthorization) {
                        setPendingAuthAction(action);
                      } else {
                        onAuthorizeAction(action.actionId);
                      }
                    }}
                    disabled={isDone}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isDone
                        ? "border border-[#204a36] bg-[#10241b] text-[#7ad9a9]"
                        : "bg-[#5e6ad2] text-white hover:bg-[#6c78e0]"
                    }`}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Authorized</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Inspect &amp; Authorize</span>
                      </>
                    )}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {analysis.actionsToAvoid.length > 0 && (
        <div className="bg-[#1b0f12] p-4">
          <h3 className="flex items-center gap-2 text-xs font-semibold text-[#f59ba3]">
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Actions to Avoid ({analysis.actionsToAvoid.length})</span>
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs text-[#f5c2c7]">
            {analysis.actionsToAvoid.map((avoid) => (
              <li key={avoid.actionId}>
                <strong className="font-mono text-[#fce8ea]">
                  [{avoid.actionId}]
                </strong>{" "}
                {avoid.description} — {avoid.rationale}
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysis.followUpActions.length > 0 && (
        <div className="p-4">
          <h3 className="text-xs font-semibold text-[#f4f5f7]">
            Follow-Up Actions ({analysis.followUpActions.length})
          </h3>
          <ul className="mt-2 divide-y divide-[#22252e] rounded-md border border-[#22252e] bg-[#0c0d10] text-xs">
            {analysis.followUpActions.map((action) => {
              const isDone = completedSet.has(action.actionId);
              return (
                <li
                  key={action.actionId}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[#f4f5f7]">
                      <span className="font-mono text-[#a1a7b3]">
                        [{action.actionId}]
                      </span>{" "}
                      {action.description}
                    </p>
                    <p className="text-[#a1a7b3]">{action.rationale}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isDone}
                    onClick={() => onAuthorizeAction(action.actionId)}
                    className="min-h-11 shrink-0 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-1.5 font-medium text-[#f4f5f7] hover:bg-[#1c1f26] disabled:opacity-60"
                  >
                    {isDone ? "Completed" : "Mark Complete"}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="p-4">
        <h3 className="text-xs font-semibold text-[#f4f5f7]">
          Responder Handoff Briefing &amp; Export
        </h3>
        <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap rounded-md border border-[#22252e] bg-[#0c0d10] p-3 font-mono text-[11px] leading-relaxed text-[#f4f5f7]">
          {textReport}
        </pre>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyBriefing}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-[#1c1f26]"
          >
            <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy Briefing</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleDownload(
                `${analysis.incidentId}-report.txt`,
                textReport,
                "text/plain",
              )
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-[#1c1f26]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>TXT</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleDownload(
                `${analysis.incidentId}.json`,
                JSON.stringify(analysis, null, 2),
                "application/json",
              )
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-[#1c1f26]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>JSON</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-[#1c1f26]"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>

        {statusFeedback && (
          <p role="status" className="mt-2 text-xs text-[#7ad9a9]">
            {statusFeedback}
          </p>
        )}
      </div>

      <form onSubmit={handleReassessSubmit} className="p-4">
        <h3 className="text-xs font-semibold text-[#f4f5f7]">
          {copy.reassessHeading}
        </h3>
        <label
          htmlFor="reassess-notes-input"
          className="mt-1 block text-[11px] text-[#a1a7b3]"
        >
          Add newly observed facts or resolved unknowns to re-run triage.
        </label>
        <textarea
          id="reassess-notes-input"
          rows={2}
          value={clarificationNotes}
          onChange={(e) => setClarificationNotes(e.target.value)}
          placeholder="Example: Power utility confirmed transformer shut off; neighbour reached 2nd floor safely."
          className="mt-2 w-full rounded-md border border-[#22252e] bg-[#0c0d10] p-2.5 text-xs text-[#f4f5f7] placeholder-[#6e7482]"
        />
        <button
          type="submit"
          disabled={isReassessing}
          className="mt-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[#5e6ad2] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6c78e0] disabled:opacity-60"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isReassessing ? "Reassessing..." : "Reassess Incident"}</span>
        </button>
      </form>

      <AuthorizationDialog
        action={pendingAuthAction}
        onClose={() => setPendingAuthAction(null)}
        onConfirm={(actionId) => {
          onAuthorizeAction(actionId);
          setPendingAuthAction(null);
          setStatusFeedback(
            `Action ${actionId} authorized by human operator.`,
          );
        }}
      />
    </section>
  );
}
