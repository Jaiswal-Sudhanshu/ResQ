# RESQ — Multimodal Emergency Intelligence & Action Engine

**Tagline:** *From chaos to action.*

RESQ is a production-oriented emergency decision-support application powered by the Google GenAI SDK (`@google/genai`). It transforms unstructured, messy, multimodal real-world inputs—free-form descriptions, photos, voice recordings, PDFs, weather alerts, traffic updates, conflicting news clips, and medical history notes—into structured, evidence-linked, safety-verified, and human-authorized actions.

> **Safety Notice:** RESQ is a decision-support prototype. It does **not** diagnose medical conditions, prescribe treatments, or automatically dispatch emergency services. Immediate emergency calling (`112` / `911`) is always surfaced prior to AI analysis.

---

## Official Problem Statement & Societal Benefit

Build a Gemini-powered App that solves for societal benefit by acting as a universal bridge between human intent and complex systems—taking unstructured, messy, real-world inputs (voice, traffic, weather, news, photos, or medical history) and converting them into structured, verified, life-saving actions.

**Societal Benefit:** During high-stress emergencies (urban flooding, sudden medical distress, road collisions, conflicting disaster advisories), people rarely produce clean, structured forms. RESQ absorbs fragmented multimodal evidence, separates direct observations from rumors and past medical history, flags contradictions and missing data, checks hypothetical counterfactual risks, and hands responders a clean, actionable briefing accessible across English and Hindi (`en`/`hi`) with WCAG 2.2 AA accessibility.

---

## Architecture

```text
Multimodal Client Intake (Text, Image, Audio, PDF, Context Feeds)
   │  (Client-side image compression + ObjectURL/MediaRecorder cleanup)
   ▼
Next.js App Router API (/api/analyze, /api/reassess)
   │  1. Rate Limiting (SlidingWindowRateLimiter)
   │  2. Zod Request Validation + Base64 Decode + MIME Allowlist + Magic-Byte Check
   │  3. Evidence Normalization (EV-XX IDs, SHA-256 Dedupe, Staleness >24h, Prompt-Injection Scan)
   ▼
Single-Call Gemini Structured Reasoning (LiveGeminiProvider via @google/genai)
   │  • Untrusted evidence wrapped in <UNTRUSTED_EVIDENCE> delimiters
   │  • Strict JSON Schema (responseMimeType: application/json + responseJsonSchema)
   │  • Bounded retries (429/5xx), AbortController timeout, server-side Zod validation
   ▼
Deterministic Verification & Counterfactual Safety Engine
   │  • Validates every claim's EV-XX reference & strips hallucinated IDs
   │  • Sanitizes HTML & enforces HTTPS-only URLs (rejects javascript:/private IPs)
   │  • Downgrades unsupported external claims; flags missing locations & stale sources
   │  • Evaluates hypothetical counterfactual hazards (tagged isHypothetical: true)
   ▼
Action Prioritization & Human Authorization Handoff
      • Jurisdiction-aware emergency contacts (India 112/108/1070/101, US 911, Global 112)
      • Accessible modal confirmation before consequential action handoff
      • Copy / Download TXT / Download JSON / Native Share / Incident Reassessment
```

### Technology Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Styling:** Tailwind CSS v4 (high-contrast graphite/navy workspace, restrained red/amber/green semantics)
- **AI SDK:** Official `@google/genai` (`LiveGeminiProvider` behind `IncidentReasonerProvider` interface)
- **Validation:** Zod v4 (`analyzeRequestSchema`, `reassessRequestSchema`, `geminiModelOutputSchema`)
- **Testing:** Vitest, Testing Library, `jsdom`, `vitest-axe` / `axe-core`, `@vitest/coverage-v8`

---

## Installation & Environment Configuration

```bash
npm ci
cp .env.example .env.local
```

