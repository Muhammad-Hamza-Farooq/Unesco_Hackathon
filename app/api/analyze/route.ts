import { NextRequest, NextResponse } from "next/server";
import { analyzeTranscriptWithFallback } from "@/lib/analysis-pipeline";
import { ensureDatabase, saveAnalysisResult, upgradePendingAnalysis } from "@/lib/db/history";
import type { Language } from "@/types/vora";

export async function POST(request: NextRequest) {
  try {
    await ensureDatabase();

    let body: {
      transcript?: string;
      language?: Language;
      queueId?: string;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (!body.transcript?.trim()) {
      return NextResponse.json({ error: "transcript is required" }, { status: 400 });
    }

    const language: Language = body.language === "ur" ? "ur" : "en";
    const result = await analyzeTranscriptWithFallback(body.transcript.trim(), language);

    const saved = body.queueId
      ? await upgradePendingAnalysis(body.queueId, result)
      : await saveAnalysisResult(result, { status: "complete" });

    return NextResponse.json({
      ...result,
      id: saved?.id,
      source: result.source,
    });
  } catch (error) {
    console.error("Analyze route error:", error);
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
