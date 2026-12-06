"use client";

import Link from "next/link";
import { Shield } from "lucide-react";
import type { UiCopy } from "@/lib/i18n";

interface AppHeaderProps {
  copy: UiCopy;
  activeRoute: "workspace" | "evaluation";
}

export function AppHeader({ copy, activeRoute }: AppHeaderProps) {
  return (
    <header className="border-b border-[#2a3952] bg-[#0e1522] px-4 py-3">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-red-500/70 bg-red-950/60 text-red-300">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                {copy.brandTitle}
              </h1>
              <span className="rounded border border-[#2a3952] bg-[#182336] px-2 py-0.5 text-[11px] font-semibold text-[#bcc8dc]">
                Decision-Support Prototype
              </span>
            </div>
            <p className="text-xs text-[#bcc8dc]">{copy.tagline}</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex items-center gap-2">
          <Link
            href="/"
            aria-current={activeRoute === "workspace" ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md px-3.5 py-2 text-sm font-semibold ${
              activeRoute === "workspace"
                ? "bg-blue-600 text-white"
                : "border border-[#2a3952] bg-[#182336] text-[#bcc8dc] hover:text-white"
            }`}
          >
            {copy.navWorkspace}
          </Link>
          <Link
            href="/evaluation"
            aria-current={activeRoute === "evaluation" ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md px-3.5 py-2 text-sm font-semibold ${
              activeRoute === "evaluation"
                ? "bg-blue-600 text-white"
                : "border border-[#2a3952] bg-[#182336] text-[#bcc8dc] hover:text-white"
            }`}
          >
            {copy.navEvaluation}
          </Link>
        </nav>
      </div>
    </header>
  );
}
