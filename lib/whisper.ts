import OpenAI, { toFile } from "openai";
import type { Language, TranscriptionResult } from "@/types/vora";

function getClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }
  return new OpenAI({ apiKey });
}

function normalizeLanguage(value?: string | null): Language {
  if (!value) return "en";
  const lower = value.toLowerCase();
  if (lower.startsWith("ur") || lower.includes("urdu")) return "ur";
  return "en";
}

export async function transcribeAudio(
  audioBuffer: Buffer,
  filename: string,
): Promise<TranscriptionResult> {
  const client = getClient();
  const file = await toFile(audioBuffer, filename);

  const transcription = await client.audio.transcriptions.create({
    file,
    model: "whisper-1",
    response_format: "verbose_json",
  });

  const transcript = transcription.text?.trim() ?? "";
  const detectedLanguage = normalizeLanguage(
    "language" in transcription ? (transcription.language as string) : undefined,
  );

  return { transcript, detectedLanguage };
}

export async function transcribeAudioWithFallback(
  audioBuffer: Buffer,
  filename: string,
  fallbackLanguage: Language = "en",
): Promise<TranscriptionResult> {
  if (!process.env.OPENAI_API_KEY) {
    // No Whisper key — return empty so the client can use a known demo
    // transcript or show a clear error (do not invent panic-message text).
    return {
      transcript: "",
      detectedLanguage: fallbackLanguage,
    };
  }

  try {
    return await transcribeAudio(audioBuffer, filename);
  } catch (error) {
    console.error("Whisper transcription failed:", error);
    return {
      transcript: "",
      detectedLanguage: fallbackLanguage,
    };
  }
}
