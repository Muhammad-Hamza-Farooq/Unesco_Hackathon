import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, rmSync } from "fs";
import { resolve } from "path";

const testDbPath = resolve("./data/vora-test.db");

describe("sqlite analysis history", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = `file:${testDbPath}`;
    mkdirSync(resolve("./data"), { recursive: true });
  });

  afterAll(() => {
    try {
      rmSync(testDbPath, { force: true });
      rmSync(`${testDbPath}-journal`, { force: true });
      rmSync(`${testDbPath}-wal`, { force: true });
      rmSync(`${testDbPath}-shm`, { force: true });
    } catch {
      // ignore cleanup errors on Windows file locks
    }
  });

  it("saves pending heuristic and upgrades to full analysis", async () => {
    const { resetDbForTests } = await import("@/lib/db");
    resetDbForTests();
    const history = await import("@/lib/db/history");
    await history.ensureDatabase();

    const pending = await history.saveAnalysisResult(
      {
        urgency_score: 72,
        manipulation_triggers: ["urgency pressure", "missing source"],
        socratic_cards: [
          { title: "A", question: "Q1?" },
          { title: "B", question: "Q2?" },
          { title: "C", question: "Q3?" },
        ],
        audio_explainer_script: "Pause and verify.",
        language: "en",
        source: "offline_heuristic",
        transcript: "Share immediately",
      },
      { queueId: "queue-1", status: "pending" },
    );

    expect(pending.status).toBe("pending");
    expect(pending.source).toBe("offline_heuristic");
    expect(pending.queueId).toBe("queue-1");

    const upgraded = await history.upgradePendingAnalysis("queue-1", {
      urgency_score: 81,
      manipulation_triggers: ["urgency pressure", "missing source", "panic loop"],
      socratic_cards: [
        { title: "Emotion", question: "What emotion?" },
        { title: "Source", question: "Where is the source?" },
        { title: "Context", question: "What sounds odd?" },
      ],
      audio_explainer_script: "Ask three questions before sharing.",
      language: "en",
      source: "full_pipeline",
      transcript: "Share immediately. The bank is shutting down.",
    });

    expect(upgraded?.status).toBe("complete");
    expect(upgraded?.source).toBe("full_pipeline");
    expect(upgraded?.urgencyScore).toBe(81);
    expect(upgraded?.socraticCards).toHaveLength(3);

    const listed = await history.listAnalysisHistory(10);
    expect(listed.some((row) => row.queueId === "queue-1" && row.status === "complete")).toBe(
      true,
    );
  });
});
