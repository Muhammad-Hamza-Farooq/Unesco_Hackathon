"use client";

import { t } from "@/lib/i18n";
import type { AnalysisResult, Language } from "@/types/vora";
import { SocraticCardDeck } from "@/components/SocraticCardDeck";

interface OfflineFallbackCardProps {
  language: Language;
  analysis: AnalysisResult;
  isQueued: boolean;
  elderMode?: boolean;
}

export function OfflineFallbackCard({
  language,
  analysis,
  isQueued,
  elderMode = false,
}: OfflineFallbackCardProps) {
  return (
    <section
      className={`rounded-xl border p-4 ${
        elderMode
          ? "border-yellow-500 bg-zinc-900 text-white"
          : "border-amber-200 bg-amber-50 text-amber-950"
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
            elderMode ? "bg-yellow-400 text-black" : "bg-amber-200 text-amber-900"
          }`}
        >
          {t(language, "offlineHeuristicLabel")}
        </span>
        {isQueued && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              elderMode ? "bg-white text-black" : "bg-white text-amber-900"
            }`}
          >
            {t(language, "queuedForAnalysis")}
          </span>
        )}
      </div>

      <p className={`mb-4 ${elderMode ? "text-xl text-gray-100" : "text-sm"}`}>
        {language === "ur"
          ? "یہ نتیجہ آف لائن رہنمائی ہے — مکمل تجزیہ آن لائن ہونے پر خود بخود اپ گریڈ ہوگا۔"
          : "This is offline guidance only — full analysis will auto-upgrade when you're back online."}
      </p>

      <div className="mb-4">
        <h4 className={`mb-2 font-semibold ${elderMode ? "text-xl text-yellow-300" : ""}`}>
          {t(language, "manipulationTriggers")}
        </h4>
        <ul className={`list-disc space-y-1 pl-5 ${elderMode ? "text-lg" : "text-sm"}`}>
          {analysis.manipulation_triggers.map((trigger) => (
            <li key={trigger}>{trigger}</li>
          ))}
        </ul>
      </div>

      <SocraticCardDeck cards={analysis.socratic_cards} language={language} elderMode={elderMode} />
    </section>
  );
}
