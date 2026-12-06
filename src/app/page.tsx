"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/accessibility/AppHeader";
import { EmergencyBanner } from "@/components/accessibility/EmergencyBanner";
import { SkipLink } from "@/components/accessibility/SkipLink";
import { EvidenceIntakePanel } from "@/components/evidence/EvidenceIntakePanel";
import type { IncidentAnalysis } from "@/domain/incident";
import { getUiCopy, type UiLanguage } from "@/lib/i18n";
import type { AnalyzeRequestInput } from "@/schemas/request.schema";

const IncidentIntelligencePanel = dynamic(
  () =>
    import("@/components/incident/IncidentIntelligencePanel").then(
      (mod) => mod.IncidentIntelligencePanel,
    ),
  {
    loading: () => (
      <div className="rounded-lg border border-[#22252e] bg-[#101216] p-4 text-xs text-[#a1a7b3]">
        Loading verified incident intelligence...
      </div>
    ),
  },
);

const ActionCenterPanel = dynamic(
  () =>
    import("@/components/actions/ActionCenterPanel").then(
      (mod) => mod.ActionCenterPanel,
    ),
  {
    loading: () => (
      <div className="rounded-lg border border-[#22252e] bg-[#101216] p-4 text-xs text-[#a1a7b3]">
        Loading action triage inspector...
      </div>
    ),
  },
);

export default function HomePage() {
  const [language, setLanguage] = useState<UiLanguage>("en");
  const [jurisdiction, setJurisdiction] = useState<"IN" | "US" | "GLOBAL">("IN");
  const [lastSubmittedPayload, setLastSubmittedPayload] =
    useState<AnalyzeRequestInput | null>(null);
  const [analysis, setAnalysis] = useState<IncidentAnalysis | null>(null);
  const [completedActionIds, setCompletedActionIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReassessing, setIsReassessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveStatusAnnouncement, setLiveStatusAnnouncement] = useState("");
  const [resetSignal, setResetSignal] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const copy = getUiCopy(language);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleCancel = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsSubmitting(false);
    setIsReassessing(false);
    setLiveStatusAnnouncement("Analysis request cancelled.");
  }, []);

  const handleResetAll = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsSubmitting(false);
    setIsReassessing(false);
    setAnalysis(null);
    setLastSubmittedPayload(null);
    setCompletedActionIds([]);
    setErrorMessage(null);
    setResetSignal((n) => n + 1);
    setLiveStatusAnnouncement("Incident workspace cleared.");
  }, []);

  const handleAnalyzeSubmit = useCallback(
    async (payload: AnalyzeRequestInput) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsSubmitting(true);
      setErrorMessage(null);
      setLiveStatusAnnouncement("Analyzing multimodal evidence...");

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        const data = (await res.json()) as
          | IncidentAnalysis
          | { error?: { message?: string } };

        if (!res.ok || "error" in data) {
          const msg =
            "error" in data && data.error?.message
              ? data.error.message
              : "Failed to analyze incident evidence.";
          setErrorMessage(msg);
          setLiveStatusAnnouncement(`Analysis error: ${msg}`);
          return;
        }

        const analysisData = data as IncidentAnalysis;
        setLastSubmittedPayload(payload);
        setAnalysis(analysisData);
        setCompletedActionIds([]);
        setLiveStatusAnnouncement(
          `Analysis complete. Urgency classified as ${analysisData.urgency}. ${analysisData.immediateActions.length} immediate actions generated.`,
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const msg =
          "Network error reaching RESQ analysis server. Call emergency services directly if urgent.";
        setErrorMessage(msg);
        setLiveStatusAnnouncement(msg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [],
  );

  const handleReassess = useCallback(
    async (clarificationNotes: string) => {
      if (!analysis || !lastSubmittedPayload) return;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsReassessing(true);
      setErrorMessage(null);
      setLiveStatusAnnouncement("Reassessing incident with updated context...");

      try {
        const res = await fetch("/api/reassess", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...lastSubmittedPayload,
            jurisdiction,
            language,
            previousIncidentId: analysis.incidentId,
            previousSummary: analysis.situationSummary,
            completedActionIds,
            clarificationNotes,
          }),
          signal: controller.signal,
        });

        const data = (await res.json()) as
          | IncidentAnalysis
          | { error?: { message?: string } };

        if (!res.ok || "error" in data) {
          const msg =
            "error" in data && data.error?.message
              ? data.error.message
              : "Failed to reassess incident.";
          setErrorMessage(msg);
          setLiveStatusAnnouncement(`Reassessment error: ${msg}`);
          return;
        }

        const analysisData = data as IncidentAnalysis;
        setAnalysis(analysisData);
        setLiveStatusAnnouncement(
          `Reassessment complete. Updated urgency: ${analysisData.urgency}.`,
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setErrorMessage("Network error during incident reassessment.");
      } finally {
        setIsReassessing(false);
      }
    },
    [analysis, completedActionIds, jurisdiction, language, lastSubmittedPayload],
  );

  const handleAuthorizeAction = useCallback((actionId: string) => {
    setCompletedActionIds((prev) =>
      prev.includes(actionId) ? prev : [...prev, actionId],
    );
    setLiveStatusAnnouncement(`Action ${actionId} authorized.`);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#08090a]">
      <SkipLink label={copy.skipToMain} />
      <AppHeader
        copy={copy}
        activeRoute="workspace"
        activeIncidentId={analysis?.incidentId ?? null}
      />
      <EmergencyBanner copy={copy} jurisdiction={jurisdiction} />

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveStatusAnnouncement}
      </div>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1400px] flex-1 space-y-5 px-4 py-5 sm:px-6"
      >
        <EvidenceIntakePanel
          key={resetSignal}
          copy={copy}
          language={language}
          jurisdiction={jurisdiction}
          onJurisdictionChange={setJurisdiction}
          onLanguageChange={setLanguage}
          isSubmitting={isSubmitting}
          validationError={errorMessage}
          onSubmit={handleAnalyzeSubmit}
          onCancel={handleCancel}
          onResetAll={handleResetAll}
        />

        {analysis && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <IncidentIntelligencePanel copy={copy} analysis={analysis} />
            </div>
            <div className="xl:col-span-5">
              <ActionCenterPanel
                copy={copy}
                analysis={analysis}
                completedActionIds={completedActionIds}
                onAuthorizeAction={handleAuthorizeAction}
                isReassessing={isReassessing}
                onReassess={handleReassess}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-[#22252e] bg-[#0c0d10] px-4 py-3 text-center text-[11px] text-[#a1a7b3]">
        {copy.prototypeNotice}
      </footer>
    </div>
  );
}
