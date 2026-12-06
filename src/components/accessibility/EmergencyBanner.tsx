"use client";

import { PhoneCall, ShieldAlert } from "lucide-react";
import type { UiCopy } from "@/lib/i18n";

interface EmergencyBannerProps {
  copy: UiCopy;
  jurisdiction: "IN" | "US" | "GLOBAL";
}

export function EmergencyBanner({ copy, jurisdiction }: EmergencyBannerProps) {
  const emergencyNumber = jurisdiction === "US" ? "911" : "112";

  return (
    <section
      aria-label={copy.emergencyPreBannerTitle}
      className="border-b border-red-800/70 bg-red-950/60 px-4 py-3 text-red-100"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-red-400"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-red-100">
              {copy.emergencyPreBannerTitle}
            </p>
            <p className="text-xs text-red-200">{copy.emergencyPreBannerText}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`tel:${emergencyNumber}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-red-400 bg-red-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-600"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>
              {copy.callEmergencyNow} ({emergencyNumber})
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}
