"use client";

import type { SocraticCard as SocraticCardType } from "@/types/vora";
import type { Language } from "@/types/vora";

interface SocraticCardProps {
  card: SocraticCardType;
  index: number;
  elderMode?: boolean;
}

export function SocraticCard({ card, index, elderMode = false }: SocraticCardProps) {
  return (
    <article
      className={`rounded-xl border p-4 shadow-sm ${
        elderMode
          ? "border-yellow-500 bg-zinc-900 text-white"
          : "border-slate-200 bg-white text-slate-900"
      }`}
    >
      <div
        className={`mb-2 inline-flex h-8 w-8 items-center justify-center rounded-full font-bold ${
          elderMode ? "bg-yellow-400 text-black" : "bg-blue-100 text-blue-700"
        }`}
      >
        {index + 1}
      </div>
      <h4 className={`mb-2 font-semibold ${elderMode ? "text-2xl text-yellow-300" : "text-lg"}`}>
        {card.title}
      </h4>
      <p className={elderMode ? "text-xl leading-relaxed text-gray-100" : "text-base leading-relaxed text-slate-700"}>
        {card.question}
      </p>
    </article>
  );
}

interface SocraticCardDeckProps {
  cards: SocraticCardType[];
  language: Language;
  elderMode?: boolean;
}

export function SocraticCardDeck({ cards, language, elderMode = false }: SocraticCardDeckProps) {
  return (
    <section aria-label={language === "ur" ? "تنقیدی سوچ کارڈز" : "Critical thinking cards"}>
      <div className="mb-3">
        <h3 className={`font-semibold ${elderMode ? "text-2xl text-yellow-300" : "text-lg text-slate-900"}`}>
          {language === "ur" ? "تنقیدی سوچ کارڈز" : "Critical Thinking Cards"}
        </h3>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((card, index) => (
          <SocraticCard key={`${card.title}-${index}`} card={card} index={index} elderMode={elderMode} />
        ))}
      </div>
    </section>
  );
}