Configure `.env.local` (never committed to Git):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (live AI) | — | Server-side Google Gemini API key (never prefixed with `NEXT_PUBLIC_`) |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Stable multimodal structured-output Gemini model |
| `GEMINI_TIMEOUT_MS` | No | `25000` | Upstream Gemini timeout in ms (`2000`–`60000`) |
| `GEMINI_MAX_RETRIES` | No | `2` | Bounded retries for transient `429`/`5xx` errors (`0`–`3`) |
| `RESQ_RATE_LIMIT_MAX` | No | `20` | Max requests per IP window |
| `RESQ_RATE_LIMIT_WINDOW_MS` | No | `60000` | Rate-limit sliding window in ms |

Start locally:

```bash
npm run dev
```

---

## API Documentation

### `GET /api/health`
Returns public server configuration status without exposing credentials (`geminiConfigured`, `model`, `timeoutMs`, `maxRetries`, `timestamp`).

### `POST /api/analyze`
Accepts JSON matching `analyzeRequestSchema` (`primaryText`, `weatherContext`, `trafficContext`, `newsContext`, `medicalHistoryContext`, `locationHint`, `jurisdiction`, `language`, `includeCounterfactuals`, `isSyntheticDemo`, `attachments[]`). Returns validated `IncidentAnalysis` JSON (`200`), or safe sanitized errors (`400`, `413`, `415`, `429`, `502`, `503`, `504`).

### `POST /api/reassess`
Accepts `reassessRequestSchema` (extends analyze input with `previousIncidentId`, `previousSummary`, `completedActionIds`, `clarificationNotes`) to re-evaluate urgency and actions as new ground truth arrives.

---

## Verification, Security, Privacy, Accessibility & Performance

- **Verification Methodology:** `src/services/verification.service.ts` independently audits every model claim and action against normalized `EV-XX` evidence IDs, enforces HTTPS-only external citations with retrieval timestamps, flags location assertions ungrounded in evidence, escalates `LOW` urgency when severe hazard keywords appear, and enforces `requiresHumanAuthorization = true` on handoffs.
- **Security Model:** Server-only `GEMINI_API_KEY`; MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `audio/webm`, `audio/wav`, `audio/mpeg`, `audio/mp4`, `audio/ogg`, `application/pdf`, `text/plain`); magic-byte signature verification (`validateFileSignature`); per-file (`4 MB`) and aggregate (`10 MB`) upload limits; prompt-injection pattern detection and `<UNTRUSTED_EVIDENCE>` isolation; HTML tag stripping; SSRF/protocol URL filtering; strict CSP & security headers in `next.config.ts`; secret redaction in error responses.
- **Privacy Considerations:** Incident inputs and medical history are processed transiently in memory and **never** stored in `localStorage` or logged in raw form. Users can wipe all active workspace state and revoke temporary media URLs with one click.
- **Accessibility (WCAG 2.2 AA Target):** Skip-to-main link, semantic landmarks (`header`, `nav`, `main`, `footer`), explicit labels, 44px minimum touch targets, visible `:focus-visible` rings, `prefers-reduced-motion` support, icon + text + color urgency indicators, `aria-live` announcements, accessible `AuthorizationDialog` (`role="dialog"`, `Escape` to close, focus restoration), pre-AI `112`/`911` emergency banner, and English/Hindi language toggle.
- **Performance Decisions:** Single primary Gemini structured-output call (`temperature: 0.1`, `maxOutputTokens: 4096`), deterministic local verification/counterfactual checks (zero extra LLM round-trips), SHA-256 evidence deduplication, `O(1)` evidence `Map` lookup, client-side downscaling of images `>1.5 MB`, `next/dynamic` lazy loading of analysis/action panels, request cancellation (`AbortController`), and `MediaStream`/`ObjectURL` cleanup.

---

## Demonstration Scenarios

Four synthetic demonstration scenarios are included in `src/domain/scenarios.ts` (and clearly labeled `synthetic_demo`):
1. **Urban Flood & Mobility Vulnerability** (`urban-flood`): Knee-deep rising floodwater + elderly walker user + sparking pole + weather/traffic feeds + PNG attachment.
2. **Medical Emergency + Messy History** (`medical-emergency`): Acute chest tightness/sweating separated from historical diabetes/hypertension/penicillin-allergy discharge notes.
3. **Road Accident Scene Triage** (`road-accident`): Two-wheeler collision with petrol odor and oncoming traffic hazards.
4. **Conflicting Disaster & Bridge Reports** (`conflicting-reports`): Automated "bridge open" traffic feed contradicting a local news report of pier cracks, plus a 36-hour-old weather attachment.

