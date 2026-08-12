"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { browserTtsSupported, speakWithBrowserTts, stopBrowserTts } from "@/lib/browser-tts";
import type { Language } from "@/types/vora";

interface AudioExplainerPlayerProps {
  audioUrl: string | null;
  script: string;
  language: Language;
  elderMode?: boolean;
}

export function AudioExplainerPlayer({
  audioUrl,
  script,
  language,
  elderMode = false,
}: AudioExplainerPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mode, setMode] = useState<"audio" | "browser" | "none">("none");

  useEffect(() => {
    stopBrowserTts();
    setIsPlaying(false);
    setProgress(0);
    if (audioUrl) {
      setMode("audio");
    } else if (browserTtsSupported() && script.trim()) {
      setMode("browser");
    } else {
      setMode("none");
    }
  }, [audioUrl, script, language]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || mode !== "audio") return;

    const onTimeUpdate = () => {
      if (audio.duration) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };
    const onEnded = () => {
      setIsPlaying(false);
      setProgress(100);
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
    };
  }, [audioUrl, mode]);

  useEffect(() => {
    return () => stopBrowserTts();
  }, []);

  const togglePlay = async () => {
    if (mode === "audio") {
      const audio = audioRef.current;
      if (!audio || !audioUrl) return;
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        stopBrowserTts();
        await audio.play();
        setIsPlaying(true);
      }
      return;
    }

    if (mode === "browser") {
      if (isPlaying) {
        stopBrowserTts();
        setIsPlaying(false);
        return;
      }
      speakWithBrowserTts(script, language, {
        onStart: () => {
          setIsPlaying(true);
          setProgress(15);
        },
        onEnd: () => {
          setIsPlaying(false);
          setProgress(100);
        },
        onError: () => {
          setIsPlaying(false);
          setMode("none");
        },
      });
    }
  };

  return (
    <section
      className={`rounded-xl border p-4 ${
        elderMode
          ? "border-yellow-500 bg-zinc-900 text-white"
          : "border-slate-200 bg-white text-slate-900"
      }`}
    >
      <h3 className={`mb-3 font-semibold ${elderMode ? "text-2xl text-yellow-300" : "text-lg"}`}>
        {t(language, "audioExplainer")}
      </h3>
      <p className={`mb-4 ${elderMode ? "text-xl text-gray-100" : "text-sm text-slate-600"}`}>
        {script}
      </p>
      {mode !== "none" ? (
        <>
          {mode === "audio" && audioUrl ? (
            <audio ref={audioRef} src={audioUrl} preload="metadata" />
          ) : null}
          <button
            type="button"
            onClick={togglePlay}
            className={`rounded-lg px-4 py-2 font-medium ${
              elderMode
                ? "bg-yellow-400 text-black hover:bg-yellow-300"
                : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
          >
            {isPlaying ? t(language, "pauseExplainer") : t(language, "playExplainer")}
          </button>
          <div
            className={`mt-3 h-2 overflow-hidden rounded-full ${elderMode ? "bg-zinc-700" : "bg-slate-100"}`}
          >
            <div
              className={`h-full ${elderMode ? "bg-yellow-300" : "bg-blue-500"}`}
              style={{ width: `${progress}%` }}
            />
          </div>
          {mode === "browser" && (
            <p className={`mt-2 ${elderMode ? "text-base text-gray-300" : "text-xs text-slate-500"}`}>
              {language === "ur"
                ? "براؤزر کی آواز استعمال ہو رہی ہے (کوئی TTS API key نہیں چاہیے)۔"
                : "Using browser voice (no TTS API key required)."}
            </p>
          )}
        </>
      ) : (
        <p className={elderMode ? "text-lg text-gray-300" : "text-sm text-slate-500"}>
          {language === "ur"
            ? "آڈیو پلی بیک دستیاب نہیں — اسکرپٹ اوپر پڑھیں۔"
            : "Audio playback unavailable — read the script above."}
        </p>
      )}
    </section>
  );
}
