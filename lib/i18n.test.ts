import { describe, expect, it } from "vitest";
import { getDirection, t } from "@/lib/i18n";

describe("i18n", () => {
  it("returns English and Urdu chrome strings", () => {
    expect(t("en", "appTitle")).toBe("VORA-Global");
    expect(t("ur", "appTitle")).toBe("VORA-Global");
    expect(t("en", "elderGuardMode")).toContain("ElderGuard");
    expect(t("ur", "offline")).toBeTruthy();
  });

  it("uses rtl for Urdu and ltr for English", () => {
    expect(getDirection("ur")).toBe("rtl");
    expect(getDirection("en")).toBe("ltr");
  });

  it("never exposes banned verdict wording in chrome strings", () => {
    const banned = ["fake", "false", "verified", "real"];
    const keys = [
      "appSubtitle",
      "online",
      "offline",
      "offlineHeuristicLabel",
      "fullPipelineLabel",
      "queuedForAnalysis",
      "urgencyMeter",
    ] as const;

    for (const key of keys) {
      const en = t("en", key).toLowerCase();
      const ur = t("ur", key).toLowerCase();
      for (const word of banned) {
        expect(en.includes(word)).toBe(false);
        expect(ur.includes(word)).toBe(false);
      }
    }
  });
});
