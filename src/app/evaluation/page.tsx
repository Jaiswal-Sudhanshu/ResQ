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
    <div className="flex min-h-screen flex-col bg-[#08090a]">
      <SkipLink label={copy.skipToMain} />
      <AppHeader copy={copy} activeRoute="evaluation" />
      <EmergencyBanner copy={copy} jurisdiction="IN" />

      <main
        id="main-content"
        className="mx-auto w-full max-w-[1100px] flex-1 space-y-5 px-4 py-5 sm:px-6"
      >
        <section
          aria-labelledby="eval-status-heading"
          className="divide-y divide-[#22252e] rounded-lg border border-[#22252e] bg-[#101216]"
        >
          <div className="px-4 py-3.5">
            <h2
              id="eval-status-heading"
              className="flex items-center gap-2 text-sm font-semibold text-[#f4f5f7]"
            >
              <Activity className="h-4 w-4 text-[#5e6ad2]" aria-hidden="true" />
              <span>Live Server Configuration &amp; Health Status</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#a1a7b3]">
              Queried from <code>GET /api/health</code>. No credentials or key
              prefixes are ever returned.
            </p>
          </div>

          {healthError && (
            <div
              role="alert"
              className="bg-[#2c1417] px-4 py-3 text-xs text-[#fce8ea]"
            >
              {healthError}
            </div>
          )}

          {health && (
            <dl className="grid grid-cols-1 divide-y divide-[#22252e] sm:grid-cols-2 sm:divide-x sm:divide-y-0 md:grid-cols-4">
              <div className="p-4 text-xs">
                <dt className="text-[#a1a7b3]">Gemini API Key</dt>
                <dd className="mt-1 flex items-center gap-1.5 font-semibold text-[#f4f5f7]">
                  {health.geminiConfigured ? (
                    <>
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-[#30a46c]"
                        aria-hidden="true"
                      />
                      <span>Configured (Server-only)</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert
                        className="h-3.5 w-3.5 text-[#f0a020]"
                        aria-hidden="true"
                      />
                      <span>Missing GEMINI_API_KEY</span>
                    </>
                  )}
                </dd>
              </div>
              <div className="p-4 text-xs">
                <dt className="text-[#a1a7b3]">Configured Model</dt>
                <dd className="mt-1 font-mono font-semibold text-[#f4f5f7]">
                  {health.model}
                </dd>
              </div>
              <div className="p-4 text-xs">
                <dt className="text-[#a1a7b3]">Request Timeout</dt>
                <dd className="mt-1 font-mono font-semibold tabular-nums text-[#f4f5f7]">
                  {health.timeoutMs} ms
                </dd>
              </div>
              <div className="p-4 text-xs">
                <dt className="text-[#a1a7b3]">Bounded Retries</dt>
                <dd className="mt-1 font-mono font-semibold tabular-nums text-[#f4f5f7]">
                  {health.maxRetries}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section
          aria-labelledby="eval-pipeline-heading"
          className="divide-y divide-[#22252e] rounded-lg border border-[#22252e] bg-[#101216]"
        >
          <div className="px-4 py-3.5">
            <h2
              id="eval-pipeline-heading"
              className="text-sm font-semibold text-[#f4f5f7]"
            >
              Deterministic Verification &amp; Safety Architecture
            </h2>
          </div>
          <ul className="list-disc space-y-2 px-8 py-4 text-xs leading-relaxed text-[#a1a7b3]">
            <li>
              <strong className="text-[#f4f5f7]">Evidence Normalization:</strong>{" "}
              Every text, weather, traffic, news, medical history, image, audio,
              and PDF input is assigned a sequential <code>EV-XX</code> ID,
              SHA-256 fingerprint, MIME &amp; magic-byte verification, and
              staleness check (&gt;24h).
            </li>
            <li>
              <strong className="text-[#f4f5f7]">
                Single-Call Multimodal Reasoning:
              </strong>{" "}
              One structured <code>@google/genai</code> call extracts human
              intent, claims, contradictions, unknowns, prioritized actions, and
              counterfactual checks.
            </li>
            <li>
              <strong className="text-[#f4f5f7]">
                Deterministic Verification Engine:
              </strong>{" "}
              Validates every claim&apos;s <code>evidenceIds</code>, strips
              unsafe URLs, downgrades unsupported external claims, checks
              location anchoring, flags prompt-injection patterns, and enforces
              human authorization on handoffs.
            </li>
            <li>
              <strong className="text-[#f4f5f7]">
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
          className="divide-y divide-[#22252e] rounded-lg border border-[#22252e] bg-[#101216]"
        >
          <div className="px-4 py-3.5">
            <h2
              id="eval-commands-heading"
              className="flex items-center gap-2 text-sm font-semibold text-[#f4f5f7]"
            >
              <Terminal className="h-4 w-4 text-[#5e6ad2]" aria-hidden="true" />
              <span>Reproducible Verification &amp; Test Commands</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#a1a7b3]">
              Automated tests run deterministically with mocked Gemini providers.
              Live API connectivity is isolated in an opt-in smoke suite.
            </p>
          </div>
          <pre className="overflow-x-auto bg-[#0c0d10] p-4 font-mono text-xs text-[#f4f5f7]">
{`npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm audit --omit=dev`}
          </pre>
        </section>
      </main>

      <footer className="border-t border-[#22252e] bg-[#0c0d10] px-4 py-3 text-center text-[11px] text-[#a1a7b3]">
        {copy.prototypeNotice}
      </footer>
    </div>
  );
}
