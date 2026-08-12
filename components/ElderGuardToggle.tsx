"use client";

import { t } from "@/lib/i18n";
import type { Language } from "@/types/vora";

interface ElderGuardToggleProps {
  language: Language;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

export function ElderGuardToggle({ language, enabled, onChange }: ElderGuardToggleProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!enabled)}
      aria-pressed={enabled}
      className={`rounded-xl px-4 py-3 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${
        enabled
          ? "bg-black text-yellow-300 ring-yellow-400 focus:ring-yellow-400"
          : "bg-white text-slate-800 ring-blue-500 focus:ring-blue-500 border border-slate-200"
      }`}
    >
      {enabled ? t(language, "elderGuardMode") : t(language, "standardMode")}
    </button>
  );
}
