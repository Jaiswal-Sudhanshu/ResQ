"use client";

import Link from "next/link";
import { Shield } from "lucide-react";
import type { UiCopy } from "@/lib/i18n";

interface AppHeaderProps {
  copy: UiCopy;
  activeRoute: "workspace" | "evaluation";
  activeIncidentId?: string | null;
}

export function AppHeader({
  copy,
  activeRoute,
  activeIncidentId,
}: AppHeaderProps) {
  return (
    <header className="border-b border-[#22252e] bg-[#0c0d10] px-4 py-2.5 sm:px-6">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#313643] bg-[#16181e] text-[#f4f5f7]">
            <Shield className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="text-sm font-semibold tracking-tight text-[#f4f5f7]">
              {copy.brandTitle}
            </h1>
            <span className="text-xs text-[#a1a7b3]">{copy.tagline}</span>
            {activeIncidentId && (
              <span className="rounded border border-[#22252e] bg-[#16181e] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#a1a7b3]">
                {activeIncidentId}
              </span>
            )}
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex items-center gap-1.5">
          <Link
            href="/"
            aria-current={activeRoute === "workspace" ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
              activeRoute === "workspace"
                ? "border border-[#313643] bg-[#1c1f26] text-[#f4f5f7]"
                : "border border-transparent text-[#a1a7b3] hover:bg-[#16181e] hover:text-[#f4f5f7]"
            }`}
          >
            {copy.navWorkspace}
          </Link>
          <Link
            href="/evaluation"
            aria-current={activeRoute === "evaluation" ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
              activeRoute === "evaluation"
                ? "border border-[#313643] bg-[#1c1f26] text-[#f4f5f7]"
                : "border border-transparent text-[#a1a7b3] hover:bg-[#16181e] hover:text-[#f4f5f7]"
            }`}
          >
            {copy.navEvaluation}
          </Link>
        </nav>
      </div>
    </header>
  );
}
