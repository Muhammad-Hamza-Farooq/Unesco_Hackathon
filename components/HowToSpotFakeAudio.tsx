"use client";

import { useState } from "react";

const SIGNS = [
  {
    icon: "🤖",
    title: "The voice sounds “too perfect”",
    body: "AI voices are often unusually smooth and even — no stumbles, no breathing, flat emotion. Real people vary their pace and volume.",
  },
  {
    icon: "✂️",
    title: "Odd cuts or jumps",
    body: "Sudden silences, clicks, or the background noise changing mid-sentence can mean the audio was edited or stitched together.",
  },
  {
    icon: "⏰",
    title: "It pressures you to hurry",
    body: "“Act now”, “last chance”, “don’t tell anyone”. Real institutions give you time and never rush you into sending money or codes.",
  },
  {
    icon: "🏦",
    title: "No way to verify it",
    body: "No official source, date, or reference you can independently check. If you can’t confirm it on a bank/government website, treat it as suspect.",
  },
  {
    icon: "😱",
    title: "It plays on strong emotion",
    body: "Fear, panic, excitement (“you won!”). Scam audio is designed to make you act before you think.",
  },
  {
    icon: "☎️",
    title: "Verify on a channel you trust",
    body: "Hang up and call the person or institution back on a number you already know — not one from the message.",
  },
];

export function HowToSpotFakeAudio() {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 font-semibold text-blue-900">
          <span aria-hidden>🛡️</span> How to spot fake audio
        </span>
        <span className="text-blue-700">{open ? "▲ Hide" : "▼ Learn"}</span>
      </button>

      {open && (
        <>
          <p className="mt-3 text-sm text-blue-900">
            No single test is proof. Look for <strong>several</strong> of these warning
            signs together — and when in doubt, slow down and verify.
          </p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {SIGNS.map((s) => (
              <li
                key={s.title}
                className="rounded-lg border border-blue-100 bg-white p-3"
              >
                <p className="font-medium text-slate-900">
                  <span aria-hidden className="mr-1">{s.icon}</span>
                  {s.title}
                </p>
                <p className="mt-1 text-sm text-slate-600">{s.body}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-lg bg-blue-100 p-2 text-xs text-blue-900">
            Remember: most scams use a <strong>real-sounding voice</strong> with a{" "}
            <strong>fake message</strong>. The words matter more than the voice.
          </p>
        </>
      )}
    </div>
  );
}
