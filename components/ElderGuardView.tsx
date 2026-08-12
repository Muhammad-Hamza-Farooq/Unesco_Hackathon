"use client";

import { t } from "@/lib/i18n";
import type { AnalysisResult, Language } from "@/types/vora";
import { SocraticCardDeck } from "@/components/SocraticCardDeck";
import { UrgencyMeter } from "@/components/UrgencyMeter";
import { AudioExplainerPlayer } from "@/components/AudioExplainerPlayer";
import { OfflineFallbackCard } from "@/components/OfflineFallbackCard";

interface ElderGuardViewProps {
  language: Language;
  analysis: AnalysisResult | null;
  audioUrl: string | null;
  isQueued: boolean;
  isProcessing: boolean;
  onOneTapVerify: () => void;
}

export function ElderGuardView({
  language,
  analysis,
  audioUrl,
  isQueued,
  isProcessing,
  onOneTapVerify,
}: ElderGuardViewProps) {
  return (
    <div className="rounded-2xl bg-black p-6 text-white shadow-xl">
      <div className="mb-6 flex flex-col gap-4">
        <h2 className="text-3xl font-bold text-yellow-300">{t(language, "elderGuardMode")}</h2>
        <button
          type="button"
          onClick={onOneTapVerify}
          disabled={isProcessing}
          className="rounded-2xl bg-yellow-400 px-6 py-5 text-xl font-bold text-black transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isProcessing ? t(language, "processing") : t(language, "oneTapVerify")}
        </button>
      </div>

      {analysis && (
        <div className="space-y-6">
          <UrgencyMeter score={analysis.urgency_score} language={language} elderMode />
          {analysis.source === "offline_heuristic" || isQueued ? (
            <OfflineFallbackCard
              language={language}
              analysis={analysis}
              isQueued={isQueued}
              elderMode
            />
          ) : (
            <>
              <SocraticCardDeck cards={analysis.socratic_cards} language={language} elderMode />
              <AudioExplainerPlayer
                audioUrl={audioUrl}
                script={analysis.audio_explainer_script}
                language={language}
                elderMode
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
