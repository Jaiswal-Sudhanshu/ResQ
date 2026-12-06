import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import {
  ConfigurationError,
  ModelOutputError,
  UpstreamRateLimitError,
  UpstreamTimeoutError,
} from "@/lib/errors";
import { SlidingWindowRateLimiter } from "@/lib/security";
import {
  createAnalyzePostHandler,
  createReassessPostHandler,
} from "@/services/api-handlers";
import { MockIncidentProvider } from "@/tests/fixtures/mock-provider";

const VALID_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCA==";

function makeJsonRequest(body: unknown, url = "http://localhost/api/analyze") {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.10",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("API routes integration", () => {
  it("POST /api/analyze succeeds with multimodal text + valid PNG", async () => {
    const provider = new MockIncidentProvider();
    const handler = createAnalyzePostHandler({
      provider,
      rateLimiter: new SlidingWindowRateLimiter(50, 60_000),
    });

    const response = await handler(
      makeJsonRequest({
        primaryText: "Knee-deep floodwater entering ground floor flat near Kurla West.",
        locationHint: "Kurla West",
        jurisdiction: "IN",
        attachments: [
          {
            sourceType: "image",
            mimeType: "image/png",
            sourceDescription: "Flood level photo",
            provenance: "user_submitted",
            base64Data: VALID_PNG_BASE64,
          },
        ],
      }),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.incidentCategory).toBe("urban_flood");
    expect(data.urgency).toBe("CRITICAL");
    expect(data.evidenceRecords).toHaveLength(2);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]?.modalityParts[1]?.base64Data).toBe(VALID_PNG_BASE64);
  });

  it("rejects malformed JSON and empty evidence payloads with 400", async () => {
    const handler = createAnalyzePostHandler({
      provider: new MockIncidentProvider(),
      rateLimiter: new SlidingWindowRateLimiter(50, 60_000),
    });

    const badJsonRes = await handler(makeJsonRequest("{not valid json"));
    expect(badJsonRes.status).toBe(400);

    const emptyRes = await handler(makeJsonRequest({ primaryText: "" }));
    expect(emptyRes.status).toBe(400);
  });

  it("rejects unsupported MIME types with 415 and oversized files with 413", async () => {
    const handler = createAnalyzePostHandler({
      provider: new MockIncidentProvider(),
      rateLimiter: new SlidingWindowRateLimiter(50, 60_000),
    });

    const badMimeRes = await handler(
      makeJsonRequest({
        primaryText: "Check attachment",
        attachments: [
          {
            sourceType: "text",
            mimeType: "application/x-executable",
            sourceDescription: "payload.exe",
            provenance: "user_submitted",
            base64Data: Buffer.from("MZ90").toString("base64"),
          },
        ],
      }),
    );
    expect(badMimeRes.status).toBe(415);

    const hugeBase64 = Buffer.alloc(4 * 1024 * 1024 + 20, 0x41).toString("base64");
    const bigRes = await handler(
      makeJsonRequest({
        primaryText: "Check attachment",
        attachments: [
          {
            sourceType: "text",
            mimeType: "text/plain",
            sourceDescription: "huge.txt",
            provenance: "user_submitted",
            base64Data: hugeBase64,
          },
        ],
      }),
    );
    expect(bigRes.status).toBe(413);
  });

  it("maps missing Gemini config (503), timeout (504), rate limit (429), and malformed output (502)", async () => {
    const limiter = new SlidingWindowRateLimiter(50, 60_000);

    const missingCfg = createAnalyzePostHandler({
      rateLimiter: limiter,
      provider: new MockIncidentProvider(() => {
        throw new ConfigurationError();
      }),
    });
    expect((await missingCfg(makeJsonRequest({ primaryText: "help" }))).status).toBe(503);

    const timeoutHandler = createAnalyzePostHandler({
      rateLimiter: limiter,
      provider: new MockIncidentProvider(() => {
        throw new UpstreamTimeoutError();
      }),
    });
    expect((await timeoutHandler(makeJsonRequest({ primaryText: "help" }))).status).toBe(504);

    const rateLimitHandler = createAnalyzePostHandler({
      rateLimiter: limiter,
      provider: new MockIncidentProvider(() => {
        throw new UpstreamRateLimitError();
      }),
    });
    expect((await rateLimitHandler(makeJsonRequest({ primaryText: "help" }))).status).toBe(429);

    const badModelHandler = createAnalyzePostHandler({
      rateLimiter: limiter,
      provider: new MockIncidentProvider(() => {
        throw new ModelOutputError();
      }),
    });
    expect((await badModelHandler(makeJsonRequest({ primaryText: "help" }))).status).toBe(502);
  });

  it("POST /api/reassess preserves incidentId and includes operator clarification", async () => {
    const provider = new MockIncidentProvider();
    const handler = createReassessPostHandler({
      provider,
      rateLimiter: new SlidingWindowRateLimiter(50, 60_000),
    });

    const response = await handler(
      makeJsonRequest(
        {
          primaryText: "Initial flood report",
          previousIncidentId: "RESQ-12345678",
          previousSummary: "Water rising indoors",
          completedActionIds: ["ACT-01"],
          clarificationNotes: "Utility confirmed power shut off on our block.",
        },
        "http://localhost/api/reassess",
      ),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.incidentId).toBe("RESQ-12345678");
    expect(data.situationSummary).toContain("Utility confirmed power shut off");
  });

  it("GET /api/health never exposes GEMINI_API_KEY", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const bodyText = await res.text();
    const parsed = JSON.parse(bodyText);
    expect(parsed.status).toBe("ok");
    expect(typeof parsed.geminiConfigured).toBe("boolean");
    expect(bodyText).not.toMatch(/AIza/);
    expect(parsed).not.toHaveProperty("geminiApiKey");
  });
});
