import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import type { Language, VoiceAuthenticityResult } from "@/types/vora";
import {
  detectVoiceAuthenticityHF,
  detectVoiceAuthenticityLocal,
} from "@/lib/huggingface";

const MODEL_ID = "eleven_multilingual_v2";

// ElevenLabs AI Speech Classifier — estimates the probability that an audio
// sample was generated with ElevenLabs AI voice tech (99% precision / 80% recall
// on unmodified ElevenLabs audio). This is NOT a universal deepfake detector.
const CLASSIFIER_URL =
  "https://api.elevenlabs.io/v1/moderation/ai-speech-classification";

const VOICE_IDS: Record<Language, string> = {
  en: "EXAVITQu4vr4xnSDxMaL",
  ur: "EXAVITQu4vr4xnSDxMaL",
};

function getClient() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is not configured");
  }
  return new ElevenLabsClient({ apiKey });
}

export async function synthesizeExplainer(
  text: string,
  language: Language,
): Promise<Buffer> {
  const client = getClient();
  const voiceId = VOICE_IDS[language];

  const audioStream = await client.textToSpeech.convert(voiceId, {
    text,
    modelId: MODEL_ID,
    outputFormat: "mp3_44100_128",
  });

  const chunks: Uint8Array[] = [];
  for await (const chunk of audioStream) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

/**
 * Recursively scan an unknown JSON payload for the first plausible probability
 * value (a number in [0, 1]) under a key that looks like a probability/score.
 * Keeps us resilient to minor response-shape differences.
 */
function extractProbability(payload: unknown): number | null {
  const looksLikeProbKey = (k: string) =>
    /prob|score|confidence|ai[_-]?generat|synthetic/i.test(k);

  const visit = (node: unknown): number | null => {
    if (Array.isArray(node)) {
      let best: number | null = null;
      for (const item of node) {
        const v = visit(item);
        if (v !== null) best = best === null ? v : Math.max(best, v);
      }
      return best;
    }
    if (node && typeof node === "object") {
      let best: number | null = null;
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (typeof value === "number" && looksLikeProbKey(key) && value >= 0 && value <= 1) {
          best = best === null ? value : Math.max(best, value);
        }
        const nested = visit(value);
        if (nested !== null) best = best === null ? nested : Math.max(best, nested);
      }
      return best;
    }
    return null;
  };

  return visit(payload);
}

function verdictFor(p: number): VoiceAuthenticityResult["verdict"] {
  if (p >= 0.8) return "likely_ai";
  if (p <= 0.2) return "likely_human";
  return "uncertain";
}

/**
 * Run the ElevenLabs AI Speech Classifier over an audio clip and return a
 * normalized authenticity result. Never throws — degrades to
 * { available: false } so the main analysis pipeline is unaffected.
 */
export async function detectVoiceAuthenticity(
  audio: Buffer,
  filename = "voice-note.webm",
  mimeType = "audio/webm",
): Promise<VoiceAuthenticityResult> {
  // Provider routing with fall-through:
  //   1. Local offline model service (VOICE_SERVICE_URL) — skip on Vercel
  //   2. Hugging Face Inference API (same model id as voice_service.py)
  //   3. ElevenLabs AI Speech Classifier (ELEVENLABS_API_KEY)
  const voiceServiceUrl = process.env.VOICE_SERVICE_URL?.trim();
  const onVercel = process.env.VERCEL === "1";
  const localUrlUsable =
    Boolean(voiceServiceUrl) &&
    !onVercel &&
    !/localhost|127\.0\.0\.1/i.test(voiceServiceUrl!);

  if (localUrlUsable) {
    const local = await detectVoiceAuthenticityLocal(audio, mimeType);
    if (local.available) return local;
    console.warn("Local voice service unavailable, trying cloud providers:", local.detail);
  }

  if (process.env.HF_API_KEY) {
    const hf = await detectVoiceAuthenticityHF(audio, mimeType);
    if (hf.available) return hf;
    console.warn("HF voice check unavailable, trying ElevenLabs:", hf.detail);
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: "No voice authenticity provider available",
    };
  }

  try {
    const form = new FormData();
    const view = new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength);
    form.append("file", new Blob([view], { type: mimeType }), filename);

    const response = await fetch(CLASSIFIER_URL, {
      method: "POST",
      headers: { "xi-api-key": apiKey },
      body: form,
    });

    const raw = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        (raw as { detail?: { message?: string } })?.detail?.message ||
        `Classifier HTTP ${response.status}`;
      return {
        available: false,
        aiProbability: null,
        verdict: "unavailable",
        detail: message,
        raw,
      };
    }

    const aiProbability = extractProbability(raw);
    if (aiProbability === null) {
      return {
        available: false,
        aiProbability: null,
        verdict: "unavailable",
        detail: "Could not read probability from classifier response",
        raw,
      };
    }

    return {
      available: true,
      aiProbability,
      verdict: verdictFor(aiProbability),
      raw,
    };
  } catch (error) {
    console.error("ElevenLabs AI speech classification failed:", error);
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: error instanceof Error ? error.message : "Classifier request failed",
    };
  }
}

export async function synthesizeExplainerWithFallback(
  text: string,
  language: Language,
): Promise<Buffer | null> {
  if (!process.env.ELEVENLABS_API_KEY) {
    return null;
  }

  try {
    return await synthesizeExplainer(text, language);
  } catch (error) {
    console.error("ElevenLabs TTS failed:", error);
    return null;
  }
}
