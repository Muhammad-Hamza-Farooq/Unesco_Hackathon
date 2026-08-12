"use client";

import { useCallback, useEffect, useState } from "react";
import { AudioDropzone } from "@/components/AudioDropzone";
import { AudioExplainerPlayer } from "@/components/AudioExplainerPlayer";
import { ConnectivityBanner } from "@/components/ConnectivityBanner";
import { ElderGuardToggle } from "@/components/ElderGuardToggle";
import { ElderGuardView } from "@/components/ElderGuardView";
import { FakeAudioReport } from "@/components/FakeAudioReport";
import { HowToSpotFakeAudio } from "@/components/HowToSpotFakeAudio";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { OfflineFallbackCard } from "@/components/OfflineFallbackCard";
import { SocraticCardDeck } from "@/components/SocraticCardDeck";
import { UrgencyMeter } from "@/components/UrgencyMeter";
import { VoiceAuthenticityCard } from "@/components/VoiceAuthenticityCard";
import {
  DEMO_TRANSCRIPTS,
  drainOfflineQueue,
  runOfflinePipeline,
  runOnlinePipeline,
  useElderGuard,
} from "@/lib/analysis-service";
import { useConnectivity } from "@/lib/connectivity";
import { getDirection, t } from "@/lib/i18n";
import { formatSourceLabel } from "@/lib/source-label";
import type {
  AnalysisHistoryRecord,
  AnalysisResult,
  Language,
  VoiceAuthenticityResult,
} from "@/types/vora";

