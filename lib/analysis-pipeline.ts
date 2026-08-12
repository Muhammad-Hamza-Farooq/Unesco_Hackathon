import type { AnalysisResult, Language } from "@/types/vora";
import { analyzeTranscriptWithGemini } from "@/lib/gemini";
import { analyzeWithLocalModel, isLocalModelDownloaded } from "@/lib/local-llm";
import { analyzeWithBundledRulesModel } from "@/lib/local-rules-model";
import { buildOfflineAnalysis } from "@/lib/offline-heuristic";
import { shouldUseLocalModel } from "@/lib/fallback-rules";

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Analysis cascade:
 * 1) Gemini cloud
 * 2) Local alternate (downloaded Transformers model and/or bundled rules model)
 * 3) Offline heuristic templates
 */
export async function analyzeTranscriptWithFallback(
  transcript: string,
  language: Language,
): Promise<AnalysisResult> {
  const forceLocal = process.env.FORCE_LOCAL_MODEL === "true";
  const hasCloudKey = Boolean(
    process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.gemini_key,
  );
  const transformersEnabled = process.env.USE_TRANSFORMERS_LOCAL === "true";
  const localTimeoutMs = Number(process.env.LOCAL_MODEL_TIMEOUT_MS || 20000);

  // 1) Cloud Gemini (bounded so dead models don't stall the demo)
  if (!forceLocal && hasCloudKey) {
    try {
      const cloudTimeoutMs = Number(process.env.GEMINI_TIMEOUT_MS || 12000);
      const result = await withTimeout(
        analyzeTranscriptWithGemini(transcript, language),
        cloudTimeoutMs,
        "Gemini",
      );
      return { ...result, source: "full_pipeline" };
    } catch (cloudError) {
      console.warn("Cloud Gemini unavailable, applying fallback rules:", cloudError);
      if (!shouldUseLocalModel(cloudError)) {
        return { ...buildOfflineAnalysis(transcript, language), source: "offline_heuristic" };
      }
    }
  }

  // 2a) Optional downloaded Transformers weights (can be slow on CPU)
  if (
    process.env.LOCAL_MODEL_ENABLED !== "false" &&
    transformersEnabled &&
    isLocalModelDownloaded()
  ) {
    try {
      const result = await withTimeout(
        analyzeWithLocalModel(transcript, language),
        localTimeoutMs,
        "Transformers local model",
      );
      return { ...result, source: "local_model" };
    } catch (localError) {
      console.warn("Transformers local model failed/timed out:", localError);
    }
  }

  // 2b) Bundled on-device rules model (instant, no network)
  if (process.env.LOCAL_MODEL_ENABLED !== "false") {
    try {
      return {
        ...analyzeWithBundledRulesModel(transcript, language),
        source: "local_model",
      };
    } catch (rulesError) {
      console.warn("Bundled rules model failed:", rulesError);
    }
  }

  // 3) Always-available offline heuristic
  return {
    ...buildOfflineAnalysis(transcript, language),
    source: "offline_heuristic",
  };
}
