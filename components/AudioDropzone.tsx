"use client";

import { useCallback, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import type { Language } from "@/types/vora";

interface AudioDropzoneProps {
  language: Language;
  disabled?: boolean;
  onAudioReady: (blob: Blob) => void;
  onLoadRealDemo?: () => void;
  onLoadFakeDemo?: () => void;
}

export function AudioDropzone({
  language,
  disabled = false,
  onAudioReady,
  onLoadRealDemo,
  onLoadFakeDemo,
}: AudioDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      if (file.type.startsWith("audio/") || file.name.match(/\.(mp3|wav|m4a|webm|ogg)$/i)) {
        onAudioReady(file);
      }
    },
    [onAudioReady],
  );

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        onAudioReady(blob);
        stream.getTracks().forEach((track) => track.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      alert(t(language, "errorGeneric"));
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  return (
    <div className="space-y-4">
      <div
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragActive ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-white"
        } ${disabled ? "opacity-60" : "cursor-pointer hover:border-blue-400"}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragActive(false);
          const file = event.dataTransfer.files[0];
          if (file) handleFile(file);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            inputRef.current?.click();
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.webm,.ogg"
          className="hidden"
          disabled={disabled}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        <p className="text-lg font-medium text-slate-800">{t(language, "dropAudio")}</p>
        <p className="mt-2 text-sm text-slate-500">{t(language, "uploadHint")}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={isRecording ? stopRecording : startRecording}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {isRecording ? t(language, "stopRecording") : t(language, "recordAudio")}
        </button>
        {onLoadRealDemo && (
          <button
            type="button"
            disabled={disabled}
            onClick={onLoadRealDemo}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
          >
            Load original (real) audio
          </button>
        )}
        {onLoadFakeDemo && (
          <button
            type="button"
            disabled={disabled}
            onClick={onLoadFakeDemo}
            className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-60"
          >
            Load fake (AI) audio
          </button>
        )}
      </div>
    </div>
  );
}
