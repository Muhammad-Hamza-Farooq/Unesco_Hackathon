"use client";

import type {
  AnalysisResult,
  AuthenticitySummary,
  VoiceAuthenticityResult,
} from "@/types/vora";
import { summarizeAuthenticity } from "@/lib/authenticity";

const VERDICT_COPY: Record<
  AuthenticitySummary["verdict"],
  { label: string; blurb: string; tone: string; bar: string }
> = {
  likely_fake: {
    label: "Likely fake / manipulative",
    blurb: "Several warning signs line up. Do not act on this without verifying.",
    tone: "border-red-300 bg-red-50 text-red-800",
    bar: "bg-red-500",
  },
  suspicious: {
    label: "Suspicious — be careful",
    blurb: "Some warning signs are present. Slow down and double-check before trusting it.",
    tone: "border-amber-300 bg-amber-50 text-amber-800",
    bar: "bg-amber-500",
  },
  looks_authentic: {
    label: "No strong warning signs",
    blurb: "The checks that ran found little to worry about — but stay alert and verify anything important.",
    tone: "border-emerald-300 bg-emerald-50 text-emerald-800",
    bar: "bg-emerald-500",
  },
  inconclusive: {
    label: "Not enough to judge",
    blurb: "We couldn't gather enough signal to give a verdict.",
    tone: "border-slate-300 bg-slate-50 text-slate-700",
    bar: "bg-slate-400",
  },
};

interface FakeAudioReportProps {
  analysis: AnalysisResult | null;
  voiceCheck: VoiceAuthenticityResult | null;
}

export function FakeAudioReport({ analysis, voiceCheck }: FakeAudioReportProps) {
  const summary = summarizeAuthenticity(analysis, voiceCheck);
  const c = VERDICT_COPY[summary.verdict];

  return (
    <div className={`rounded-xl border p-4 ${c.tone}`}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Is this audio fake?</h3>
        <span className="text-lg font-bold">{summary.score}/100</span>
      </div>
      <p className="text-sm font-medium">{c.label}</p>
      <p className="mt-1 text-sm opacity-90">{c.blurb}</p>

      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/70">
        <div
          className={`h-full rounded-full ${c.bar}`}
          style={{ width: `${summary.score}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] opacity-70">Fake / manipulation risk</p>

      <div className="mt-3">
        <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
          Issues found in this clip
        </p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {summary.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </div>

      <p className="mt-3 rounded-lg bg-white/60 p-2 text-xs">
        {summary.heuristicOnly ? (
          <>
            <strong>Offline mode:</strong> only simple rule-of-thumb checks on the
            message ran. The AI-voice check needs an internet connection.
          </>
        ) : (
          <>
            This combines three checks — AI-voice, audio quality, and the message
            itself. It is guidance, <strong>not proof</strong>. When unsure, verify
            on a channel you already trust.
          </>
        )}
      </p>
    </div>
  );
}
