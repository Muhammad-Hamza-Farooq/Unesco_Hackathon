/**
 * Legacy Anthropic wrapper — analysis now uses Gemini.
 * Kept so older imports keep working.
 */
export {
  analyzeTranscriptWithGemini as analyzeTranscript,
  analyzeTranscriptWithFallback,
} from "@/lib/gemini";
