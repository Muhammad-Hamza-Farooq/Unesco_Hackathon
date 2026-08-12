import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ConnectivityBanner } from "@/components/ConnectivityBanner";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { OfflineFallbackCard } from "@/components/OfflineFallbackCard";

describe("feature UI components", () => {
  it("shows online and offline connectivity states", () => {
    const { rerender } = render(
      <ConnectivityBanner
        language="en"
        isChecking={false}
        effectiveOnline={true}
        simulateOffline={false}
        onSimulateOfflineChange={() => undefined}
      />,
    );
    expect(screen.getByText(/Online — full analysis available/i)).toBeInTheDocument();

    rerender(
      <ConnectivityBanner
        language="en"
        isChecking={false}
        effectiveOnline={false}
        simulateOffline={true}
        onSimulateOfflineChange={() => undefined}
      />,
    );
    expect(screen.getByText(/Offline — using local guidance/i)).toBeInTheDocument();
    cleanup();
  });

  it("switches language between English and Urdu only", () => {
    const onChange = vi.fn();
    render(<LanguageSwitch language="en" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Urdu/i }));
    expect(onChange).toHaveBeenCalledWith("ur");
    expect(screen.getAllByRole("button")).toHaveLength(2);
    cleanup();
  });

  it("labels offline results as heuristic and queued", () => {
    render(
      <OfflineFallbackCard
        language="en"
        isQueued
        analysis={{
          urgency_score: 70,
          manipulation_triggers: ["urgency pressure", "missing source"],
          socratic_cards: [
            { title: "A", question: "Q1?" },
            { title: "B", question: "Q2?" },
            { title: "C", question: "Q3?" },
          ],
          audio_explainer_script: "Pause.",
          language: "en",
          source: "offline_heuristic",
        }}
      />,
    );

    expect(screen.getByText(/Offline guidance \(heuristic only\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Queued — full analysis will run when back online/i),
    ).toBeInTheDocument();
    const text = document.body.textContent?.toLowerCase() ?? "";
    expect(text.includes("fake")).toBe(false);
    expect(text.includes("verified")).toBe(false);
    cleanup();
  });
});
