"use client";

import type { Language, VoiceAuthenticityResult } from "@/types/vora";

interface VoiceAuthenticityCardProps {
  result: VoiceAuthenticityResult;
  language: Language;
  elderMode?: boolean;
}

const COPY = {
  en: {
    title: "Voice authenticity",
    likely_ai: "This voice is likely AI-generated",
    likely_human: "No AI-voice signature detected",
    uncertain: "Uncertain — mixed signals",
    unavailable: "Voice check unavailable",
    scoreLabel: "AI-voice likelihood",
    badge: "Experimental",
    note: "Experimental — catches some AI-generated voices, not all. One signal, not proof. Always rely on the questions and context too.",
    unavailableNote:
      "Could not run the AI-voice check. Keep using the Socratic questions to think it through.",
  },
  ur: {
    title: "آواز کی اصلیت",
    likely_ai: "یہ آواز غالباً مصنوعی (AI) لگتی ہے",
    likely_human: "کوئی AI آواز کی نشانی نہیں ملی",
    uncertain: "غیر یقینی — ملے جلے اشارے",
    unavailable: "آواز کی جانچ دستیاب نہیں",
    scoreLabel: "AI آواز کا امکان",
    badge: "تجرباتی",
    note: "تجرباتی — کچھ مصنوعی آوازیں پکڑتا ہے، سب نہیں۔ یہ ایک اشارہ ہے، حتمی ثبوت نہیں۔ سوالات اور سیاق و سباق پر بھی بھروسا کریں۔",
    unavailableNote:
      "AI آواز کی جانچ نہیں ہو سکی۔ سوچنے کے لیے سقراطی سوالات کا استعمال جاری رکھیں۔",
  },
} as const;

export function VoiceAuthenticityCard({
  result,
  language,
  elderMode = false,
}: VoiceAuthenticityCardProps) {
  const c = COPY[language];
  const available = result.available && result.aiProbability !== null;
  const pct = available ? Math.round((result.aiProbability as number) * 100) : null;

  const tone =
    result.verdict === "likely_ai"
      ? { border: "border-red-300", bg: "bg-red-50", bar: "bg-red-500", text: "text-red-700" }
      : result.verdict === "likely_human"
        ? { border: "border-emerald-300", bg: "bg-emerald-50", bar: "bg-emerald-500", text: "text-emerald-700" }
        : result.verdict === "uncertain"
          ? { border: "border-amber-300", bg: "bg-amber-50", bar: "bg-amber-500", text: "text-amber-700" }
          : { border: "border-slate-200", bg: "bg-slate-50", bar: "bg-slate-400", text: "text-slate-600" };

  const headline = c[result.verdict];

  return (
    <div
      className={`rounded-xl border p-4 ${
        elderMode ? "border-yellow-500 bg-zinc-900 text-white" : `${tone.border} ${tone.bg}`
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className={`font-semibold ${elderMode ? "text-xl text-yellow-300" : "text-base text-slate-900"}`}>
            {c.title}
          </h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              elderMode ? "bg-yellow-300 text-black" : "bg-slate-200 text-slate-600"
            }`}
          >
            {c.badge}
          </span>
        </div>
        {pct !== null && (
          <span
            className={`font-bold ${elderMode ? "text-2xl text-yellow-300" : `text-lg ${tone.text}`}`}
          >
            {pct}%
          </span>
        )}
      </div>

      <p className={`mb-3 font-medium ${elderMode ? "text-lg text-gray-100" : `text-sm ${tone.text}`}`}>
        {headline}
      </p>

      {pct !== null && (
        <>
          <p className={`mb-1 ${elderMode ? "text-base text-gray-300" : "text-xs text-slate-500"}`}>
            {c.scoreLabel}
          </p>
          <div
            className={`h-3 w-full overflow-hidden rounded-full ${elderMode ? "bg-zinc-700" : "bg-white"}`}
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label={c.scoreLabel}
          >
            <div
              className={`h-full rounded-full transition-all ${elderMode ? "bg-yellow-300" : tone.bar}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </>
      )}

      <p className={`mt-3 ${elderMode ? "text-base text-gray-300" : "text-xs text-slate-500"}`}>
        {available ? c.note : c.unavailableNote}
      </p>
    </div>
  );
}
