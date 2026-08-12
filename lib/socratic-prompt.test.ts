import { describe, expect, it } from "vitest";
import { SOCRATIC_RESPONSE_SCHEMA } from "@/lib/socratic-prompt";

describe("socratic schema contract", () => {
  it("requires urgency_score, triggers, 3 cards, and explainer script", () => {
    expect(SOCRATIC_RESPONSE_SCHEMA.required).toEqual([
      "urgency_score",
      "manipulation_triggers",
      "socratic_cards",
      "audio_explainer_script",
    ]);
    expect(SOCRATIC_RESPONSE_SCHEMA.properties.socratic_cards.minItems).toBe(3);
    expect(SOCRATIC_RESPONSE_SCHEMA.properties.socratic_cards.maxItems).toBe(3);
    expect(SOCRATIC_RESPONSE_SCHEMA.properties.manipulation_triggers.minItems).toBe(2);
    expect(SOCRATIC_RESPONSE_SCHEMA.properties.manipulation_triggers.maxItems).toBe(3);
  });
});