---

## Test Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm audit --omit=dev
```

Opt-in live Gemini smoke test (requires `GEMINI_API_KEY` and `RUN_LIVE_GEMINI_SMOKE=1`):

```bash
npm run test:live
```

---

## Evaluation Traceability Matrix

| Evaluation Criterion | Implementation Files | Test Files | Verifiable Functionality |
| --- | --- | --- | --- |
| **1. Code Quality** | `src/domain/incident.ts`, `src/domain/evidence.ts`, `src/domain/action.ts`, `src/schemas/incident.schema.ts`, `src/schemas/request.schema.ts`, `src/services/gemini.service.ts` | `src/tests/unit/domain-and-verification.test.ts`, `src/tests/unit/gemini-provider.test.ts` | Strict TypeScript, `IncidentReasonerProvider` DI boundary, pure deterministic services, Zod v4 schemas |
| **2. Security** | `src/lib/security.ts`, `src/lib/validation.ts`, `src/lib/errors.ts`, `src/lib/config.ts`, `next.config.ts`, `src/app/api/health/route.ts` | `src/tests/security/security.test.ts`, `src/tests/integration/api-routes.test.ts` | Magic-byte validation, MIME/size caps, prompt-injection detection, URL/HTML sanitization, secret redaction, rate limiting, CSP headers |
| **3. Efficiency** | `src/lib/performance.ts`, `src/lib/client-media.ts`, `src/services/evidence.service.ts`, `src/services/action.service.ts`, `src/app/page.tsx` | `src/tests/unit/domain-and-verification.test.ts`, `src/tests/unit/gemini-provider.test.ts` | Single Gemini call, deterministic local verification, SHA-256 deduplication, client image downscaling, lazy-loaded panels, latency tracking |
| **4. Testing** | `vitest.config.mts`, `src/tests/fixtures/mock-provider.ts`, `.github/workflows/ci.yml` | `src/tests/unit/*`, `src/tests/integration/*`, `src/tests/security/*`, `src/tests/accessibility/*`, `src/tests/live/gemini-smoke.test.ts` | Unit, API integration, security, 10 synthetic scenarios, axe-core accessibility, coverage reporting, CI pipeline |
| **5. Accessibility** | `src/app/globals.css`, `src/components/accessibility/SkipLink.tsx`, `src/components/accessibility/EmergencyBanner.tsx`, `src/components/accessibility/AuthorizationDialog.tsx`, `src/lib/i18n.ts` | `src/tests/accessibility/ui-a11y.test.tsx` | WCAG 2.2 AA landmarks, skip link, keyboard `Escape` + focus restoration, `aria-live` updates, non-color-only urgency, EN/HI UI |
| **6. Problem Alignment** | `src/services/verification.service.ts`, `src/services/counterfactual.service.ts`, `src/components/actions/ActionCenterPanel.tsx`, `src/domain/scenarios.ts`, `src/app/evaluation/page.tsx` | `src/tests/integration/scenarios.test.ts`, `src/tests/live/gemini-smoke.test.ts` | End-to-end multimodal intake → verified claims → counterfactual checks → human-authorized responder handoff |

---

## Deployment & Known Limitations

- **Deployment:** Standard Next.js Node.js deployment (`npm ci && npm run build && npm run start` or Vercel/Cloud Run) with server-side `GEMINI_API_KEY` configured in platform secrets.
- **Known Limitations:**
  - In-memory `SlidingWindowRateLimiter` is per-instance; multi-instance serverless deployments should front `/api/*` with edge/Redis rate limiting.
  - External URL grounding is only marked `externally_supported` when a valid HTTPS URL and retrieval timestamp are supplied in evidence; RESQ does not scrape arbitrary user URLs to prevent SSRF.
  - Prototype status: RESQ does not integrate with live PSAP/112 dispatch APIs; callers must confirm and dial emergency services manually.
