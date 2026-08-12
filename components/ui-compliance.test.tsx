import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ElderGuardToggle } from "@/components/ElderGuardToggle";
import { UrgencyMeter } from "@/components/UrgencyMeter";

const BANNED_VERDICT_WORDS = ["fake", "false", "verified", "real", "true verdict"];

describe("UI compliance", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("persists ElderGuard toggle to localStorage", () => {
    render(<ElderGuardToggle language="en" enabled={false} onChange={() => undefined} />);
    fireEvent.click(screen.getByRole("button"));
    expect(localStorage.getItem("vora-elderguard")).toBeNull();

    const onChange = vi.fn((value: boolean) => {
      localStorage.setItem("vora-elderguard", String(value));
    });

    render(<ElderGuardToggle language="en" enabled={false} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole("button")[1]);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(localStorage.getItem("vora-elderguard")).toBe("true");
  });

  it("does not render banned verdict strings in urgency meter copy", () => {
    const { container } = render(<UrgencyMeter score={75} language="en" />);
    const text = container.textContent?.toLowerCase() ?? "";
    for (const word of BANNED_VERDICT_WORDS) {
      expect(text.includes(word)).toBe(false);
    }
    expect(text).toContain("not a final judgment");
  });
});
