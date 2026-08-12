import type { AnalysisResult, CachedSocraticTemplate, Language } from "@/types/vora";
import templatesData from "@/data/cached-socratic-templates.json";

const EN_URGENCY_PATTERNS: RegExp[] = [
  /share immediately/i,
  /share this/i,
  /forward (it )?now/i,
  /forward this/i,
  /urgent/i,
  /emergency/i,
  /last chance/i,
  /act now/i,
  /don't (tell|ask)/i,
  /atm.*shut/i,
  /shut down/i,
  /bank.*(closed|inside|lock)/i,
  /withdraw.*(now|cash)/i,
  /account.*lock/i,
  /within \d+ hours/i,
  /tonight/i,
];

const UR_URGENCY_PATTERNS: RegExp[] = [
  /فوراً/i,
  /فوری/i,
  /ابھی/i,
  /ایمرجنسی/i,
  /شیئر/i,
  /فارورڈ/i,
  /بینک/i,
  /اے\s*ٹی\s*ایم/i,
  /ATM/i,
  /آخری/i,
  /لاک/i,
  /نکال/i,
  /انتظار\s*مت\s*کرو/i,
  /سوال\s*مت/i,
];

function scorePatterns(text: string, patterns: RegExp[]): number {
  let score = 0;
  for (const pattern of patterns) {
    if (pattern.test(text)) {
      score += 15;
    }
  }
  return score;
}

export function computeOfflineUrgencyScore(
  transcript: string,
  language: Language,
): number {
  const normalized = transcript.trim();
  if (!normalized) return 0;

  const enScore = scorePatterns(normalized, EN_URGENCY_PATTERNS);
  const urScore = scorePatterns(normalized, UR_URGENCY_PATTERNS);
  const lengthBoost = Math.min(20, Math.floor(normalized.length / 40));
  const exclamationBoost = (normalized.match(/[!؟?]/g)?.length ?? 0) * 3;

  const base = language === "ur" ? urScore + enScore * 0.4 : enScore + urScore * 0.4;
  return Math.min(100, Math.round(base + lengthBoost + exclamationBoost));
}

export function pickCachedTemplate(
  urgencyScore: number,
  language: Language,
): CachedSocraticTemplate {
  const templates = templatesData.templates as CachedSocraticTemplate[];
  const languageSuffix = language === "ur" ? "ur" : "en";
  const candidates = templates.filter((template) => template.id.endsWith(languageSuffix));

  const match = candidates.find(
    (template) =>
      urgencyScore >= template.urgency_range[0] &&
      urgencyScore <= template.urgency_range[1],
  );

  return match ?? candidates[candidates.length - 1];
}

export function buildOfflineAnalysis(
  transcript: string,
  language: Language,
): AnalysisResult {
  const urgency_score = computeOfflineUrgencyScore(transcript, language);
  const template = pickCachedTemplate(urgency_score, language);

  return {
    urgency_score,
    manipulation_triggers: [
      language === "ur"
        ? "فوری کارروائی کا دباؤ — تصدیق سے پہلے شیئر کرنے کی ہدایت"
        : "Pressure to act quickly before verifying",
      language === "ur"
        ? "سرکاری ذریعے یا تاریخ کا نہ ہونا"
        : "Missing official source or date references",
    ],
    socratic_cards: template.socratic_cards,
    audio_explainer_script: template.audio_explainer_script,
    language,
    source: "offline_heuristic",
    transcript,
    createdAt: Date.now(),
  };
}

/**
 * Browser STT is best-effort. On failure return "" so callers can fall through
 * to Whisper / known demo transcripts — never invent panic-message text.
 */
export async function extractOfflineTranscript(
  audioBlob: Blob,
  _language: Language,
): Promise<string> {
  const SpeechRecognitionCtor =
    typeof window !== "undefined"
      ? (window.SpeechRecognition ?? window.webkitSpeechRecognition)
      : undefined;

  if (!SpeechRecognitionCtor) {
    return "";
  }

  const language = _language;

  return new Promise((resolve) => {
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = language === "ur" ? "ur-PK" : "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    const finish = (text: string) => {
      clearTimeout(timeout);
      try {
        recognition.stop();
      } catch {
        // already stopped
      }
      resolve(text.trim());
    };

    const timeout = setTimeout(() => finish(""), 5000);

    recognition.onresult = (event: {
      results: { [index: number]: { [index: number]: { transcript?: string } } };
    }) => {
      finish(event.results[0]?.[0]?.transcript ?? "");
    };

    recognition.onerror = () => finish("");

    // Web Speech API needs a live mic stream; file blobs usually won't produce
    // results. Still attempt briefly, then fall through empty.
    try {
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audio.play().catch(() => undefined);
      recognition.start();
    } catch {
      finish("");
    }
  });
}

declare global {
  interface Window {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((event: { results: { [index: number]: { [index: number]: { transcript?: string } } } }) => void) | null;
      onerror: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: Window["SpeechRecognition"];
  }
}
