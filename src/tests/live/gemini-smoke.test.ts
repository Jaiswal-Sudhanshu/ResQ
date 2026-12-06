import { describe, expect, it } from "vitest";
import { analyzeRequestSchema } from "@/schemas/request.schema";
import { orchestrateIncidentAnalysis } from "@/services/action.service";
import { LiveGeminiProvider } from "@/services/gemini.service";

const shouldRunLive =
  process.env.RUN_LIVE_GEMINI_SMOKE === "1" &&
  Boolean(process.env.GEMINI_API_KEY?.trim());

describe.skipIf(!shouldRunLive)("Live Gemini API smoke test (opt-in)", () => {
  it(
    "calls real Gemini API with structured schema output and verification",
    async () => {
      const provider = new LiveGeminiProvider();
      const input = analyzeRequestSchema.parse({
        primaryText:
          "Synthetic smoke drill: Water entering ground-floor apartment near Kurla station, elderly resident cannot climb stairs.",
        locationHint: "Kurla West, Mumbai",
        jurisdiction: "IN",
        isSyntheticDemo: true,
      });

      const result = await orchestrateIncidentAnalysis(input, [], provider);
      expect(result.metadata.provider).toBe("google-genai");
      expect(result.claims.length).toBeGreaterThan(0);
      expect(result.immediateActions.length).toBeGreaterThan(0);
      expect(result.verification.totalClaims).toBe(result.claims.length);
    },
    35_000,
  );
});
