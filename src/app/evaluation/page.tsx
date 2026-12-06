"use client";

import { useEffect, useState } from "react";
import { Activity, CheckCircle2, ShieldAlert, Terminal } from "lucide-react";
import { AppHeader } from "@/components/accessibility/AppHeader";
import { EmergencyBanner } from "@/components/accessibility/EmergencyBanner";
import { SkipLink } from "@/components/accessibility/SkipLink";
import { getUiCopy } from "@/lib/i18n";

interface HealthPayload {
  status: string;
  geminiConfigured: boolean;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  timestamp: string;
}

export default function EvaluationPage() {
  const copy = getUiCopy("en");
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Health endpoint returned error.");
        return (await res.json()) as HealthPayload;
      })
      .then((data) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealthError("Unable to query /api/health endpoint.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink label={copy.skipToMain} />
      <AppHeader copy={copy} activeRoute="evaluation" />
      <EmergencyBanner copy={copy} jurisdiction="IN" />

      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6"
      >
        <section
          aria-labelledby="eval-status-heading"
          className="rounded-lg border border-[#2a3952] bg-[#121a28] p-5"
        >
          <h2
            id="eval-status-heading"
            className="flex items-center gap-2 text-lg font-bold text-white"
          >
            <Activity className="h-5 w-5 text-blue-400" aria-hidden="true" />
            <span>Live Server Configuration &amp; Health Status</span>
          </h2>
          <p className="mt-1 text-xs text-[#bcc8dc]">
            Queried directly from <code>GET /api/health</code>. No credentials or
            key prefixes are ever returned.
          </p>

          {healthError && (
            <div
              role="alert"
              className="mt-3 rounded border border-red-600 bg-red-950/50 p-3 text-sm text-red-100"
            >
              {healthError}
            </div>
          )}

          {health && (
            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
              <div className="rounded border border-[#2a3952] bg-[#0b111b] p-3 text-xs">
                <dt className="text-[#bcc8dc]">Gemini API Key</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-bold text-white">
                  {health.geminiConfigured ? (
                    <>
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>Configured (Server-only)</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert
                        className="h-4 w-4 text-amber-400"
                        aria-hidden="true"
                      />
                      <span>Missing GEMINI_API_KEY</span>
                    </>
                  )}
                </dd>
              </div>
              <div className="rounded border border-[#2a3952] bg-[#0b111b] p-3 text-xs">
                <dt className="text-[#bcc8dc]">Configured Model</dt>
                <dd className="mt-1 font-mono font-bold text-white">
                  {health.model}
                </dd>
              </div>
              <div className="rounded border border-[#2a3952] bg-[#0b111b] p-3 text-xs">
                <dt className="text-[#bcc8dc]">Request Timeout</dt>
                <dd className="mt-1 font-mono font-bold text-white">
                  {health.timeoutMs} ms
                </dd>
              </div>
              <div className="rounded border border-[#2a3952] bg-[#0b111b] p-3 text-xs">
                <dt className="text-[#bcc8dc]">Bounded Retries</dt>
                <dd className="mt-1 font-mono font-bold text-white">
                  {health.maxRetries}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section
          aria-labelledby="eval-pipeline-heading"
          className="rounded-lg border border-[#2a3952] bg-[#121a28] p-5"
        >
          <h2
            id="eval-pipeline-heading"
            className="text-lg font-bold text-white"
          >
            Deterministic Verification &amp; Safety Architecture
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#bcc8dc]">
            <li>
              <strong className="text-white">Evidence Normalization:</strong>{" "}
              Every text, weather, traffic, news, medical history, image, audio,
              and PDF input is assigned a sequential <code>EV-XX</code> ID,
              SHA-256 fingerprint, MIME &amp; magic-byte verification, and
              staleness check (&gt;24h).
            </li>
            <li>
              <strong className="text-white">
                Single-Call Multimodal Reasoning:
              </strong>{" "}
              One structured <code>@google/genai</code> call extracts human
              intent, claims, contradictions, unknowns, prioritized actions, and
              counterfactual checks.
            </li>
            <li>
              <strong className="text-white">
                Deterministic Verification Engine:
              </strong>{" "}
              Validates every claim&apos;s <code>evidenceIds</code>, strips
              unsafe URLs, downgrades unsupported external claims, checks
              location anchoring, flags prompt-injection patterns, and enforces
              human authorization on handoffs.
            </li>
            <li>
              <strong className="text-white">
                Counterfactual Safety Engine:
              </strong>{" "}
              Evaluates hypothetical failure modes (energized floodwater,
              mismatched medical records, fuel leaks, contested bridge closures)
              explicitly tagged <code>isHypothetical: true</code>.
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="eval-commands-heading"
          className="rounded-lg border border-[#2a3952] bg-[#121a28] p-5"
        >
          <h2
            id="eval-commands-heading"
            className="flex items-center gap-2 text-lg font-bold text-white"
          >
            <Terminal className="h-5 w-5 text-blue-400" aria-hidden="true" />
            <span>Reproducible Verification &amp; Test Commands</span>
          </h2>
          <p className="mt-1 text-xs text-[#bcc8dc]">
            Automated tests run deterministically with mocked Gemini providers.
            Live API connectivity is isolated in an opt-in smoke suite.
          </p>
          <pre className="mt-3 overflow-x-auto rounded border border-[#2a3952] bg-[#0b111b] p-4 font-mono text-xs text-[#f3f6fc]">
{`npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm audit --omit=dev`}
          </pre>
        </section>
      </main>

      <footer className="border-t border-[#2a3952] bg-[#0e1522] px-4 py-4 text-center text-xs text-[#bcc8dc]">
        {copy.prototypeNotice}
      </footer>
    </div>
  );
}
