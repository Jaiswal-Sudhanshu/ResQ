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
      className="space-y-5 rounded-lg border border-[#2a3952] bg-[#121a28] p-5"
    >
      <div className="border-b border-[#2a3952] pb-4">
        <h2 id="action-center-heading" className="text-lg font-bold text-white">
          {copy.actionCenterHeading}
        </h2>
        <p className="text-xs text-[#bcc8dc]">
          Inspect supporting evidence and preconditions before authorizing any
          action.
        </p>
      </div>

      <div>
        <h3 className="text-sm font-bold text-white">
          Emergency Assistance Contacts
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {analysis.emergencyContacts.map((contact) => (
            <div
              key={contact.contactId}
              className="flex flex-col justify-between rounded-md border border-red-700/70 bg-red-950/30 p-3"
            >
              <div>
                <p className="text-sm font-bold text-white">
                  {contact.label} — {contact.number}
                </p>
                <p className="mt-1 text-xs text-red-100">{contact.whenToUse}</p>
              </div>
              <a
                href={contact.telUri}
                className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-red-700 px-4 py-2 text-sm font-bold text-white hover:bg-red-600"
              >
                <PhoneCall className="h-4 w-4" aria-hidden="true" />
                <span>Dial {contact.number}</span>
              </a>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold text-white">
          Immediate Safe Actions ({analysis.immediateActions.length})
        </h3>
        <ul className="mt-2 space-y-3">
          {analysis.immediateActions.map((action) => {
            const isDone = completedSet.has(action.actionId);
            return (
              <li
                key={action.actionId}
                className={`rounded-md border p-4 text-sm ${
                  isDone
                    ? "border-emerald-600/70 bg-emerald-950/25"
                    : "border-[#2a3952] bg-[#0b111b]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white">
                      [{action.actionId} · {action.priority}]{" "}
                      {action.description}
                    </p>
                    <p className="mt-1 text-xs text-[#bcc8dc]">
                      {action.rationale}
                    </p>
                    <p className="mt-1 text-xs text-blue-200">
                      Evidence:{" "}
                      {action.supportingEvidenceIds.join(", ") || "None"} ·
                      Authorization: {action.authorizationRequirement}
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
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3.5 py-2 text-xs font-bold ${
                      isDone
                        ? "border border-emerald-500 bg-emerald-900/50 text-emerald-100"
                        : "bg-blue-600 text-white hover:bg-blue-500"
                    }`}
                  >
                    {isDone ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Authorized / Completed</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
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
        <div className="rounded-md border border-red-600/60 bg-red-950/25 p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-red-200">
            <Ban className="h-4 w-4" aria-hidden="true" />
            <span>Actions to Avoid ({analysis.actionsToAvoid.length})</span>
          </h3>
          <ul className="mt-2 space-y-2 text-xs text-red-100">
            {analysis.actionsToAvoid.map((avoid) => (
              <li key={avoid.actionId}>
                <strong>[{avoid.actionId}]</strong> {avoid.description} —{" "}
                {avoid.rationale}
              </li>
            ))}
          </ul>
        </div>
      )}

      {analysis.followUpActions.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-white">
            Follow-Up &amp; Verification Actions (
            {analysis.followUpActions.length})
          </h3>
          <ul className="mt-2 space-y-2 text-xs">
            {analysis.followUpActions.map((action) => {
              const isDone = completedSet.has(action.actionId);
              return (
                <li
                  key={action.actionId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2a3952] bg-[#0b111b] p-3"
                >
                  <div>
                    <p className="font-semibold text-white">
                      [{action.actionId}] {action.description}
                    </p>
                    <p className="text-[#bcc8dc]">{action.rationale}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isDone}
                    onClick={() => onAuthorizeAction(action.actionId)}
                    className="min-h-11 rounded-md border border-[#2a3952] bg-[#182336] px-3 py-1.5 font-semibold text-white hover:bg-[#22314a] disabled:opacity-60"
                  >
                    {isDone ? "Completed" : "Mark Complete"}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="rounded-md border border-[#2a3952] bg-[#0b111b] p-4">
        <h3 className="text-sm font-bold text-white">
          Responder Handoff Briefing &amp; Export
        </h3>
        <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap rounded border border-[#2a3952] bg-[#121a28] p-3 font-mono text-xs text-[#f3f6fc]">
          {textReport}
        </pre>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyBriefing}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#2a3952] bg-[#182336] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#22314a]"
          >
            <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
            <span>Copy Responder Briefing</span>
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
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#2a3952] bg-[#182336] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#22314a]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download TXT Report</span>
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
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#2a3952] bg-[#182336] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#22314a]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download JSON</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#2a3952] bg-[#182336] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#22314a]"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>

        {statusFeedback && (
          <p role="status" className="mt-2 text-xs text-emerald-300">
            {statusFeedback}
          </p>
        )}
      </div>

      <form
        onSubmit={handleReassessSubmit}
        className="rounded-md border border-[#2a3952] bg-[#0b111b] p-4"
      >
        <h3 className="text-sm font-bold text-white">{copy.reassessHeading}</h3>
        <label
          htmlFor="reassess-notes-input"
          className="mt-1 block text-xs text-[#bcc8dc]"
        >
          Add newly observed facts, clarifications, or resolved unknowns to
          re-run triage.
        </label>
        <textarea
          id="reassess-notes-input"
          rows={2}
          value={clarificationNotes}
          onChange={(e) => setClarificationNotes(e.target.value)}
          placeholder="Example: Power utility confirmed transformer shut off; neighbour reached 2nd floor safely."
          className="mt-2 w-full rounded-md border border-[#2a3952] bg-[#121a28] p-2.5 text-xs text-white placeholder-[#7f8ea8]"
        />
        <button
          type="submit"
          disabled={isReassessing}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>
            {isReassessing ? "Reassessing..." : "Reassess Incident"}
          </span>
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
