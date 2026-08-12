import { describe, expect, it } from "vitest";
import {
  buildOfflineAnalysis,
  computeOfflineUrgencyScore,
  pickCachedTemplate,
} from "@/lib/offline-heuristic";

describe("offline-heuristic", () => {
  it("scores high urgency for panic phrases in English", () => {
    const score = computeOfflineUrgencyScore(
      "Share immediately! Emergency bank shutdown today. Forward now!",
      "en",
    );
    expect(score).toBeGreaterThan(40);
  });

  it("scores urgency for Urdu panic phrases", () => {
    const score = computeOfflineUrgencyScore("فوری طور پر شیئر کریں۔ بینک بند ہو رہا ہے۔", "ur");
    expect(score).toBeGreaterThan(20);
  });

  it("builds offline analysis with exactly 3 socratic cards", () => {
    const result = buildOfflineAnalysis("Share immediately emergency shutdown", "en");
    expect(result.source).toBe("offline_heuristic");
    expect(result.socratic_cards).toHaveLength(3);
    expect(result.manipulation_triggers.length).toBeGreaterThanOrEqual(2);
    expect(result.urgency_score).toBeGreaterThanOrEqual(0);
    expect(result.urgency_score).toBeLessThanOrEqual(100);
  });

  it("selects language-specific cached templates", () => {
    const urTemplate = pickCachedTemplate(80, "ur");
    const enTemplate = pickCachedTemplate(80, "en");
    expect(urTemplate.id.endsWith("ur")).toBe(true);
    expect(enTemplate.id.endsWith("en")).toBe(true);
  });
});
