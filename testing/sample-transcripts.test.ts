import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { computeOfflineUrgencyScore, buildOfflineAnalysis } from "@/lib/offline-heuristic";
import { analyzeWithBundledRulesModel } from "@/lib/local-rules-model";

const root = join(process.cwd(), "testing", "transcripts");

function load(name: string) {
  return readFileSync(join(root, name), "utf8").trim();
}

describe("testing sample transcripts", () => {
  it("scores suspicious English higher than benign English", () => {
    const suspicious = computeOfflineUrgencyScore(load("suspicious-en-atm-panic.txt"), "en");
    const benign = computeOfflineUrgencyScore(load("benign-en-library-reminder.txt"), "en");
    expect(suspicious).toBeGreaterThan(benign);
    expect(suspicious).toBeGreaterThanOrEqual(40);
  });

  it("scores suspicious Urdu higher than benign Urdu", () => {
    const suspicious = computeOfflineUrgencyScore(load("suspicious-ur-atm-panic.txt"), "ur");
    const benign = computeOfflineUrgencyScore(load("benign-ur-community-reminder.txt"), "ur");
    expect(suspicious).toBeGreaterThan(benign);
  });

  it("builds valid analysis shapes for all sample transcripts", () => {
    const samples: Array<{ file: string; language: "en" | "ur" }> = [
      { file: "suspicious-en-atm-panic.txt", language: "en" },
      { file: "benign-en-library-reminder.txt", language: "en" },
      { file: "suspicious-ur-atm-panic.txt", language: "ur" },
      { file: "benign-ur-community-reminder.txt", language: "ur" },
    ];

    for (const sample of samples) {
      const text = load(sample.file);
      const offline = buildOfflineAnalysis(text, sample.language);
      const local = analyzeWithBundledRulesModel(text, sample.language);
      expect(offline.socratic_cards).toHaveLength(3);
      expect(local.socratic_cards).toHaveLength(3);
      expect(offline.manipulation_triggers.length).toBeGreaterThanOrEqual(2);
      expect(local.manipulation_triggers.length).toBeGreaterThanOrEqual(2);
    }
  });
});
