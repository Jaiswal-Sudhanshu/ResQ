"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { IncidentAction } from "@/domain/action";

interface AuthorizationDialogProps {
  action: IncidentAction | null;
  onConfirm: (actionId: string) => void;
  onClose: () => void;
}

export function AuthorizationDialog({
  action,
  onConfirm,
  onClose,
}: AuthorizationDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!action) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [action, onClose]);

  if (!action) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        aria-describedby="auth-dialog-desc"
        className="w-full max-w-lg rounded-lg border border-[#313643] bg-[#101216] p-5 text-[#f4f5f7] shadow-[0_24px_64px_rgba(0,0,0,0.65)]"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#22252e] pb-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-[#f0a020]"
              aria-hidden="true"
            />
            <h2 id="auth-dialog-title" className="text-sm font-semibold">
              Human Authorization Required ·{" "}
              <span className="font-mono text-[#a1a7b3]">{action.actionId}</span>
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close authorization dialog"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[#22252e] bg-[#16181e] text-[#a1a7b3] transition-colors hover:bg-[#1c1f26] hover:text-[#f4f5f7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p id="auth-dialog-desc" className="mt-3 text-xs leading-relaxed text-[#a1a7b3]">
          Confirm that you have reviewed preconditions and safety warnings before
          authorizing this action. RESQ does not contact external responders
          automatically.
        </p>

        <div className="mt-4 divide-y divide-[#22252e] rounded-md border border-[#22252e] bg-[#0c0d10] text-xs">
          <div className="p-3.5">
            <p className="font-semibold text-[#f4f5f7]">{action.description}</p>
            <p className="mt-1 text-[#a1a7b3]">{action.rationale}</p>
          </div>

          <div className="p-3.5">
            <p className="font-semibold text-[#f0a020]">Preconditions</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#a1a7b3]">
              {action.preconditions.length > 0 ? (
                action.preconditions.map((pre) => <li key={pre}>{pre}</li>)
              ) : (
                <li>Confirm current ground safety before acting.</li>
              )}
            </ul>
          </div>

          <div className="p-3.5">
            <p className="font-semibold text-[#e5484d]">Safety Considerations</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[#a1a7b3]">
              {action.safetyConsiderations.length > 0 ? (
                action.safetyConsiderations.map((safe) => (
                  <li key={safe}>{safe}</li>
                ))
              ) : (
                <li>Verify no secondary hazards exist before proceeding.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-[#22252e] bg-[#16181e] px-3.5 py-2 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-[#1c1f26]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(action.actionId)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#30a46c] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2a915f]"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Authorize &amp; Mark Handed Off</span>
          </button>
        </div>
      </div>
    </div>
  );
}
