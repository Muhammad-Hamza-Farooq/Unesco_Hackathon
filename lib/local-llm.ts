import type { AnalysisResult, Language, SocraticCard } from "@/types/vora";
import { SOCRATIC_SYSTEM_PROMPT, buildUserPrompt } from "@/lib/socratic-prompt";
import {
  buildOfflineAnalysis,
  computeOfflineUrgencyScore,
} from "@/lib/offline-heuristic";
import { existsSync } from "fs";
import { join } from "path";

export const LOCAL_MODEL_ID =
  process.env.LOCAL_MODEL_ID || "Xenova/flan-t5-small";

export const LOCAL_MODEL_DIR = join(process.cwd(), "models", "local-socratic");

type Text2TextPipeline = (
  input: string,
  options?: { max_new_tokens?: number; temperature?: number },
) => Promise<Array<{ generated_text?: string }> | { generated_text?: string }>;

let pipelinePromise: Promise<Text2TextPipeline> | null = null;

export function isLocalModelDownloaded(): boolean {
  const modelPath = join(LOCAL_MODEL_DIR, "models", ...LOCAL_MODEL_ID.split("/"));
  const altPath = join(LOCAL_MODEL_DIR, ...LOCAL_MODEL_ID.split("/"));
  return existsSync(modelPath) || existsSync(altPath);
}

async function getPipeline(): Promise<Text2TextPipeline> {
  if (!pipelinePromise) {
    pipelinePromise = (async () => {
      const { env, pipeline } = await import("@huggingface/transformers");
      env.allowLocalModels = true;
      env.useBrowserCache = false;
      env.cacheDir = LOCAL_MODEL_DIR;
      env.allowRemoteModels = process.env.ALLOW_REMOTE_MODEL_FETCH !== "false";

      return (await pipeline("text2text-generation", LOCAL_MODEL_ID)) as unknown as Text2TextPipeline;
    })();
  }
  return pipelinePromise;
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function clampScore(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normalizeCards(cards: unknown): SocraticCard[] {
  if (!Array.isArray(cards)) return [];
  return cards
    .map((card) => {
      if (!card || typeof card !== "object") return null;
      const item = card as { title?: unknown; question?: unknown };
      if (typeof item.title !== "string" || typeof item.question !== "string") return null;
      return { title: item.title.trim(), question: item.question.trim() };
    })
    .filter((card): card is SocraticCard => Boolean(card))
    .slice(0, 3);
}

function buildLocalPrompt(transcript: string, language: Language): string {
  return `${SOCRATIC_SYSTEM_PROMPT}

${buildUserPrompt(transcript, language)}

Return ONLY valid JSON with keys: urgency_score, manipulation_triggers, socratic_cards, audio_explainer_script.
No markdown. No true/false verdicts.`;
}

function repairWithHeuristic(
  transcript: string,
  language: Language,
  partial?: Record<string, unknown> | null,
): Omit<AnalysisResult, "source"> {
  const base = buildOfflineAnalysis(transcript, language);
  const urgency = clampScore(partial?.urgency_score, base.urgency_score);
  const cards = normalizeCards(partial?.socratic_cards);
  const triggers = Array.isArray(partial?.manipulation_triggers)
    ? partial.manipulation_triggers.filter((t): t is string => typeof t === "string").slice(0, 3)
    : [];

  return {
    urgency_score: urgency,
    manipulation_triggers: triggers.length >= 2 ? triggers : base.manipulation_triggers,
    socratic_cards: cards.length === 3 ? cards : base.socratic_cards,
    audio_explainer_script:
      typeof partial?.audio_explainer_script === "string" && partial.audio_explainer_script.trim()
        ? partial.audio_explainer_script
        : base.audio_explainer_script,
    language,
    transcript,
  };
}

export async function analyzeWithLocalModel(
  transcript: string,
  language: Language,
): Promise<Omit<AnalysisResult, "source">> {
  if (process.env.LOCAL_MODEL_ENABLED === "false") {
    throw new Error("LOCAL_MODEL_ENABLED=false");
  }

  const generator = await getPipeline();
  const output = await generator(buildLocalPrompt(transcript, language), {
    max_new_tokens: 256,
    temperature: 0.2,
  });

  const generated = Array.isArray(output)
    ? output[0]?.generated_text ?? ""
    : output.generated_text ?? "";

  const parsed = extractJsonObject(generated);
  const cards = normalizeCards(parsed?.socratic_cards);
  const triggers = Array.isArray(parsed?.manipulation_triggers)
    ? parsed.manipulation_triggers.filter((t): t is string => typeof t === "string")
    : [];

  if (!parsed || cards.length < 3 || triggers.length < 2) {
    return repairWithHeuristic(transcript, language, parsed);
  }

  return {
    urgency_score: clampScore(
      parsed.urgency_score,
      computeOfflineUrgencyScore(transcript, language),
    ),
    manipulation_triggers: triggers.slice(0, 3),
    socratic_cards: cards,
    audio_explainer_script:
      typeof parsed.audio_explainer_script === "string"
        ? parsed.audio_explainer_script
        : language === "ur"
          ? "شیئر کرنے سے پہلے رکیں اور ذریعہ چیک کریں۔"
          : "Pause before sharing and check the original source.",
    language,
    transcript,
  };
}

export async function warmLocalModel(): Promise<void> {
  await getPipeline();
}
