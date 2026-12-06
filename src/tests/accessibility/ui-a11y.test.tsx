import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AuthorizationDialog } from "@/components/accessibility/AuthorizationDialog";
import { ActionCenterPanel } from "@/components/actions/ActionCenterPanel";
import { IncidentIntelligencePanel } from "@/components/incident/IncidentIntelligencePanel";
import { getUiCopy } from "@/lib/i18n";
import { DEMO_SCENARIOS } from "@/domain/scenarios";
import { orchestrateIncidentAnalysis } from "@/services/action.service";
import { MockIncidentProvider } from "@/tests/fixtures/mock-provider";
import HomePage from "@/app/page";
import EvaluationPage from "@/app/evaluation/page";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Accessibility & WCAG 2.2 AA compliance", () => {
  it("HomePage renders semantic landmarks, skip link, pre-AI emergency dialer, and passes axe-core", async () => {
    const { container } = render(<HomePage />);

    expect(
      screen.getByRole("link", { name: /skip to main content/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /primary/i })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /call emergency \(112\)/i }),
    ).toHaveAttribute("href", "tel:112");

    expect(
      screen.getByLabelText(/describe the situation/i),
    ).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it("announces validation errors via role=alert on empty submit", async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    await user.click(
      screen.getByRole("button", { name: /analyze & generate action plan/i }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/at least one piece of evidence/i);
  });

  it("AuthorizationDialog supports Escape-to-close and focus restoration", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    const trigger = document.createElement("button");
    trigger.textContent = "Trigger";
    document.body.appendChild(trigger);
    trigger.focus();

    const { unmount } = render(
      <AuthorizationDialog
        action={{
          actionId: "ACT-01",
          priority: "P0_IMMEDIATE",
          description: "Call 112 for flood rescue",
          rationale: "Elderly resident mobility constraint",
          supportingEvidenceIds: ["EV-01"],
          preconditions: ["Caller is in dry area"],
          safetyConsiderations: ["Avoid energized water"],
          authorizationRequirement: "emergency_services_handoff",
          requiresHumanAuthorization: true,
        }}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
    trigger.remove();
  });

  it("IncidentIntelligencePanel and ActionCenterPanel pass axe-core with zero violations", async () => {
    const scenario = DEMO_SCENARIOS[0]!;
    const analysis = await orchestrateIncidentAnalysis(
      scenario.payload,
      [],
      new MockIncidentProvider(),
    );
    const copy = getUiCopy("en");

    const { container } = render(
      <main>
        <IncidentIntelligencePanel copy={copy} analysis={analysis} />
        <ActionCenterPanel
          copy={copy}
          analysis={analysis}
          completedActionIds={[]}
          onAuthorizeAction={() => {}}
          isReassessing={false}
          onReassess={() => {}}
        />
      </main>,
    );

    expect(screen.getByText(/CRITICAL URGENCY/i)).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it("EvaluationPage renders health status safely and passes axe-core", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: "ok",
          geminiConfigured: true,
          model: "gemini-3.5-flash-lite",
          timeoutMs: 25000,
          maxRetries: 2,
          timestamp: "2026-12-06T12:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const { container } = render(<EvaluationPage />);
    expect(
      await screen.findByText(/Configured \(Server-only\)/i),
    ).toBeInTheDocument();
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
