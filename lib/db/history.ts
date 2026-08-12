import type { AnalysisHistoryRecord, AnalysisResult } from "@/types/vora";

function useMemoryDb() {
  return (
    process.env.VERCEL === "1" ||
    process.env.USE_MEMORY_DB === "true" ||
    process.env.DATABASE_URL === "memory"
  );
}

type HistoryApi = {
  saveAnalysisResult: (
    result: AnalysisResult,
    options?: { queueId?: string; status?: "pending" | "complete" },
  ) => Promise<AnalysisHistoryRecord>;
  upgradePendingAnalysis: (
    queueId: string,
    result: AnalysisResult,
  ) => Promise<AnalysisHistoryRecord | null>;
  listAnalysisHistory: (limit?: number) => Promise<AnalysisHistoryRecord[]>;
  deleteAnalysisHistory: (id: string) => Promise<void>;
  clearAnalysisHistory: () => Promise<void>;
  ensureDatabase: () => Promise<void>;
};

async function backend(): Promise<HistoryApi> {
  if (useMemoryDb()) {
    return import("@/lib/db/memory-history");
  }
  return import("@/lib/db/sqlite-history");
}

export async function saveAnalysisResult(
  result: AnalysisResult,
  options?: { queueId?: string; status?: "pending" | "complete" },
): Promise<AnalysisHistoryRecord> {
  return (await backend()).saveAnalysisResult(result, options);
}

export async function upgradePendingAnalysis(
  queueId: string,
  result: AnalysisResult,
): Promise<AnalysisHistoryRecord | null> {
  return (await backend()).upgradePendingAnalysis(queueId, result);
}

export async function listAnalysisHistory(limit = 20): Promise<AnalysisHistoryRecord[]> {
  return (await backend()).listAnalysisHistory(limit);
}

export async function deleteAnalysisHistory(id: string): Promise<void> {
  return (await backend()).deleteAnalysisHistory(id);
}

export async function clearAnalysisHistory(): Promise<void> {
  return (await backend()).clearAnalysisHistory();
}

export async function ensureDatabase(): Promise<void> {
  return (await backend()).ensureDatabase();
}