export default function HomePage() {
  const [language, setLanguage] = useState<Language>("en");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [voiceCheck, setVoiceCheck] = useState<VoiceAuthenticityResult | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isVoiceChecking, setIsVoiceChecking] = useState(false);
  const [isQueued, setIsQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AnalysisHistoryRecord[]>([]);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);

  const connectivity = useConnectivity();
  const { isElderGuard, toggleElderGuard } = useElderGuard();

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch("/api/history");
      if (response.ok) {
        const data = (await response.json()) as { history: AnalysisHistoryRecord[] };
        setHistory(data.history);
      }
    } catch {
      // History is optional when offline
    }
  }, []);

  const deleteHistoryItem = useCallback(
    async (id: string) => {
      setHistory((prev) => prev.filter((h) => h.id !== id)); // optimistic
      try {
        await fetch(`/api/history?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      } catch {
        void loadHistory(); // restore truth on failure
      }
    },
    [loadHistory],
  );

  const clearHistory = useCallback(async () => {
    if (!window.confirm("Clear all analysis history? This cannot be undone.")) return;
    setHistory([]); // optimistic
    try {
      await fetch("/api/history", { method: "DELETE" });
    } catch {
      void loadHistory();
    }
  }, [loadHistory]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!connectivity.effectiveOnline) return;

    void drainOfflineQueue((upgraded, upgradedAudioUrl) => {
      setAnalysis(upgraded);
      setAudioUrl(upgradedAudioUrl);
      setIsQueued(false);
      void loadHistory();
    });
  }, [connectivity.effectiveOnline, loadHistory]);

  const processAudio = useCallback(
    async (blob: Blob, knownTranscript?: string) => {
      setIsProcessing(true);
      setIsVoiceChecking(false);
      setError(null);
      setPendingBlob(blob);
      setVoiceCheck(null);

      try {
        if (connectivity.effectiveOnline) {
          const {
            analysis: result,
            audioUrl: url,
            voiceCheckPromise,
          } = await runOnlinePipeline(blob, language, undefined, knownTranscript);
          setAnalysis(result);
          setAudioUrl(url);
          setIsQueued(false);
          if (result.language) setLanguage(result.language);
          setIsProcessing(false);
          // Voice model may be cold on first request — keep a clear wait message.
          setIsVoiceChecking(true);
          try {
            const vc = await voiceCheckPromise;
            setVoiceCheck(vc);
          } finally {
            setIsVoiceChecking(false);
          }
        } else {
          const { analysis: result } = await runOfflinePipeline(
            blob,
            language,
            knownTranscript,
          );
          setAnalysis(result);
          setAudioUrl(null);
          setVoiceCheck(null);
          setIsQueued(true);
          setIsProcessing(false);
        }
        await loadHistory();
      } catch (err) {
        setError(err instanceof Error ? err.message : t(language, "errorGeneric"));
        setIsProcessing(false);
        setIsVoiceChecking(false);
      }
    },
    [connectivity.effectiveOnline, language, loadHistory],
  );

  // Load one of the bundled demo audio clips (a real human recording or an
  // AI-generated one) and run it through the full pipeline, including the
  // voice-authenticity check.
  const loadDemoAudio = async (kind: "real" | "fake") => {
    setError(null);
    try {
      const url = kind === "real" ? "/audio/demo-real.wav" : "/audio/demo-fake.wav";
      const response = await fetch(url);
      if (!response.ok) throw new Error("Demo clip not found");
      const blob = await response.blob();
      const known = DEMO_TRANSCRIPTS[kind][language];
      await processAudio(blob, known);
    } catch {
      setError(t(language, "errorGeneric"));
      setIsProcessing(false);
    }
  };

  const handleOneTapVerify = async () => {
    if (pendingBlob) {
      await processAudio(pendingBlob);
      return;
    }
    await loadDemoAudio("fake");
  };

  return (
    <main
      className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50"
      dir={getDirection(language)}
    >
      <div className="mx-auto max-w-6xl px-4 py-8">
        <header className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">{t(language, "appTitle")}</h1>
            <p className="mt-1 text-slate-600">{t(language, "appSubtitle")}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <LanguageSwitch language={language} onChange={setLanguage} />
            <ElderGuardToggle
              language={language}
              enabled={isElderGuard}
              onChange={toggleElderGuard}
            />
          </div>
        </header>

        <div className="mb-6">
          <ConnectivityBanner
            language={language}
            isChecking={connectivity.isChecking}
            effectiveOnline={connectivity.effectiveOnline}
            simulateOffline={connectivity.simulateOffline}
            onSimulateOfflineChange={connectivity.setSimulateOffline}
          />
        </div>

        {isElderGuard ? (
          <ElderGuardView
            language={language}
            analysis={analysis}
            audioUrl={audioUrl}
            isQueued={isQueued}
            isProcessing={isProcessing}
            onOneTapVerify={handleOneTapVerify}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1">
              <h2 className="mb-4 text-lg font-semibold text-slate-900">
                {t(language, "analyze")}
              </h2>
              <AudioDropzone
                language={language}
                disabled={isProcessing}
                onAudioReady={processAudio}
                onLoadRealDemo={() => loadDemoAudio("real")}
                onLoadFakeDemo={() => loadDemoAudio("fake")}
              />
              {isProcessing && (
                <p className="mt-4 text-sm font-medium text-blue-700">{t(language, "processing")}</p>
              )}
              {isVoiceChecking && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
                  Voice model is loading from a cold state — please wait a little. First check can take up to a minute; later checks are faster.
                </p>
              )}
              {error && (
                <p className="mt-4 text-sm font-medium text-red-600" role="alert">
                  {error}
                </p>
              )}
              <div className="mt-6">
                <HowToSpotFakeAudio />
              </div>
            </section>

            <section className="space-y-6 lg:col-span-2">
              {analysis ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {t(language, "sourceLabel")}: {formatSourceLabel(language, analysis.source)}
                    </span>
                  </div>

                  <FakeAudioReport analysis={analysis} voiceCheck={voiceCheck} />

                  {voiceCheck && voiceCheck.available && (
                    <VoiceAuthenticityCard result={voiceCheck} language={language} />
                  )}

                  <UrgencyMeter score={analysis.urgency_score} language={language} />

                  {analysis.manipulation_triggers.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <h3 className="mb-2 font-semibold">{t(language, "manipulationTriggers")}</h3>
                      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                        {analysis.manipulation_triggers.map((trigger) => (
                          <li key={trigger}>{trigger}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.source === "offline_heuristic" || isQueued ? (
                    <OfflineFallbackCard
                      language={language}
                      analysis={analysis}
                      isQueued={isQueued}
                    />
                  ) : (
                    <>
                      <SocraticCardDeck cards={analysis.socratic_cards} language={language} />
                      <AudioExplainerPlayer
                        audioUrl={audioUrl}
                        script={analysis.audio_explainer_script}
                        language={language}
                      />
                    </>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
                  <p className="text-slate-600">
                    Upload a voice note, or load a real or fake demo clip to begin.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{t(language, "historyTitle")}</h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={clearHistory}
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
              >
                Clear all
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">{t(language, "noHistory")}</p>
          ) : (
            <ul className="space-y-3">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-1 rounded-lg border border-slate-100 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {item.transcript?.slice(0, 80) || "Voice note analysis"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(item.createdAt).toLocaleString()} · {item.language.toUpperCase()} ·{" "}
                      {formatSourceLabel(language, item.source)}
                      {item.status === "pending" ? " · pending" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-blue-700">
                      {t(language, "urgencyMeter")}: {item.urgencyScore}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteHistoryItem(item.id)}
                      aria-label="Delete this analysis"
                      title="Delete"
                      className="rounded-md border border-slate-200 px-2 py-1 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                    >
                      🗑
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
