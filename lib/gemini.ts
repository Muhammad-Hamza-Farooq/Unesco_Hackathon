import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from "@google/generative-ai";
import type { AnalysisResult, Language, SocraticCard } from "@/types/vora";
import { SOCRATIC_SYSTEM_PROMPT, buildUserPrompt } from "@/lib/socratic-prompt";

const DEFAULT_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
].filter((model, index, arr): model is string => Boolean(model) && arr.indexOf(model) === index);

const RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    urgency_score: {
      type: SchemaType.NUMBER,
      description: "Urgency score from 0 to 100",
    },
    manipulation_triggers: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "2-3 manipulation markers",
    },
    socratic_cards: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING },
          question: { type: SchemaType.STRING },
        },
        required: ["title", "question"],
      },
      description: "Exactly 3 Socratic cards",
    },
    audio_explainer_script: {
      type: SchemaType.STRING,
      description: "A ~15 second spoken explainer script",
    },
  },
  required: [
    "urgency_score",
    "manipulation_triggers",
    "socratic_cards",
    "audio_explainer_script",
  ],
};

function getGeminiApiKey(): string | undefined {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.gemini_key ||
    undefined
  );
}

function clampScore(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normalizeCards(cards: unknown): SocraticCard[] {
  if (!Array.isArray(cards)) return [];
  return cards
    .map((card) => {
      if (!card || typeof card !== "object") return null;
      const item = card as { title?: unknown; question?: unknown };
      if (typeof item.title !== "string" || typeof item.question !== "string") return null;
      return { title: item.title, question: item.question };
    })
    .filter((card): card is SocraticCard => Boolean(card))
    .slice(0, 3);
}

function isRetryableModelError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("429") ||
    message.includes("404") ||
    message.includes("403") ||
    message.includes("quota") ||
    message.includes("not found") ||
    message.includes("no longer available") ||
    message.includes("Too Many Requests")
  );
}

async function generateWithModel(
  apiKey: string,
  modelName: string,
  transcript: string,
  language: Language,
) {
  const client = new GoogleGenerativeAI(apiKey);
  const model = client.getGenerativeModel({
    model: modelName,
    systemInstruction: SOCRATIC_SYSTEM_PROMPT,
    generationConfig: {
      temperature: 0.4,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  const result = await model.generateContent(buildUserPrompt(transcript, language));
  const text = result.response.text();
  const parsed = JSON.parse(text) as {
    urgency_score?: unknown;
    manipulation_triggers?: unknown;
    socratic_cards?: unknown;
    audio_explainer_script?: unknown;
  };

  const cards = normalizeCards(parsed.socratic_cards);
  const triggers = Array.isArray(parsed.manipulation_triggers)
    ? parsed.manipulation_triggers.filter((t): t is string => typeof t === "string").slice(0, 3)
    : [];

  if (cards.length < 3 || triggers.length < 2 || typeof parsed.audio_explainer_script !== "string") {
    throw new Error("Gemini returned incomplete structured output");
  }

  return {
    urgency_score: clampScore(parsed.urgency_score),
    manipulation_triggers: triggers,
    socratic_cards: cards,
    audio_explainer_script: parsed.audio_explainer_script,
    language,
    transcript,
  };
}

export async function analyzeTranscriptWithGemini(
  transcript: string,
  language: Language,
): Promise<Omit<AnalysisResult, "source">> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  let lastError: unknown;
  for (const modelName of DEFAULT_MODELS) {
    try {
      return await generateWithModel(apiKey, modelName, transcript, language);
    } catch (error) {
      lastError = error;
      console.warn(`Gemini model ${modelName} failed:`, error);
      if (!isRetryableModelError(error)) {
        break;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
}

// Back-compat: prefer the cascaded pipeline (Gemini → local → heuristic)
export { analyzeTranscriptWithFallback } from "@/lib/analysis-pipeline";

