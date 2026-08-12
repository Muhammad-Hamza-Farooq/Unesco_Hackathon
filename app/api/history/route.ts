import { NextRequest, NextResponse } from "next/server";
import {
  clearAnalysisHistory,
  deleteAnalysisHistory,
  ensureDatabase,
  listAnalysisHistory,
  saveAnalysisResult,
} from "@/lib/db/history";
import type { AnalysisResult } from "@/types/vora";

export async function GET() {
  try {
    await ensureDatabase();
    const history = await listAnalysisHistory(20);
    return NextResponse.json({ history });
  } catch (error) {
    console.error("History route error:", error);
    return NextResponse.json({ error: "Failed to load history" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureDatabase();
    const body = (await request.json()) as AnalysisResult & {
      queueId?: string;
      status?: "pending" | "complete";
    };

    const saved = await saveAnalysisResult(body, {
      queueId: body.queueId,
      status: body.status ?? (body.source === "offline_heuristic" ? "pending" : "complete"),
    });

    return NextResponse.json(saved);
  } catch (error) {
    console.error("History save error:", error);
    return NextResponse.json({ error: "Failed to save history" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureDatabase();
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      await deleteAnalysisHistory(id);
    } else {
      await clearAnalysisHistory();
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("History delete error:", error);
    return NextResponse.json({ error: "Failed to delete history" }, { status: 500 });
  }
}
