"use client";

import { useCallback, useEffect, useState } from "react";
import type { AnalysisResult, Language, VoiceAuthenticityResult } from "@/types/vora";
import {
  buildOfflineAnalysis,
  extractOfflineTranscript,
} from "@/lib/offline-heuristic";
import {
  addToQueue,
  createQueueId,
  listQueue,
  removeFromQueue,
} from "@/lib/offline-queue";

export async function checkVoiceAuthenticity(
  audioBlob: Blob,
): Promise<VoiceAuthenticityResult> {
  try {
    const formData = new FormData();
    formData.append("file", audioBlob, "voice-note.webm");
    const res = await fetch("/api/voice-check", { method: "POST", body: formData });
    if (!res.ok) throw new Error("voice-check failed");
    return (await res.json()) as VoiceAuthenticityResult;
  } catch {
    return {
      available: false,
      aiProbability: null,
      verdict: "unavailable",
      detail: "Voice authenticity check unavailable",
    };
  }
}

/** Known transcripts for bundled demo WAVs (browser STT cannot read file blobs). */
export const DEMO_TRANSCRIPTS = {
  real: {
    en: "Hello, this is a normal voice note about meeting tomorrow afternoon.",
    ur: "السلام علیکم، یہ کل دوپہر کی میٹنگ کے بارے میں ایک عام وائس نوٹ ہے۔",
  },
  fake: {
    en: "Share immediately! Emergency ATM shutdown today. Forward this now before your account locks!",
    ur: "فوری طور پر شیئر کریں! آج ATM بند ہو رہا ہے۔ ابھی فارورڈ کریں ورنہ اکاؤنٹ لاک ہو جائے گا!",
  },
} as const;

export async function runOnlinePipeline(
  audioBlob: Blob,
  language: Language,
  queueId?: string,
  knownTranscript?: string,
): Promise<{
  analysis: AnalysisResult;
  audioUrl: string | null;
  voiceCheckPromise: Promise<VoiceAuthenticityResult>;
}> {
  // Start voice check in parallel; caller can await later so UI can show
  // Socratic cards while the (possibly cold) model loads.
  const voiceCheckPromise = checkVoiceAuthenticity(audioBlob);

  // Prefer known demo transcript → browser STT → optional Whisper
  let transcript = knownTranscript?.trim() ?? "";
  let detectedLanguage: Language = language;

  if (!transcript) {
    try {
      transcript = await extractOfflineTranscript(audioBlob, language);
    } catch {
      transcript = "";
    }
  }

  // If browser STT is weak, still try optional Whisper endpoint
  if (!transcript.trim()) {
    const formData = new FormData();
    formData.append("file", audioBlob, "voice-note.webm");
    formData.append("language", language);

    const transcribeRes = await fetch("/api/transcribe", {
      method: "POST",
      body: formData,
    });

    if (!transcribeRes.ok) {
      throw new Error("Transcription failed");
    }

    const data = (await transcribeRes.json()) as {
      transcript: string;
      detectedLanguage: Language;
    };
    transcript = data.transcript;
    detectedLanguage = data.detectedLanguage;
  }

  if (!transcript.trim()) {
    throw new Error(
      "Could not transcribe this clip. Try a demo button, speak via mic, or set OPENAI_API_KEY for Whisper.",
    );
  }

  const analyzeRes = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transcript,
      language: detectedLanguage,
      queueId,
    }),
  });

  if (!analyzeRes.ok) {
    throw new Error("Analysis failed");
  }

  const analysis = (await analyzeRes.json()) as AnalysisResult;

  // Browser TTS handles playback client-side; optional cloud TTS if configured
  let audioUrl: string | null = null;
  try {
    const speakRes = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: analysis.audio_explainer_script,
        language: analysis.language,
      }),
    });
    if (speakRes.ok) {
      audioUrl = URL.createObjectURL(await speakRes.blob());
    }
  } catch {
    audioUrl = null;
  }

  return { analysis, audioUrl, voiceCheckPromise };
}

export async function runOfflinePipeline(
  audioBlob: Blob,
  language: Language,
  knownTranscript?: string,
): Promise<{ analysis: AnalysisResult; queueId: string }> {
  let transcript = knownTranscript?.trim() ?? "";
  if (!transcript) {
    transcript = await extractOfflineTranscript(audioBlob, language);
  }
  if (!transcript.trim()) {
    throw new Error(
      "Could not transcribe offline. Use a demo clip or record with the microphone.",
    );
  }
  const analysis = buildOfflineAnalysis(transcript, language);
  const queueId = createQueueId();

  await addToQueue({
    id: queueId,
    audioBlob,
    createdAt: Date.now(),
    language,
    heuristicResult: {
      urgency_score: analysis.urgency_score,
      source: analysis.source,
    },
  });

  await fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...analysis,
      queueId,
      status: "pending",
    }),
  }).catch(() => undefined);

  return { analysis: { ...analysis, id: queueId }, queueId };
}

export async function drainOfflineQueue(
  onUpgrade: (result: AnalysisResult, audioUrl: string | null) => void,
): Promise<void> {
  const queue = await listQueue();
  for (const item of queue) {
    try {
      const { analysis, audioUrl } = await runOnlinePipeline(
        item.audioBlob,
        item.language,
        item.id,
      );
      onUpgrade(analysis, audioUrl);
      await removeFromQueue(item.id);
    } catch (error) {
      console.error("Queue drain failed for", item.id, error);
    }
  }
}

export function useElderGuard() {
  const [isElderGuard, setIsElderGuard] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("vora-elderguard");
    if (stored === "true") {
      setIsElderGuard(true);
    }
  }, []);

  const toggleElderGuard = useCallback((value: boolean) => {
    setIsElderGuard(value);
    localStorage.setItem("vora-elderguard", String(value));
  }, []);

  return { isElderGuard, toggleElderGuard };
}
