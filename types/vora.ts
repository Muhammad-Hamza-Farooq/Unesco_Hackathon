export type Language = "ur" | "en";

export interface SocraticCard {
  title: string;
  question: string;
}

export interface AnalysisResult {
  id?: string;
  urgency_score: number;
  manipulation_triggers: string[];
  socratic_cards: SocraticCard[];
  audio_explainer_script: string;
  language: Language;
  source: "full_pipeline" | "local_model" | "offline_heuristic";
  transcript?: string;
  createdAt?: number;
}

/** Simple, non-AI signal checks on the raw audio waveform. */
export interface AudioHeuristics {
  /** Clip length in seconds. */
  durationSec: number;
  /** Fraction of the clip that is near-silent [0,1]. */
  silenceRatio: number;
  /** Fraction of samples that are clipped/at-max [0,1]. */
  clippingRatio: number;
  /** How "flat"/uniform the loudness is — very high can hint at synthetic. */
  loudnessUniformity: number;
}

export interface VoiceAuthenticityResult {
  /** Whether the classifier actually ran and produced a usable result. */
  available: boolean;
  /** Probability [0,1] the audio was AI-generated, or null. */
  aiProbability: number | null;
  verdict: "likely_ai" | "likely_human" | "uncertain" | "unavailable";
  /** Human-readable note (e.g. why unavailable). */
  detail?: string;
  /** Plain, rule-of-thumb checks on the audio itself (not AI). */
  heuristics?: AudioHeuristics;
  /** Concrete issues found in the audio, in plain English. */
  issues?: string[];
  /** Raw classifier payload, for debugging only. */
  raw?: unknown;
}

/** Overall "is this fake?" verdict, combining every available signal. */
export interface AuthenticitySummary {
  verdict: "likely_fake" | "suspicious" | "looks_authentic" | "inconclusive";
  /** 0–100, higher = more likely fake/manipulated. */
  score: number;
  /** Plain-English reasons behind the verdict. */
  reasons: string[];
  /** True when only offline heuristics were used (no AI model / online check). */
  heuristicOnly: boolean;
}

export interface QueuedClip {
  id: string;
  audioBlob: Blob;
  createdAt: number;
  language: Language;
  heuristicResult: Pick<AnalysisResult, "urgency_score" | "source">;
}

export interface TranscriptionResult {
  transcript: string;
  detectedLanguage: Language;
}

export interface CachedSocraticTemplate {
  id: string;
  category: string;
  urgency_range: [number, number];
  socratic_cards: SocraticCard[];
  audio_explainer_script: string;
}

export interface AnalysisHistoryRecord {
  id: string;
  urgencyScore: number;
  manipulationTriggers: string[];
  socraticCards: SocraticCard[];
  audioExplainerScript: string;
  language: Language;
  source: "full_pipeline" | "local_model" | "offline_heuristic";
  transcript: string | null;
  status: "pending" | "complete";
  queueId: string | null;
  createdAt: number;
  updatedAt: number;
}
