import type {
  AnalysisResult,
  AuthenticitySummary,
  VoiceAuthenticityResult,
} from "@/types/vora";

/**
 * Combine every available signal into one plain-English "is this fake?" verdict.
 *
 * Three independent signals feed in:
 *   1. Voice   — is the voice AI-generated? (online model only)
 *   2. Audio   — heuristic issues in the recording itself (cuts, clipping, …)
 *   3. Message — is the *content* manipulative? (urgency + triggers)
 *
 * When offline, only the message heuristics are available, so we say so
 * clearly instead of pretending we ran the AI checks.
 */
export function summarizeAuthenticity(
  analysis: AnalysisResult | null,
  voiceCheck: VoiceAuthenticityResult | null,
): AuthenticitySummary {
  const reasons: string[] = [];
  let score = 0;

  // "Heuristic only" means the AI-voice check did not run (offline / no service).
  // The text analysis falling back to a heuristic source does NOT count here —
  // the voice check can still have run independently.
  const heuristicOnly = !voiceCheck?.available;

  // 1. Voice signal (AI-generated?) — online model only.
  if (voiceCheck?.available && typeof voiceCheck.aiProbability === "number") {
    const p = voiceCheck.aiProbability;
    score += Math.round(p * 45);
    if (p >= 0.8) {
      reasons.push("The voice strongly matches AI-generated speech.");
    } else if (p >= 0.4) {
      reasons.push("The voice has some signs of being AI-generated.");
    }
  }

  // 2. Audio recording issues (heuristic, non-AI).
  if (voiceCheck?.issues?.length) {
    for (const issue of voiceCheck.issues) {
      // Avoid duplicating the AI-voice line already added above.
      if (!/AI-generated speech patterns/i.test(issue)) reasons.push(issue);
    }
    score += Math.min(20, voiceCheck.issues.length * 7);
  }

  // 3. Message content (manipulative?) — always available.
  if (analysis) {
    const urgency = analysis.urgency_score ?? 0;
    score += Math.min(35, Math.round(urgency * 0.35));
    if (urgency >= 60) {
      reasons.push("The message uses high-pressure, urgent language.");
    }
    for (const trigger of analysis.manipulation_triggers ?? []) {
      reasons.push(trigger);
    }
  }

  score = Math.max(0, Math.min(100, score));

  // Decide the verdict.
  let verdict: AuthenticitySummary["verdict"];
  if (!analysis && !voiceCheck?.available) {
    verdict = "inconclusive";
  } else if (score >= 70) {
    verdict = "likely_fake";
  } else if (score >= 40) {
    verdict = "suspicious";
  } else {
    verdict = "looks_authentic";
  }

  if (reasons.length === 0) {
    reasons.push("No obvious warning signs were found in the checks that ran.");
  }

  return { verdict, score, reasons, heuristicOnly };
}
