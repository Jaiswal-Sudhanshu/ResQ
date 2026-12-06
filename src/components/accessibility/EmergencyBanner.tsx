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
      className="border-b border-[#4c1d24] bg-[#170c0f] px-4 py-2 text-[#f8d7da] sm:px-6"
    >
      <div className="mx-auto flex max-w-[1400px] flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <ShieldAlert
            className="h-4 w-4 shrink-0 text-[#e5484d]"
            aria-hidden="true"
          />
          <p className="text-xs leading-snug text-[#f5c2c7]">
            <strong className="font-semibold text-[#fce8ea]">
              {copy.emergencyPreBannerTitle}:
            </strong>{" "}
            {copy.emergencyPreBannerText}
          </p>
        </div>
        <a
          href={`tel:${emergencyNumber}`}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-[#8c2d38] bg-[#b91c1c] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#dc2626]"
        >
          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {copy.callEmergencyNow} ({emergencyNumber})
          </span>
        </a>
      </div>
    </section>
  );
}
