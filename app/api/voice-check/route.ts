import { NextRequest, NextResponse } from "next/server";
import { detectVoiceAuthenticity } from "@/lib/elevenlabs";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await detectVoiceAuthenticity(
      buffer,
      file.name || "voice-note.webm",
      file.type || "audio/webm",
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Voice-check route error:", error);
    return NextResponse.json(
      {
        available: false,
        aiProbability: null,
        verdict: "unavailable",
        detail: "Voice authenticity check failed",
      },
      { status: 200 },
    );
  }
}
