import { t, type I18nKey } from "@/lib/i18n";
import type { AnalysisResult, Language } from "@/types/vora";

export function sourceLabelKey(
  source: AnalysisResult["source"],
): Extract<I18nKey, "fullPipelineLabel" | "localModelLabel" | "offlineHeuristicLabel"> {
  if (source === "full_pipeline") return "fullPipelineLabel";
  if (source === "local_model") return "localModelLabel";
  return "offlineHeuristicLabel";
}

export function formatSourceLabel(language: Language, source: AnalysisResult["source"]): string {
  return t(language, sourceLabelKey(source));
}
