"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  FileText,
  Image as ImageIcon,
  Mic,
  Paperclip,
  RotateCcw,
  Send,
  Square,
  Trash2,
  XCircle,
} from "lucide-react";
import { DEMO_SCENARIOS, type DemoScenario } from "@/domain/scenarios";
import { arrayBufferToBase64, prepareFileForUpload } from "@/lib/client-media";
import type { UiCopy, UiLanguage } from "@/lib/i18n";
import { ALLOWED_MIME_TYPES, normalizeMimeType } from "@/lib/security";
import {
  MAX_ATTACHMENTS,
  MAX_FILE_SIZE_BYTES,
  type AnalyzeRequestInput,
} from "@/schemas/request.schema";

export interface DraftAttachment {
  localId: string;
  sourceType: AnalyzeRequestInput["attachments"][number]["sourceType"];
  mimeType: string;
  sourceDescription: string;
  timestamp: string | null;
  provenance: AnalyzeRequestInput["attachments"][number]["provenance"];
  textContent?: string;
  base64Data?: string;
  byteSize: number;
  previewUrl?: string;
}

interface EvidenceIntakePanelProps {
  copy: UiCopy;
  language: UiLanguage;
  jurisdiction: "IN" | "US" | "GLOBAL";
  onJurisdictionChange: (jur: "IN" | "US" | "GLOBAL") => void;
  onLanguageChange: (lang: UiLanguage) => void;
  isSubmitting: boolean;
  validationError: string | null;
  onSubmit: (payload: AnalyzeRequestInput) => void;
  onCancel: () => void;
  onResetAll: () => void;
}

