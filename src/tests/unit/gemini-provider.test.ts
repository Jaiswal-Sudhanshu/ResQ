import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConfigurationError,
  ModelOutputError,
  UpstreamRateLimitError,
  UpstreamTimeoutError,
} from "@/lib/errors";
import { normalizeEvidenceBundle } from "@/services/evidence.service";
import { analyzeRequestSchema } from "@/schemas/request.schema";
import { buildDefaultScenarioOutput } from "@/tests/fixtures/mock-provider";

const generateContentMock = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: class MockGoogleGenAI {
      public models = {
        generateContent: generateContentMock,
      };
    },
  };
});

import { LiveGeminiProvider } from "@/services/gemini.service";

describe("LiveGeminiProvider", () => {
  beforeEach(() => {
    generateContentMock.mockReset();
  });

  it("throws ConfigurationError when GEMINI_API_KEY is missing", async () => {
    const provider = new LiveGeminiProvider({ apiKey: "" });
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({ primaryText: "Help needed" }),
      [],
    );

    await expect(
      provider.analyzeIncident({
        incidentId: "RESQ-1",
        evidenceRecords: bundle.records,
        modalityParts: bundle.modalityParts,
        locationHint: "",
        jurisdiction: "IN",
        language: "en",
        includeCounterfactuals: true,
      }),
    ).rejects.toBeInstanceOf(ConfigurationError);
  });

  it("sends multimodal parts with untrusted delimiters and validates structured JSON", async () => {
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({
        primaryText: "Flooding outside",
        attachments: [
          {
            sourceType: "image",
            mimeType: "image/png",
            sourceDescription: "Street photo",
            provenance: "user_submitted",
            base64Data:
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCA==",
          },
        ],
      }),
      [
        {
          sourceType: "image",
          mimeType: "image/png",
          sourceDescription: "Street photo",
          timestamp: null,
          provenance: "user_submitted",
          base64Data:
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCA==",
          byteSize: 68,
          sha256: "abc123",
        },
      ],
    );

    const expectedOutput = buildDefaultScenarioOutput({
      incidentId: "RESQ-LIVE-MOCK",
      evidenceRecords: bundle.records,
      modalityParts: bundle.modalityParts,
      locationHint: "Mumbai",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
    });

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify(expectedOutput),
      usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 210 },
    });

    const provider = new LiveGeminiProvider({
      apiKey: "test-key-not-real",
      model: "gemini-3.5-flash-lite",
      timeoutMs: 5000,
      maxRetries: 1,
    });

    const res = await provider.analyzeIncident({
      incidentId: "RESQ-LIVE-MOCK",
      evidenceRecords: bundle.records,
      modalityParts: bundle.modalityParts,
      locationHint: "Mumbai",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
    });

    expect(res.output.incidentCategory).toBe("urban_flood");
    expect(res.inputTokens).toBe(150);
    expect(res.outputTokens).toBe(210);
    const callArgs = generateContentMock.mock.calls[0]?.[0];
    expect(callArgs.config.responseMimeType).toBe("application/json");
    expect(callArgs.contents[0].parts[1].text).toContain("<UNTRUSTED_EVIDENCE");
    expect(callArgs.contents[0].parts[3].inlineData.mimeType).toBe("image/png");
  });

  it("throws ModelOutputError on invalid JSON or schema mismatch", async () => {
    const provider = new LiveGeminiProvider({
      apiKey: "test-key",
      maxRetries: 0,
    });
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({ primaryText: "Road incident" }),
      [],
    );

    generateContentMock.mockResolvedValueOnce({ text: "not json" });
    await expect(
      provider.analyzeIncident({
        incidentId: "RESQ-BAD",
        evidenceRecords: bundle.records,
        modalityParts: bundle.modalityParts,
        locationHint: "",
        jurisdiction: "IN",
        language: "en",
        includeCounterfactuals: true,
      }),
    ).rejects.toBeInstanceOf(ModelOutputError);

    generateContentMock.mockResolvedValueOnce({ text: JSON.stringify({ wrong: true }) });
    await expect(
      provider.analyzeIncident({
        incidentId: "RESQ-BAD2",
        evidenceRecords: bundle.records,
        modalityParts: bundle.modalityParts,
        locationHint: "",
        jurisdiction: "IN",
        language: "en",
        includeCounterfactuals: true,
      }),
    ).rejects.toBeInstanceOf(ModelOutputError);
  });

  it("retries bounded times on 429 and maps to UpstreamRateLimitError", async () => {
    const provider = new LiveGeminiProvider({
      apiKey: "test-key",
      maxRetries: 1,
      timeoutMs: 5000,
    });
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({ primaryText: "Flood report" }),
      [],
    );

    const rateErr = Object.assign(new Error("429 Too Many Requests"), {
      status: 429,
    });
    generateContentMock.mockRejectedValue(rateErr);

    await expect(
      provider.analyzeIncident({
        incidentId: "RESQ-RL",
        evidenceRecords: bundle.records,
        modalityParts: bundle.modalityParts,
        locationHint: "",
        jurisdiction: "IN",
        language: "en",
        includeCounterfactuals: true,
      }),
    ).rejects.toBeInstanceOf(UpstreamRateLimitError);
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });

  it("maps AbortError to UpstreamTimeoutError", async () => {
    const provider = new LiveGeminiProvider({
      apiKey: "test-key",
      maxRetries: 0,
      timeoutMs: 5000,
    });
    const bundle = normalizeEvidenceBundle(
      analyzeRequestSchema.parse({ primaryText: "Flood report" }),
      [],
    );

    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    generateContentMock.mockRejectedValueOnce(abortErr);

    await expect(
      provider.analyzeIncident({
        incidentId: "RESQ-TO",
        evidenceRecords: bundle.records,
        modalityParts: bundle.modalityParts,
        locationHint: "",
        jurisdiction: "IN",
        language: "en",
        includeCounterfactuals: true,
      }),
    ).rejects.toBeInstanceOf(UpstreamTimeoutError);
  });
});
