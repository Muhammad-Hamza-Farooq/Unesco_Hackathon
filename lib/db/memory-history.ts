import type { AnalysisHistoryRecord, AnalysisResult } from "@/types/vora";

/** Ephemeral history for Vercel serverless (no SQLite filesystem). */
const store = new Map<string, AnalysisHistoryRecord>();

function fromResult(
  result: AnalysisResult,
  options?: { queueId?: string; status?: "pending" | "complete"; id?: string; createdAt?: number },
): AnalysisHistoryRecord {
  const now = Date.now();
  return {
    id: options?.id ?? result.id ?? crypto.randomUUID(),
    urgencyScore: result.urgency_score,
    manipulationTriggers: result.manipulation_triggers,
    socraticCards: result.socratic_cards,
    audioExplainerScript: result.audio_explainer_script,
    language: result.language,
    source: result.source,
    transcript: result.transcript ?? null,
    status: options?.status ?? "complete",
    queueId: options?.queueId ?? null,
    createdAt: options?.createdAt ?? result.createdAt ?? now,
    updatedAt: now,
  };
}

export async function saveAnalysisResult(
  result: AnalysisResult,
  options?: { queueId?: string; status?: "pending" | "complete" },
): Promise<AnalysisHistoryRecord> {
  const record = fromResult(result, options);
  store.set(record.id, record);
  return record;
}

export async function upgradePendingAnalysis(
  queueId: string,
  result: AnalysisResult,
): Promise<AnalysisHistoryRecord | null> {
  const existing = [...store.values()].find((r) => r.queueId === queueId);
  const record = fromResult(result, {
    queueId,
    status: "complete",
    id: existing?.id,
    createdAt: existing?.createdAt,
  });
  store.set(record.id, record);
  return record;
}

export async function listAnalysisHistory(limit = 20): Promise<AnalysisHistoryRecord[]> {
  return [...store.values()]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}

export async function deleteAnalysisHistory(id: string): Promise<void> {
  store.delete(id);
}

export async function clearAnalysisHistory(): Promise<void> {
  store.clear();
}

export async function ensureDatabase(): Promise<void> {
  // no-op for memory backend
}
