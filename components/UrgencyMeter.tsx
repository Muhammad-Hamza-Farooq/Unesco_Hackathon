"use client";

import { t } from "@/lib/i18n";
import type { Language } from "@/types/vora";

interface UrgencyMeterProps {
  score: number;
  language: Language;
  elderMode?: boolean;
}

export function UrgencyMeter({ score, language, elderMode = false }: UrgencyMeterProps) {
  const clamped = Math.max(0, Math.min(100, score));

  return (
    <div
      className={`rounded-xl border p-4 ${
        elderMode
          ? "border-yellow-500 bg-zinc-900 text-white"
          : "border-slate-200 bg-white text-slate-900"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <h3 className={`font-semibold ${elderMode ? "text-xl text-yellow-300" : "text-base"}`}>
          {t(language, "urgencyMeter")}
        </h3>
        <span className={`font-bold ${elderMode ? "text-2xl text-yellow-300" : "text-lg text-blue-700"}`}>
          {clamped}
        </span>
      </div>
      <div
        className={`h-3 w-full overflow-hidden rounded-full ${elderMode ? "bg-zinc-700" : "bg-slate-100"}`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-label={t(language, "urgencyMeter")}
      >
        <div
          className={`h-full rounded-full transition-all ${
            clamped >= 70
              ? "bg-amber-500"
              : clamped >= 40
                ? "bg-orange-400"
                : elderMode
                  ? "bg-yellow-300"
                  : "bg-blue-500"
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <p className={`mt-2 ${elderMode ? "text-lg text-gray-200" : "text-sm text-slate-600"}`}>
        {language === "ur"
          ? "یہ اسکور بتاتا ہے کہ پیغام کتنا فوری یا جذباتی لگتا ہے — یہ کوئی حتمی فیصلہ نہیں۔"
          : "This score reflects how urgent or emotionally charged the message feels — not a final judgment."}
      </p>
    </div>
  );
}
