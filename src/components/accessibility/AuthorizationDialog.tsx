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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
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
        className="w-full max-w-lg rounded-lg border border-[#3a4d6d] bg-[#121a28] p-6 text-[#f3f6fc] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-amber-400"
              aria-hidden="true"
            />
            <h2 id="auth-dialog-title" className="text-lg font-bold">
              Human Authorization Required ({action.actionId})
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close authorization dialog"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[#2a3952] bg-[#182336] text-[#bcc8dc] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p id="auth-dialog-desc" className="mt-3 text-sm text-[#bcc8dc]">
          Confirm that you have reviewed the preconditions and safety
          considerations before marking this action as authorized or completed.
          RESQ does not contact external services automatically.
        </p>

        <div className="mt-4 rounded-md border border-[#2a3952] bg-[#0b111b] p-4 text-sm">
          <p className="font-semibold text-white">{action.description}</p>
          <p className="mt-1 text-xs text-[#bcc8dc]">{action.rationale}</p>

          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">
              Preconditions
            </p>
            <ul className="mt-1 list-disc pl-5 text-xs text-[#bcc8dc]">
              {action.preconditions.length > 0 ? (
                action.preconditions.map((pre) => <li key={pre}>{pre}</li>)
              ) : (
                <li>Confirm current ground safety before acting.</li>
              )}
            </ul>
          </div>

          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-red-300">
              Safety Considerations
            </p>
            <ul className="mt-1 list-disc pl-5 text-xs text-[#bcc8dc]">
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

        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-[#2a3952] bg-[#182336] px-4 py-2 text-sm font-medium text-[#f3f6fc] hover:bg-[#22314a]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(action.actionId)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Authorize &amp; Mark Handed Off</span>
          </button>
        </div>
      </div>
    </div>
  );
}