export function EvidenceIntakePanel({
  copy,
  language,
  jurisdiction,
  onJurisdictionChange,
  onLanguageChange,
  isSubmitting,
  validationError,
  onSubmit,
  onCancel,
  onResetAll,
}: EvidenceIntakePanelProps) {
  const [primaryText, setPrimaryText] = useState("");
  const [locationHint, setLocationHint] = useState("");
  const [weatherContext, setWeatherContext] = useState("");
  const [trafficContext, setTrafficContext] = useState("");
  const [newsContext, setNewsContext] = useState("");
  const [medicalHistoryContext, setMedicalHistoryContext] = useState("");
  const [includeCounterfactuals, setIncludeCounterfactuals] = useState(true);
  const [isSyntheticDemo, setIsSyntheticDemo] = useState(false);
  const [attachments, setAttachments] = useState<DraftAttachment[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const attachmentsRef = useRef<DraftAttachment[]>([]);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  const revokeAllPreviewUrls = (list: DraftAttachment[]) => {
    for (const item of list) {
      if (item.previewUrl) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  };

  const stopRecordingResources = (updateState = true) => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    if (updateState) {
      setIsRecording(false);
    }
  };

  useEffect(() => {
    return () => {
      stopRecordingResources(false);
      revokeAllPreviewUrls(attachmentsRef.current);
    };
  }, []);

  const handleLoadScenario = (scenario: DemoScenario) => {
    revokeAllPreviewUrls(attachments);
    setPrimaryText(scenario.payload.primaryText);
    setLocationHint(scenario.payload.locationHint);
    setWeatherContext(scenario.payload.weatherContext);
    setTrafficContext(scenario.payload.trafficContext);
    setNewsContext(scenario.payload.newsContext);
    setMedicalHistoryContext(scenario.payload.medicalHistoryContext);
    onJurisdictionChange(scenario.payload.jurisdiction);
    setIncludeCounterfactuals(scenario.payload.includeCounterfactuals);
    setIsSyntheticDemo(true);
    setLocalError(null);

    const mappedAttachments: DraftAttachment[] = scenario.payload.attachments.map(
      (att, idx) => ({
        localId: `demo-${scenario.id}-${idx}`,
        sourceType: att.sourceType,
        mimeType: att.mimeType,
        sourceDescription: att.sourceDescription,
        timestamp: att.timestamp ?? null,
        provenance: att.provenance,
        textContent: att.textContent,
        base64Data: att.base64Data,
        byteSize: att.base64Data
          ? Math.round((att.base64Data.length * 3) / 4)
          : (att.textContent?.length ?? 0),
      }),
    );
    setAttachments(mappedAttachments);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    setLocalError(null);

    const remainingSlots = MAX_ATTACHMENTS - attachments.length;
    if (files.length > remainingSlots) {
      setLocalError(
        `Maximum ${MAX_ATTACHMENTS} attachments allowed per incident.`,
      );
      event.target.value = "";
      return;
    }

    const nextItems: DraftAttachment[] = [];
    for (const file of Array.from(files)) {
      const normalizedMime = normalizeMimeType(file.type || "application/octet-stream");
      if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
        setLocalError(
          `Unsupported file type "${normalizedMime || file.name}". Allowed: JPEG, PNG, WebP, WAV/MP3/WebM/OGG/MP4 audio, PDF, TXT.`,
        );
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES * 2) {
        setLocalError(
          `File "${file.name}" is too large to safely process in browser.`,
        );
        continue;
      }

      const prepared = await prepareFileForUpload(file);
      const sourceType: DraftAttachment["sourceType"] =
        normalizedMime.startsWith("image/")
          ? "image"
          : normalizedMime.startsWith("audio/")
            ? "audio"
            : normalizedMime === "application/pdf"
              ? "pdf"
              : "text";

      const previewUrl =
        sourceType === "image" || sourceType === "audio"
          ? URL.createObjectURL(file)
          : undefined;

      nextItems.push({
        localId: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sourceType,
        mimeType: normalizeMimeType(prepared.mimeType),
        sourceDescription: file.name,
        timestamp: file.lastModified
          ? new Date(file.lastModified).toISOString()
          : null,
        provenance: "user_submitted",
        base64Data: prepared.base64Data,
        byteSize: prepared.byteSize,
        previewUrl,
      });
    }

    if (nextItems.length > 0) {
      setAttachments((prev) => [...prev, ...nextItems]);
      setIsSyntheticDemo(false);
    }
    event.target.value = "";
  };

  const handleToggleRecording = async () => {
    setLocalError(null);

    if (isRecording) {
      stopRecordingResources();
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setLocalError(
        "Audio recording is not supported in this browser. Please upload an audio file or type notes.",
      );
      return;
    }

    if (attachments.length >= MAX_ATTACHMENTS) {
      setLocalError(`Maximum ${MAX_ATTACHMENTS} attachments allowed.`);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mime = normalizeMimeType(recorder.mimeType || "audio/webm");
        const blob = new Blob(audioChunksRef.current, { type: mime });
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        setIsRecording(false);

        if (blob.size === 0) return;
        const buffer = await blob.arrayBuffer();
        const previewUrl = URL.createObjectURL(blob);

        setAttachments((prev) => [
          ...prev,
          {
            localId: `rec-${Date.now()}`,
            sourceType: "audio",
            mimeType: ALLOWED_MIME_TYPES.has(mime) ? mime : "audio/webm",
            sourceDescription: "Voice recording note",
            timestamp: new Date().toISOString(),
            provenance: "device_recording",
            base64Data: arrayBufferToBase64(buffer),
            byteSize: blob.size,
            previewUrl,
          },
        ]);
        setIsSyntheticDemo(false);
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setLocalError(
        "Microphone permission denied or unavailable. You can still upload audio or enter text.",
      );
      stopRecordingResources();
    }
  };

  const handleRemoveAttachment = (localId: string) => {
    setAttachments((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setLocalError(null);

    const hasAnyEvidence =
      primaryText.trim().length > 0 ||
      weatherContext.trim().length > 0 ||
      trafficContext.trim().length > 0 ||
      newsContext.trim().length > 0 ||
      medicalHistoryContext.trim().length > 0 ||
      attachments.length > 0;

    if (!hasAnyEvidence) {
      setLocalError(
        "Please provide at least one piece of evidence (text, context report, audio, or file attachment).",
      );
      return;
    }

    onSubmit({
      primaryText,
      weatherContext,
      trafficContext,
      newsContext,
      medicalHistoryContext,
      locationHint,
      jurisdiction,
      language,
      includeCounterfactuals,
      isSyntheticDemo,
      attachments: attachments.map((att) => ({
        sourceType: att.sourceType,
        mimeType: att.mimeType,
        sourceDescription: att.sourceDescription,
        timestamp: att.timestamp,
        provenance: att.provenance,
        textContent: att.textContent,
        base64Data: att.base64Data,
      })),
    });
  };

  const activeError = localError || validationError;

  return (
    <section
      aria-labelledby="intake-heading"
      className="rounded-lg border border-[#2a3952] bg-[#121a28] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a3952] pb-4">
        <h2 id="intake-heading" className="text-lg font-bold text-white">
          {copy.intakeHeading}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="jurisdiction-select" className="sr-only">
              Emergency jurisdiction
            </label>
            <select
              id="jurisdiction-select"
              value={jurisdiction}
              onChange={(e) =>
                onJurisdictionChange(e.target.value as "IN" | "US" | "GLOBAL")
              }
              className="min-h-11 rounded-md border border-[#2a3952] bg-[#0b111b] px-3 text-sm text-[#f3f6fc]"
            >
              <option value="IN">Jurisdiction: India (112)</option>
              <option value="US">Jurisdiction: United States (911)</option>
              <option value="GLOBAL">Jurisdiction: Global (112)</option>
            </select>
          </div>
          <div>
            <label htmlFor="language-select" className="sr-only">
              Interface and output language
            </label>
            <select
              id="language-select"
              value={language}
              onChange={(e) => onLanguageChange(e.target.value as UiLanguage)}
              className="min-h-11 rounded-md border border-[#2a3952] bg-[#0b111b] px-3 text-sm text-[#f3f6fc]"
            >
              <option value="en">Language: English</option>
              <option value="hi">भाषा: हिन्दी (Hindi)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#bcc8dc]">
          Synthetic Demonstration Scenarios (Labeled Demo Data)
        </p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {DEMO_SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              onClick={() => handleLoadScenario(scenario)}
              className="flex min-h-11 flex-col items-start rounded-md border border-[#2a3952] bg-[#182336] px-3 py-2 text-left text-xs transition-colors hover:border-[#60a5fa] hover:bg-[#1e2c44]"
            >
              <span className="font-semibold text-white">
                {scenario.shortLabel}
              </span>
              <span className="mt-0.5 line-clamp-2 text-[#bcc8dc]">
                {scenario.description}
              </span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleFormSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label
            htmlFor="primary-text-input"
            className="block text-sm font-semibold text-[#f3f6fc]"
          >
            {copy.primaryTextLabel}
          </label>
          <textarea
            id="primary-text-input"
            rows={4}
            value={primaryText}
            onChange={(e) => {
              setPrimaryText(e.target.value);
              setIsSyntheticDemo(false);
            }}
            placeholder="Example: Knee-deep water in ground floor flat near station, elderly person cannot walk, power pole sparking outside..."
            className="mt-1.5 w-full rounded-md border border-[#2a3952] bg-[#0b111b] p-3 text-sm text-white placeholder-[#7f8ea8]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="location-hint-input"
              className="block text-sm font-medium text-[#f3f6fc]"
            >
              {copy.locationLabel}
            </label>
            <input
              id="location-hint-input"
              type="text"
              value={locationHint}
              onChange={(e) => setLocationHint(e.target.value)}
              placeholder="e.g., Kurla West, Mumbai"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#2a3952] bg-[#0b111b] px-3 text-sm text-white placeholder-[#7f8ea8]"
            />
          </div>

          <div className="flex items-end">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-[#2a3952] bg-[#0b111b] px-3 py-2 text-sm text-[#f3f6fc]">
              <input
                type="checkbox"
                checked={includeCounterfactuals}
                onChange={(e) => setIncludeCounterfactuals(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
              <span>Run Counterfactual Safety Checks (Hypothetical Risk Scan)</span>
            </label>
          </div>
        </div>

        <details className="rounded-md border border-[#2a3952] bg-[#0b111b] p-3">
          <summary className="cursor-pointer text-sm font-semibold text-[#f3f6fc]">
            Additional Context Feeds (Weather, Traffic, News, Medical History)
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label
                htmlFor="weather-context-input"
                className="block text-xs font-medium text-[#bcc8dc]"
              >
                Pasted Weather Alert / Bulletin
              </label>
              <textarea
                id="weather-context-input"
                rows={2}
                value={weatherContext}
                onChange={(e) => setWeatherContext(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#2a3952] bg-[#121a28] p-2 text-xs text-white"
              />
            </div>
            <div>
              <label
                htmlFor="traffic-context-input"
                className="block text-xs font-medium text-[#bcc8dc]"
              >
                Pasted Traffic / Road Closure Update
              </label>
              <textarea
                id="traffic-context-input"
                rows={2}
                value={trafficContext}
                onChange={(e) => setTrafficContext(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#2a3952] bg-[#121a28] p-2 text-xs text-white"
              />
            </div>
            <div>
              <label
                htmlFor="news-context-input"
                className="block text-xs font-medium text-[#bcc8dc]"
              >
                Pasted News Report / Local Alert
              </label>
              <textarea
                id="news-context-input"
                rows={2}
                value={newsContext}
                onChange={(e) => setNewsContext(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#2a3952] bg-[#121a28] p-2 text-xs text-white"
              />
            </div>
            <div>
              <label
                htmlFor="medical-context-input"
                className="block text-xs font-medium text-[#bcc8dc]"
              >
                Medical History / Allergies / Medications
              </label>
              <textarea
                id="medical-context-input"
                rows={2}
                value={medicalHistoryContext}
                onChange={(e) => setMedicalHistoryContext(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#2a3952] bg-[#121a28] p-2 text-xs text-white"
              />
            </div>
          </div>
        </details>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label
              htmlFor="evidence-file-upload"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-[#2a3952] bg-[#182336] px-4 py-2 text-sm font-medium text-[#f3f6fc] hover:bg-[#22314a]"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
              <span>Attach Image / Audio / PDF / TXT</span>
            </label>
            <input
              id="evidence-file-upload"
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,audio/webm,audio/wav,audio/mpeg,audio/mp4,audio/ogg,application/pdf,text/plain"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          <button
            type="button"
            onClick={handleToggleRecording}
            aria-pressed={isRecording}
            className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium ${
              isRecording
                ? "border-red-500 bg-red-800 text-white hover:bg-red-700"
                : "border-[#2a3952] bg-[#182336] text-[#f3f6fc] hover:bg-[#22314a]"
            }`}
          >
            {isRecording ? (
              <>
                <Square className="h-4 w-4" aria-hidden="true" />
                <span>Stop Voice Recording</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>Record Voice Note</span>
              </>
            )}
          </button>
        </div>

        {attachments.length > 0 && (
          <div aria-label="Attached evidence preview" className="space-y-2">
            <p className="text-xs font-semibold text-[#bcc8dc]">
              Staged Attachments ({attachments.length}/{MAX_ATTACHMENTS})
            </p>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {attachments.map((att) => (
                <li
                  key={att.localId}
                  className="flex items-center justify-between gap-3 rounded-md border border-[#2a3952] bg-[#0b111b] p-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {att.sourceType === "image" ? (
                      <ImageIcon
                        className="h-4 w-4 shrink-0 text-blue-400"
                        aria-hidden="true"
                      />
                    ) : att.sourceType === "audio" ? (
                      <Mic
                        className="h-4 w-4 shrink-0 text-amber-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileText
                        className="h-4 w-4 shrink-0 text-[#bcc8dc]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">
                        {att.sourceDescription}
                      </p>
                      <p className="text-[#bcc8dc]">
                        {att.mimeType} · {(att.byteSize / 1024).toFixed(1)} KB
                      </p>
                      {att.previewUrl && att.sourceType === "audio" && (
                        <audio
                          controls
                          src={att.previewUrl}
                          className="mt-1 h-8 max-w-full"
                        />
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.localId)}
                    aria-label={`Remove attachment ${att.sourceDescription}`}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border border-[#2a3952] bg-[#182336] text-red-300 hover:bg-red-950/60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {activeError && (
          <div
            role="alert"
            className="rounded-md border border-red-600 bg-red-950/60 p-3 text-sm text-red-100"
          >
            {activeError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSubmitting ? copy.analyzingButton : copy.analyzeButton}
              </span>
            </button>

            {isSubmitting && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-amber-500 bg-amber-950/50 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-900/50"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>{copy.cancelButton}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#2a3952] bg-[#182336] px-4 py-2 text-sm font-medium text-[#bcc8dc] hover:text-white"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.resetButton}</span>
          </button>
        </div>

        <p className="text-xs text-[#bcc8dc]">{copy.privacyNotice}</p>
      </form>
    </section>
  );
}
