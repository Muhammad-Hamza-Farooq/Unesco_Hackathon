"use client";

import { t } from "@/lib/i18n";
import type { Language } from "@/types/vora";

interface ConnectivityBannerProps {
  language: Language;
  isChecking: boolean;
  effectiveOnline: boolean;
  simulateOffline: boolean;
  onSimulateOfflineChange: (value: boolean) => void;
}

export function ConnectivityBanner({
  language,
  isChecking,
  effectiveOnline,
  simulateOffline,
  onSimulateOfflineChange,
}: ConnectivityBannerProps) {
  const statusText = isChecking
    ? t(language, "checkingConnection")
    : effectiveOnline
      ? t(language, "online")
      : t(language, "offline");

  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        effectiveOnline
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-amber-200 bg-amber-50 text-amber-900"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              effectiveOnline ? "bg-emerald-500" : "bg-amber-500"
            }`}
            aria-hidden="true"
          />
          <span className="text-sm font-medium">{statusText}</span>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={simulateOffline}
            onChange={(event) => onSimulateOfflineChange(event.target.checked)}
            className="h-4 w-4 rounded border-gray-300"
          />
          {t(language, "simulateOffline")}
        </label>
      </div>
    </div>
  );
}
