/**
 * Bundled on-device rules model (no download required).
 * Used when the Transformers.js weights are missing/unavailable.
 * Produces richer, transcript-aware Socratic output than plain templates.
 */
import type { AnalysisResult, Language, SocraticCard } from "@/types/vora";
import {
  computeOfflineUrgencyScore,
  pickCachedTemplate,
} from "@/lib/offline-heuristic";

const EN_MARKERS = [
  { re: /share immediately|share this|forward (it )?now|forward this|send to everyone/i, label: "Forwarding pressure" },
  { re: /emergency|urgent|last chance|act now|tonight/i, label: "Artificial urgency loop" },
  { re: /atm|bank|account.*lock|shut.?down|withdraw/i, label: "Authority/institution scare cue" },
  { re: /don't (tell|ask)|secret|confidential|inside the bank/i, label: "Insider framing / isolation cue" },
];

const UR_MARKERS = [
  { re: /فوری|فوراً|ابھی|شیئر|فارورڈ/i, label: "فوری شیئر/فارورڈ کا دباؤ" },
  { re: /ایمرجنسی|بینک|اے\s*ٹی\s*ایم|ATM|بند|لاک|نکال/i, label: "ادارہ جاتی خوف کا اشارہ" },
  { re: /اندر سے|سوال مت|خفیہ/i, label: "اندرونی ذریعہ / بغیر سوال دباؤ" },
];

function detectTriggers(
  transcript: string,
  language: Language,
  urgency: number,
): string[] {
  const markers = language === "ur" ? UR_MARKERS : EN_MARKERS;
  const found = markers.filter((m) => m.re.test(transcript)).map((m) => m.label);

  if (urgency >= 40) {
    if (found.length >= 2) return found.slice(0, 3);
    if (language === "ur") {
      return [...found, "تاریخ یا سرکاری چینل کا نہ ہونا", "جلدی عمل کا دباؤ"].slice(0, 3);
    }
    return [...found, "No dated official channel cited", "Pressure to act before checking"].slice(0, 3);
  }

  // Low-urgency / benign: calm observations, not panic framing
  if (language === "ur") {
    return [
      "پیغام میں فوری خوف یا فارورڈ دباؤ کم ہے",
      "روزمرہ/کمیونٹی اطلاع لگتی ہے — پھر بھی ماخذ پوچھنا مفید ہے",
    ];
  }
  return [
    "Little forwarding or panic pressure in the wording",
    "Sounds like routine community information — still worth asking where it came from",
  ];
}

function buildCards(transcript: string, language: Language, urgency: number): SocraticCard[] {
  const template = pickCachedTemplate(urgency, language);
  const snippet = transcript.trim().slice(0, 48);

  // Prefer cached templates for low urgency; customize only high-urgency prompts
  if (urgency < 40) {
    return template.socratic_cards;
  }

  if (language === "ur") {
    return [
      {
        title: template.socratic_cards[0]?.title ?? "جذباتی محرک",
        question: `اس پیغام ("${snippet}…") میں کون سا جذبہ آپ کو فوری عمل پر مجبور کر رہا ہے؟`,
      },
      {
        title: template.socratic_cards[1]?.title ?? "ذریعہ",
        question: "کیا آپ یہی اطلاع کسی سرکاری ویب سائٹ، بینک ایپ، یا معروف عوامی چینل پر دیکھ سکتے ہیں؟",
      },
      {
        title: template.socratic_cards[2]?.title ?? "سیاق",
        question: "کیا آواز/سیاق عام اعلان جیسا ہے، یا شیئر کرنے کی جلدی زیادہ ہے؟",
      },
    ];
  }

  return [
    {
      title: template.socratic_cards[0]?.title ?? "Emotional trigger",
      question: `What emotion is this message ("${snippet}…") trying to create before you check further?`,
    },
    {
      title: template.socratic_cards[1]?.title ?? "Source check",
      question: "Can you find the same claim on an official website, bank app, or known public channel?",
    },
    {
      title: template.socratic_cards[2]?.title ?? "Context check",
      question: "Does the delivery sound like an ordinary announcement, or mainly pressure to forward fast?",
    },
  ];
}

export function analyzeWithBundledRulesModel(
  transcript: string,
  language: Language,
): Omit<AnalysisResult, "source"> {
  const urgency_score = computeOfflineUrgencyScore(transcript, language);
  const manipulation_triggers = detectTriggers(transcript, language, urgency_score);
  const socratic_cards = buildCards(transcript, language, urgency_score);
  const template = pickCachedTemplate(urgency_score, language);

  return {
    urgency_score,
    manipulation_triggers,
    socratic_cards,
    audio_explainer_script: template.audio_explainer_script,
    language,
    transcript,
  };
}
