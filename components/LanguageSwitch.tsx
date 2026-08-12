"use client";

import { t } from "@/lib/i18n";
import type { Language } from "@/types/vora";

interface LanguageSwitchProps {
  language: Language;
  onChange: (language: Language) => void;
}

export function LanguageSwitch({ language, onChange }: LanguageSwitchProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-medium text-slate-600">{t(language, "languageLabel")}:</span>
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => onChange("en")}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            language === "en"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
          aria-pressed={language === "en"}
        >
          {t(language, "english")}
        </button>
        <button
          type="button"
          onClick={() => onChange("ur")}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            language === "ur"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
          aria-pressed={language === "ur"}
        >
          {t(language, "urdu")}
        </button>
      </div>
    </div>
  );
}
