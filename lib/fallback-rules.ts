/**
 * Offline / model-unavailable fallback rules for VORA analysis.
 *
 * Priority (highest → lowest):
 * 1. full_pipeline  — Gemini cloud when online + key present + quota OK
 * 2. local_model    — downloaded on-device Transformers.js model
 * 3. offline_heuristic — keyword/template rules (always available)
 *
 * Switch to local_model when ANY of these are true:
 * - no GEMINI_API_KEY
 * - Gemini returns 429 / quota / 5xx / network error
 * - FORCE_LOCAL_MODEL=true
 * - navigator/server marks analysis as offline-preferring
 *
 * Switch to offline_heuristic when:
 * - local model files missing
 * - local model load/inference fails
 * - local model returns invalid JSON
 * - LOCAL_MODEL_ENABLED=false
 */
export const ANALYSIS_FALLBACK_RULES = {
  preferCloudWhenOnline: true,
  useLocalWhenCloudFails: true,
  useHeuristicWhenLocalFails: true,
  cloudFailureSignals: [
    "429",
    "404",
    "quota",
    "Too Many Requests",
    "not found",
    "no longer available",
    "ENOTFOUND",
    "fetch failed",
    "network",
    "503",
    "500",
    "401",
    "403",
  ],
} as const;

export function shouldUseLocalModel(cloudError?: unknown): boolean {
  if (process.env.FORCE_LOCAL_MODEL === "true") return true;
  if (process.env.LOCAL_MODEL_ENABLED === "false") return false;
  if (!cloudError) {
    // No cloud key → go local
    const key =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.gemini_key;
    return !key;
  }

  // Any cloud failure should try local/bundled rules before heuristic-only.
  // Known signals are logged for observability; we no longer skip local on
  // unlisted errors (e.g. 404 model-unavailable for new API users).
  const message = cloudError instanceof Error ? cloudError.message : String(cloudError);
  const matched = ANALYSIS_FALLBACK_RULES.cloudFailureSignals.some((signal) =>
    message.toLowerCase().includes(signal.toLowerCase()),
  );
  if (!matched) {
    console.warn("Cloud error not in known signals; still trying local model:", message);
  }
  return true;
}
