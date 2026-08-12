import { NextRequest, NextResponse } from "next/server";
import { transcribeAudioWithFallback } from "@/lib/whisper";
import type { Language } from "@/types/vora";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const fallbackLanguage = (formData.get("language") as Language) ?? "en";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await transcribeAudioWithFallback(
      buffer,
      file.name || "audio.webm",
      fallbackLanguage,
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Transcribe route error:", error);
    return NextResponse.json({ error: "Transcription failed" }, { status: 500 });
  }
}
