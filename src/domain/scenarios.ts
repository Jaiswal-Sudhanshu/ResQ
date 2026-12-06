import type { AnalyzeRequestInput } from "@/schemas/request.schema";

export interface DemoScenario {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  payload: AnalyzeRequestInput;
}

/**
 * Synthetic 1x1 dark-blue PNG (valid PNG magic bytes) used strictly as a
 * placeholder image attachment when demonstrating multimodal image intake.
 */
const SYNTHETIC_DEMO_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkWPjfDwAEfQHzbpFsPDAAAAAElFTkSuQmCA==";

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "urban-flood",
    title: "Urban Flood & Mobility Vulnerability",
    shortLabel: "Urban Flood",
    description:
      "Rising ground-floor floodwater with an elderly mobility-impaired parent, weather alert, and traffic blockages.",
    payload: {
      primaryText:
        "Water entered our ground floor apartment near Kurla West station lane, already knee-deep and rising fast. My 74-year-old mother uses a walker and cannot climb stairs alone. Neighbour shouted that an electric pole outside is sparking in the rain. Phone battery at 18%.",
      weatherContext:
        "SYNTHETIC WEATHER BULLETIN: Red alert heavy rainfall warning (115mm/3h expected) for Mumbai suburban low-lying wards; high tide at 17:40 IST.",
      trafficContext:
        "SYNTHETIC TRAFFIC FEED: LBS Marg underpass waterlogged (4 ft); Sion-Dharavi link slow.",
      newsContext: "",
      medicalHistoryContext:
        "Mother (74F): osteoarthritis (uses walker), mild hypertension, takes daily amlodipine 5mg.",
      locationHint: "Kurla West, near railway station lane, Mumbai",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
      isSyntheticDemo: true,
      attachments: [
        {
          sourceType: "image",
          mimeType: "image/png",
          sourceDescription: "Synthetic demo floodwater street marker photo",
          timestamp: new Date().toISOString(),
          provenance: "synthetic_demo",
          base64Data: SYNTHETIC_DEMO_PNG_BASE64,
        },
      ],
    },
  },
  {
    id: "medical-emergency",
    title: "Acute Symptoms + Messy Medical History",
    shortLabel: "Medical Triage",
    description:
      "Separates acute chest/dizziness symptoms from pasted past medical history and escalates safely without diagnosing.",
    payload: {
      primaryText:
        "My father (62) just sat down sweating heavily and says his chest feels tight and heavy for the last 12 minutes, also feeling dizzy and tingling in left arm. We are at home in Indiranagar 12th Main, Bengaluru. Should we wait for our family doctor or call an ambulance?",
      weatherContext: "",
      trafficContext:
        "SYNTHETIC TRAFFIC: 100 Feet Road Indiranagar congested; side lanes open.",
      newsContext: "",
      medicalHistoryContext:
        "SYNTHETIC DISCHARGE NOTE (2024-08-11): Type 2 Diabetes (Metformin 500mg), Hypertension (Telmisartan 40mg), documented Penicillin allergy, prior mild gastritis (2023).",
      locationHint: "Indiranagar 12th Main, Bengaluru",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
      isSyntheticDemo: true,
      attachments: [],
    },
  },
  {
    id: "road-accident",
    title: "Road Accident Scene Triage",
    shortLabel: "Road Accident",
    description:
      "Multi-vehicle collision with unclear exact landmark, fuel odor concern, and injured rider.",
    payload: {
      primaryText:
        "Just witnessed a two-wheeler hit a delivery van right after the outer ring road flyover turn, maybe 300m before the toll gate. Rider is awake on the asphalt holding his shoulder and bleeding from forearm. Smell of petrol near the fallen bike and fast traffic coming around the curve.",
      weatherContext: "Light drizzle, wet asphalt visibility reduced.",
      trafficContext:
        "Outer Ring Road eastbound right lane slowing rapidly behind flyover curve.",
      newsContext: "",
      medicalHistoryContext: "",
      locationHint: "Outer Ring Road flyover, ~300m before toll gate",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
      isSyntheticDemo: true,
      attachments: [],
    },
  },
  {
    id: "conflicting-reports",
    title: "Conflicting Disaster & Bridge Closure Reports",
    shortLabel: "Conflicting Reports",
    description:
      "Contradictory traffic and news reports on bridge safety plus a stale weather bulletin.",
    payload: {
      primaryText:
        "We need to evacuate two diabetic elders across the Riverfront Old Bridge to reach the district hospital before dark. One traffic app says the bridge is clear, while a local news post says pillars shifted. Need to know whether to cross or hold.",
      weatherContext:
        "SYNTHETIC BULLETIN (older): Heavy river catchment inflow advisory issued 36 hours ago.",
      trafficContext:
        "TRAFFIC FEED: Riverfront Old Bridge marked OPEN with green flow (last automated update 2 hours ago).",
      newsContext:
        "BREAKING LOCAL NEWS CLIP: Municipal engineer advised closing Riverfront Old Bridge immediately after visible pier crack; police barricades reportedly moving into place.",
      medicalHistoryContext:
        "Two elderly passengers: insulin-dependent diabetes, need cold-chain insulin supply within 4 hours.",
      locationHint: "Riverfront Old Bridge approach road",
      jurisdiction: "IN",
      language: "en",
      includeCounterfactuals: true,
      isSyntheticDemo: true,
      attachments: [
        {
          sourceType: "weather",
          mimeType: "text/plain",
          sourceDescription: "Archived river catchment bulletin",
          timestamp: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString(),
          provenance: "synthetic_demo",
          textContent:
            "River gauge upstream rose 1.8m above warning level 36 hours ago; current gauge reading not attached.",
        },
      ],
    },
  },
];
