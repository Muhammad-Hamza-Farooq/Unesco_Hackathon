"use client";

import type { Language } from "@/types/vora";

function pickVoice(language: Language): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const locale = language === "ur" ? "ur" : "en";
  const exact = voices.find((v) => v.lang.toLowerCase().startsWith(locale));
  if (exact) return exact;

  if (language === "ur") {
    return (
      voices.find((v) => /urdu|pakistan/i.test(`${v.name} ${v.lang}`)) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("hi")) ??
      null
    );
  }

  return voices.find((v) => v.lang.toLowerCase().startsWith("en")) ?? voices[0] ?? null;
}

export function browserTtsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakWithBrowserTts(
  text: string,
  language: Language,
  handlers?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
): SpeechSynthesisUtterance | null {
  if (!browserTtsSupported() || !text.trim()) {
    handlers?.onError?.();
    return null;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === "ur" ? "ur-PK" : "en-US";
  utterance.rate = language === "ur" ? 0.95 : 1;
  const voice = pickVoice(language);
  if (voice) utterance.voice = voice;

  utterance.onstart = () => handlers?.onStart?.();
  utterance.onend = () => handlers?.onEnd?.();
  utterance.onerror = () => handlers?.onError?.();

  // Some browsers load voices asynchronously
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) {
    window.speechSynthesis.onvoiceschanged = () => {
      const delayedVoice = pickVoice(language);
      if (delayedVoice) utterance.voice = delayedVoice;
      window.speechSynthesis.speak(utterance);
    };
  } else {
    window.speechSynthesis.speak(utterance);
  }

  return utterance;
}

export function stopBrowserTts(): void {
  if (browserTtsSupported()) {
    window.speechSynthesis.cancel();
  }
}
