"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  FileText,
  Image as ImageIcon,
  MapPin,
  Mic,
  Paperclip,
  Plus,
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
  const [showContexts, setShowContexts] = useState({
    weather: false,
    traffic: false,
    news: false,
    medical: false,
  });
  const [includeCounterfactuals, setIncludeCounterfactuals] = useState(true);
  const [isSyntheticDemo, setIsSyntheticDemo] = useState(false);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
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
    setShowContexts({
      weather: Boolean(scenario.payload.weatherContext),
      traffic: Boolean(scenario.payload.trafficContext),
      news: Boolean(scenario.payload.newsContext),
      medical: Boolean(scenario.payload.medicalHistoryContext),
    });
    onJurisdictionChange(scenario.payload.jurisdiction);
    setIncludeCounterfactuals(scenario.payload.includeCounterfactuals);
    setIsSyntheticDemo(true);
    setActiveScenarioId(scenario.id);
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
      const normalizedMime = normalizeMimeType(
        file.type || "application/octet-stream",
      );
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

  const submitCurrentPayload = () => {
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

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitCurrentPayload();
  };

  const activeError = localError || validationError;

  return (
    <section
      aria-labelledby="intake-heading"
      className="rounded-lg border border-[#22252e] bg-[#101216]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#22252e] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <h2 id="intake-heading" className="text-sm font-semibold text-[#f4f5f7]">
            {copy.intakeHeading}
          </h2>
          {isSyntheticDemo && (
            <span className="rounded border border-[#573d14] bg-[#261d0f] px-2 py-0.5 text-[11px] font-medium text-[#f0a020]">
              Synthetic Demo
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
              className="min-h-11 rounded-md border border-[#22252e] bg-[#16181e] px-2.5 text-xs text-[#f4f5f7]"
            >
              <option value="IN">India · 112</option>
              <option value="US">US · 911</option>
              <option value="GLOBAL">Global · 112</option>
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
              className="min-h-11 rounded-md border border-[#22252e] bg-[#16181e] px-2.5 text-xs text-[#f4f5f7]"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
        </div>
      </div>

      <div className="border-b border-[#22252e] bg-[#0c0d10] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-[#a1a7b3]">
            Demo presets:
          </span>
          {DEMO_SCENARIOS.map((scenario) => {
            const selected = activeScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => handleLoadScenario(scenario)}
                title={scenario.description}
                className={`min-h-11 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                  selected
                    ? "border-[#5e6ad2] bg-[#1c1f2e] text-[#f4f5f7]"
                    : "border-[#22252e] bg-[#16181e] text-[#a1a7b3] hover:border-[#313643] hover:text-[#f4f5f7]"
                }`}
              >
                {scenario.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4 p-4" noValidate>
        <div>
          <label
            htmlFor="primary-text-input"
            className="block text-xs font-medium text-[#a1a7b3]"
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
              setActiveScenarioId(null);
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                submitCurrentPayload();
              }
            }}
            placeholder="Describe what is happening right now—hazards, injuries, mobility constraints, or pasted alerts (Ctrl+Enter to analyze)..."
            className="mt-1.5 w-full rounded-md border border-[#22252e] bg-[#0c0d10] p-3 text-sm text-[#f4f5f7] placeholder-[#6e7482] transition-colors focus:border-[#5e6ad2]"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label
              htmlFor="location-hint-input"
              className="flex items-center gap-1.5 text-xs font-medium text-[#a1a7b3]"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.locationLabel}</span>
            </label>
            <input
              id="location-hint-input"
              type="text"
              value={locationHint}
              onChange={(e) => setLocationHint(e.target.value)}
              placeholder="e.g., Kurla West, Mumbai"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#22252e] bg-[#0c0d10] px-3 text-sm text-[#f4f5f7] placeholder-[#6e7482]"
            />
          </div>

          <div className="flex items-end">
            <label className="inline-flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md border border-[#22252e] bg-[#0c0d10] px-3 py-2 text-xs text-[#f4f5f7]">
              <input
                type="checkbox"
                checked={includeCounterfactuals}
                onChange={(e) => setIncludeCounterfactuals(e.target.checked)}
                className="h-4 w-4 accent-[#5e6ad2]"
              />
              <span>Counterfactual safety scan (hypothetical hazards)</span>
            </label>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#a1a7b3]">
              Context feeds:
            </span>
            {(
              [
                ["weather", "Weather"],
                ["traffic", "Traffic"],
                ["news", "News"],
                ["medical", "Medical History"],
              ] as const
            ).map(([key, label]) => {
              const active = showContexts[key];
              return (
                <button
                  key={key}
                  type="button"
                  aria-expanded={active}
                  onClick={() =>
                    setShowContexts((prev) => ({ ...prev, [key]: !prev[key] }))
                  }
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#313643] bg-[#1c1f26] text-[#f4f5f7]"
                      : "border-[#22252e] bg-[#16181e] text-[#a1a7b3] hover:text-[#f4f5f7]"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {(showContexts.weather ||
            showContexts.traffic ||
            showContexts.news ||
            showContexts.medical) && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {showContexts.weather && (
                <div>
                  <label
                    htmlFor="weather-context-input"
                    className="block text-xs font-medium text-[#a1a7b3]"
                  >
                    Weather Alert / Bulletin
                  </label>
                  <textarea
                    id="weather-context-input"
                    rows={2}
                    value={weatherContext}
                    onChange={(e) => setWeatherContext(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#22252e] bg-[#0c0d10] p-2.5 text-xs text-[#f4f5f7]"
                  />
                </div>
              )}
              {showContexts.traffic && (
                <div>
                  <label
                    htmlFor="traffic-context-input"
                    className="block text-xs font-medium text-[#a1a7b3]"
                  >
                    Traffic / Road Closure Update
                  </label>
                  <textarea
                    id="traffic-context-input"
                    rows={2}
                    value={trafficContext}
                    onChange={(e) => setTrafficContext(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#22252e] bg-[#0c0d10] p-2.5 text-xs text-[#f4f5f7]"
                  />
                </div>
              )}
              {showContexts.news && (
                <div>
                  <label
                    htmlFor="news-context-input"
                    className="block text-xs font-medium text-[#a1a7b3]"
                  >
                    News Report / Local Alert
                  </label>
                  <textarea
                    id="news-context-input"
                    rows={2}
                    value={newsContext}
                    onChange={(e) => setNewsContext(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#22252e] bg-[#0c0d10] p-2.5 text-xs text-[#f4f5f7]"
                  />
                </div>
              )}
              {showContexts.medical && (
                <div>
                  <label
                    htmlFor="medical-context-input"
                    className="block text-xs font-medium text-[#a1a7b3]"
                  >
                    Medical History / Allergies / Medications
                  </label>
                  <textarea
                    id="medical-context-input"
                    rows={2}
                    value={medicalHistoryContext}
                    onChange={(e) => setMedicalHistoryContext(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#22252e] bg-[#0c0d10] p-2.5 text-xs text-[#f4f5f7]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#22252e] pt-3">
          <div>
            <label
              htmlFor="evidence-file-upload"
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-2 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-[#1c1f26]"
            >
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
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
            className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
              isRecording
                ? "border-[#8c2d38] bg-[#b91c1c] text-white hover:bg-[#dc2626]"
                : "border-[#22252e] bg-[#16181e] text-[#f4f5f7] hover:bg-[#1c1f26]"
            }`}
          >
            {isRecording ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stop Recording</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Record Voice Note</span>
              </>
            )}
          </button>
        </div>

        {attachments.length > 0 && (
          <div aria-label="Attached evidence preview" className="space-y-1.5">
            <p className="text-[11px] font-medium text-[#a1a7b3]">
              Staged Attachments ({attachments.length}/{MAX_ATTACHMENTS})
            </p>
            <ul className="divide-y divide-[#22252e] rounded-md border border-[#22252e] bg-[#0c0d10]">
              {attachments.map((att) => (
                <li
                  key={att.localId}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {att.sourceType === "image" ? (
                      <ImageIcon
                        className="h-3.5 w-3.5 shrink-0 text-[#5e6ad2]"
                        aria-hidden="true"
                      />
                    ) : att.sourceType === "audio" ? (
                      <Mic
                        className="h-3.5 w-3.5 shrink-0 text-[#f0a020]"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileText
                        className="h-3.5 w-3.5 shrink-0 text-[#a1a7b3]"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#f4f5f7]">
                        {att.sourceDescription}
                      </p>
                      <p className="tabular-nums text-[#a1a7b3]">
                        {att.mimeType} · {(att.byteSize / 1024).toFixed(1)} KB
                      </p>
                      {att.previewUrl && att.sourceType === "audio" && (
                        <audio
                          controls
                          src={att.previewUrl}
                          className="mt-1.5 h-8 max-w-full"
                        />
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.localId)}
                    aria-label={`Remove attachment ${att.sourceDescription}`}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border border-[#22252e] bg-[#16181e] text-[#e5484d] hover:bg-[#1c1f26]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {activeError && (
          <div
            role="alert"
            className="rounded-md border border-[#5c2026] bg-[#2c1417] px-3 py-2.5 text-xs text-[#fce8ea]"
          >
            {activeError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#22252e] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#5e6ad2] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#6c78e0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isSubmitting ? copy.analyzingButton : copy.analyzeButton}
              </span>
            </button>

            {isSubmitting && (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#573d14] bg-[#261d0f] px-3.5 py-2 text-xs font-semibold text-[#f0a020] hover:bg-[#332613]"
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.cancelButton}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[#22252e] bg-[#16181e] px-3 py-2 text-xs font-medium text-[#a1a7b3] transition-colors hover:bg-[#1c1f26] hover:text-[#f4f5f7]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.resetButton}</span>
          </button>
        </div>

        <p className="text-[11px] text-[#a1a7b3]">{copy.privacyNotice}</p>
      </form>
    </section>
  );
}
