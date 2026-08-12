import { NextRequest, NextResponse } from "next/server";
import { synthesizeExplainerWithFallback } from "@/lib/elevenlabs";
import type { Language } from "@/types/vora";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      text?: string;
      language?: Language;
    };

    if (!body.text?.trim()) {
      return NextResponse.json({ error: "text is required" }, { status: 400 });
    }

    const language: Language = body.language === "ur" ? "ur" : "en";
    const audioBuffer = await synthesizeExplainerWithFallback(body.text.trim(), language);

    if (!audioBuffer) {
      return NextResponse.json(
        { error: "TTS unavailable — configure ELEVENLABS_API_KEY" },
        { status: 503 },
      );
    }

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Speak route error:", error);
    return NextResponse.json({ error: "TTS failed" }, { status: 500 });
  }
}
