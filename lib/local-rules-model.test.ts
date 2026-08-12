import { describe, expect, it } from "vitest";
import { analyzeWithBundledRulesModel } from "@/lib/local-rules-model";

describe("bundled local rules model", () => {
  it("returns local-style analysis with 3 cards and triggers", () => {
    const result = analyzeWithBundledRulesModel(
      "Share immediately! Emergency bank shutdown today. Forward now!",
      "en",
    );
    expect(result.socratic_cards).toHaveLength(3);
    expect(result.manipulation_triggers.length).toBeGreaterThanOrEqual(2);
    expect(result.urgency_score).toBeGreaterThan(40);
    expect(result.audio_explainer_script.length).toBeGreaterThan(10);
  });

  it("supports Urdu transcripts", () => {
    const result = analyzeWithBundledRulesModel(
      "فوری طور پر شیئر کریں۔ بینک آج بند ہو رہا ہے۔",
      "ur",
    );
    expect(result.language).toBe("ur");
    expect(result.socratic_cards).toHaveLength(3);
  });
});
