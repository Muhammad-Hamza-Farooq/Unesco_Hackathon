import { desc, eq } from "drizzle-orm";
import type { AnalysisHistoryRecord, AnalysisResult } from "@/types/vora";
import { getDb, schema } from "@/lib/db";
import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname } from "path";

function rowToRecord(row: typeof schema.analysisHistory.$inferSelect): AnalysisHistoryRecord {
  return {
    id: row.id,
    urgencyScore: row.urgencyScore,
    manipulationTriggers: JSON.parse(row.manipulationTriggers) as string[],
    socraticCards: JSON.parse(row.socraticCards) as AnalysisHistoryRecord["socraticCards"],
    audioExplainerScript: row.audioExplainerScript,
    language: row.language,
    source: row.source,
    transcript: row.transcript,
    status: row.status,
    queueId: row.queueId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function saveAnalysisResult(
  result: AnalysisResult,
  options?: { queueId?: string; status?: "pending" | "complete" },
): Promise<AnalysisHistoryRecord> {
  const db = getDb();
  const now = Date.now();
  const id = result.id ?? crypto.randomUUID();

  const record = {
    id,
    urgencyScore: result.urgency_score,
    manipulationTriggers: JSON.stringify(result.manipulation_triggers),
    socraticCards: JSON.stringify(result.socratic_cards),
    audioExplainerScript: result.audio_explainer_script,
    language: result.language,
    source: result.source,
    transcript: result.transcript ?? null,
    status: options?.status ?? "complete",
    queueId: options?.queueId ?? null,
    createdAt: result.createdAt ?? now,
    updatedAt: now,
  };

  await db.insert(schema.analysisHistory).values(record).onConflictDoUpdate({
    target: schema.analysisHistory.id,
    set: {
      urgencyScore: record.urgencyScore,
      manipulationTriggers: record.manipulationTriggers,
      socraticCards: record.socraticCards,
      audioExplainerScript: record.audioExplainerScript,
      language: record.language,
      source: record.source,
      transcript: record.transcript,
      status: record.status,
      queueId: record.queueId,
      updatedAt: now,
    },
  });

  return rowToRecord(record);
}

export async function upgradePendingAnalysis(
  queueId: string,
  result: AnalysisResult,
): Promise<AnalysisHistoryRecord | null> {
  const db = getDb();
  const existing = await db
    .select()
    .from(schema.analysisHistory)
    .where(eq(schema.analysisHistory.queueId, queueId))
    .limit(1);

  const now = Date.now();
  const id = existing[0]?.id ?? crypto.randomUUID();

  const record = {
    id,
    urgencyScore: result.urgency_score,
    manipulationTriggers: JSON.stringify(result.manipulation_triggers),
    socraticCards: JSON.stringify(result.socratic_cards),
    audioExplainerScript: result.audio_explainer_script,
    language: result.language,
    source: result.source,
    transcript: result.transcript ?? null,
    status: "complete" as const,
    queueId,
    createdAt: existing[0]?.createdAt ?? now,
    updatedAt: now,
  };

  if (existing[0]) {
    await db
      .update(schema.analysisHistory)
      .set(record)
      .where(eq(schema.analysisHistory.id, id));
  } else {
    await db.insert(schema.analysisHistory).values(record);
  }

  return rowToRecord(record);
}

export async function listAnalysisHistory(limit = 20): Promise<AnalysisHistoryRecord[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.analysisHistory)
    .orderBy(desc(schema.analysisHistory.createdAt))
    .limit(limit);

  return rows.map(rowToRecord);
}

export async function deleteAnalysisHistory(id: string): Promise<void> {
  const db = getDb();
  await db.delete(schema.analysisHistory).where(eq(schema.analysisHistory.id, id));
}

export async function clearAnalysisHistory(): Promise<void> {
  const db = getDb();
  await db.delete(schema.analysisHistory);
}

export async function ensureDatabase(): Promise<void> {
  const defaultPath = "./data/vora.db";
  const dbPath = process.env.DATABASE_URL?.replace("file:", "") ?? defaultPath;
  mkdirSync(dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS analysis_history (
      id TEXT PRIMARY KEY NOT NULL,
      urgency_score INTEGER NOT NULL,
      manipulation_triggers TEXT NOT NULL,
      socratic_cards TEXT NOT NULL,
      audio_explainer_script TEXT NOT NULL,
      language TEXT NOT NULL,
      source TEXT NOT NULL,
      transcript TEXT,
      status TEXT NOT NULL DEFAULT 'complete',
      queue_id TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);
  sqlite.close();
  getDb();
}
