import { describe, expect, it } from "vitest";
import { shouldUseLocalModel, ANALYSIS_FALLBACK_RULES } from "@/lib/fallback-rules";

describe("fallback rules", () => {
  it("defines the three-tier cascade", () => {
    expect(ANALYSIS_FALLBACK_RULES.preferCloudWhenOnline).toBe(true);
    expect(ANALYSIS_FALLBACK_RULES.useLocalWhenCloudFails).toBe(true);
    expect(ANALYSIS_FALLBACK_RULES.useHeuristicWhenLocalFails).toBe(true);
  });

  it("routes quota and network failures to local model", () => {
    expect(shouldUseLocalModel(new Error("429 Too Many Requests quota"))).toBe(true);
    expect(shouldUseLocalModel(new Error("fetch failed ENOTFOUND"))).toBe(true);
    expect(shouldUseLocalModel(new Error("503 Service Unavailable"))).toBe(true);
  });
});
