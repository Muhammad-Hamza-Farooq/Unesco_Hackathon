import type { VoiceAuthenticityResult } from "@/types/vora";

/**
 * Local offline model service (voice_service.py). When VOICE_SERVICE_URL is
 * set, we POST the raw audio bytes to it and use its verdict — no API key,
 * fully offline. Never throws; degrades to { available: false }.
 */
export async function detectVoiceAuthenticityLocal(
  audio: Buffer,
  mimeType = "audio/webm",
): Promise<VoiceAuthenticityResult> {
  const base = process.env.VOICE_SERVICE_URL;
  if (!base) {
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: "VOICE_SERVICE_URL not configured",
    };
  }

  const view = new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength);

  try {
    const response = await fetch(`${base.replace(/\/$/, "")}/classify`, {
      method: "POST",
      headers: { "Content-Type": mimeType },
      body: view,
    });
    const raw = await response.json().catch(() => null);

    if (!response.ok || !raw) {
      return {
        available: false,
        aiProbability: null,
        verdict: "unavailable",
        detail: `Voice service HTTP ${response.status}`,
        raw,
      };
    }

    // The service already returns our normalized shape.
    if (raw.available && typeof raw.aiProbability === "number") {
      return {
        available: true,
        aiProbability: raw.aiProbability,
        verdict: raw.verdict,
        heuristics: raw.heuristics,
        issues: Array.isArray(raw.issues) ? raw.issues : undefined,
        raw,
      };
    }
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: raw.detail || "Voice service returned no probability",
      raw,
    };
  } catch (error) {
    console.error("Local voice service failed:", error);
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail:
        error instanceof Error ? error.message : "Voice service request failed",
    };
  }
}

// Hugging Face Inference API — audio-classification deepfake detector.
// Default model outputs labels like "fake"/"real" (or "spoof"/"bonafide")
// each with a score. We treat the "fake/ai/spoof" score as aiProbability.
//
// This is a GENERAL AI-voice / deepfake detector (broader than ElevenLabs'
// own-audio classifier), but open-model accuracy is more variable.
// Same model as local voice_service.py (mo-thecreator/Deepfake-audio-detection).
// On Vercel we call it via HF Inference (serverless cannot keep PyTorch warm in-process).
const DEFAULT_MODEL = "mo-thecreator/Deepfake-audio-detection";

function modelUrl() {
  const model = process.env.HF_VOICE_MODEL || DEFAULT_MODEL;
  // New HF Inference router endpoint (the old api-inference.huggingface.co
  // host is deprecated and refuses connections).
  return `https://router.huggingface.co/hf-inference/models/${model}`;
}

// Labels that indicate AI-generated / spoofed audio.
const AI_LABELS = /fake|spoof|synthetic|ai|generated|deepfake|clone/i;
// Labels that indicate a genuine human recording.
const HUMAN_LABELS = /real|bona[\s_-]?fide|human|genuine|authentic|original/i;

function verdictFor(p: number): VoiceAuthenticityResult["verdict"] {
  if (p >= 0.8) return "likely_ai";
  if (p <= 0.2) return "likely_human";
  return "uncertain";
}

type HFLabel = { label?: string; score?: number };

/**
 * Convert HF audio-classification output into an aiProbability in [0,1].
 * Response shape is typically: [{label, score}, {label, score}, ...]
 * (occasionally wrapped one level deeper).
 */
function extractAiProbability(payload: unknown): number | null {
  let labels: HFLabel[] | null = null;

  if (Array.isArray(payload)) {
    if (payload.length && Array.isArray(payload[0])) {
      labels = payload[0] as HFLabel[]; // nested [[...]]
    } else {
      labels = payload as HFLabel[];
    }
  }
  if (!labels || labels.length === 0) return null;

  let aiScore: number | null = null;
  let humanScore: number | null = null;

  for (const item of labels) {
    if (!item || typeof item.score !== "number" || typeof item.label !== "string") {
      continue;
    }
    if (AI_LABELS.test(item.label)) {
      aiScore = aiScore === null ? item.score : Math.max(aiScore, item.score);
    } else if (HUMAN_LABELS.test(item.label)) {
      humanScore = humanScore === null ? item.score : Math.max(humanScore, item.score);
    }
  }

  if (aiScore !== null) return aiScore;
  if (humanScore !== null) return 1 - humanScore; // infer from the human side
  return null;
}

/**
 * Run a Hugging Face deepfake-audio classifier over a clip. Never throws;
 * degrades to { available: false } so the main pipeline is unaffected.
 * Retries once on HTTP 503 (model cold-loading) after a short wait.
 */
export async function detectVoiceAuthenticityHF(
  audio: Buffer,
  mimeType = "audio/webm",
): Promise<VoiceAuthenticityResult> {
  const apiKey = process.env.HF_API_KEY;
  if (!apiKey) {
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: "HF_API_KEY not configured",
    };
  }

  const view = new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength);

  const call = async () =>
    fetch(modelUrl(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": mimeType,
      },
      body: view,
    });

  try {
    let response = await call();

    // Cold start: model is loading. Wait and retry a few times.
    if (response.status === 503) {
      for (let attempt = 0; attempt < 3 && response.status === 503; attempt++) {
        await new Promise((r) => setTimeout(r, 4000 + attempt * 2000));
        response = await call();
      }
    }

    const raw = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        (raw as { error?: string })?.error || `HF Inference HTTP ${response.status}`;
      return {
        available: false,
        aiProbability: null,
        verdict: "unavailable",
        detail: message,
        raw,
      };
    }

    const aiProbability = extractAiProbability(raw);
    if (aiProbability === null) {
      return {
        available: false,
        aiProbability: null,
        verdict: "unavailable",
        detail: "Could not read labels from HF response",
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
    console.error("Hugging Face voice classification failed:", error);
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: error instanceof Error ? error.message : "HF request failed",
    };
  }
}
