# VORA-Global — Master Build Prompt for Cursor

**Purpose of this file:** paste this entire document into Cursor (as a `.cursorrules`-style project brief, or as the first message in a Cursor Agent chat) to build the working VORA-Global prototype for the UNESCO Global MIL Youth Hackathon 2026. It encodes the product spec from `VORA_Global_Revised_Proposal.pdf`, cross-checked line-by-line against `UNESCO_Hackathon_Criteria_and_Requirements.pdf`, plus current (2026) technical decisions verified against live documentation. Nothing here is a guess — where the original proposal was vague ("Claude 3.5 Sonnet," "Whisper STT," generic TTS), this file pins exact packages, APIs, and versions that work today.

Read this whole file before writing code. Build in the phase order given. Do not skip Phase 0.

---

## 0. Non-Negotiable Constraints (from the UNESCO rubric — violating these loses points regardless of code quality)

1. **No true/false labeling, ever.** No badge, icon, or copy string anywhere in the UI may say "fake," "false," "verified," "real," or apply a boolean judgment to content. This is graded explicitly under Article 19 alignment and Theme Consistency. Every output must be framed as a *question the user should ask themselves*, not a verdict.
2. **The product is a MIL education tool, not a fact-checker or moderation system.** Nothing gets blocked, removed, or auto-flagged to a platform. VORA never contacts a third party about the user's content.
3. **Two pilot languages only for the live demo: Urdu and English.** Do not build placeholder support for Punjabi/Sindhi/Pashto — the proposal explicitly commits to naming that as roadmap, not shipped. Building fake/broken support for those languages would contradict the "honest scope" positioning that the proposal is banking its Feasibility score on.
4. **Offline behavior must be real, not simulated.** The rubric's Feasibility & Tech Depth criterion rewards "realistic execution roadmap" — a demo where toggling airplane mode does nothing (or crashes) directly contradicts the pitch script in Section 7 of the proposal, which stages a live offline→online toggle at 01:45–02:15.
5. **ElderGuard Mode must exist as a real, separately toggleable UI state**, not a CSS theme swap. It is named directly in the rubric's own "Impact & Inclusion" example text, so judges will look for it specifically.
6. **Every screen must degrade gracefully with zero content** — the demo device may have no signal in the room. Build the offline fallback first, not last.

---

## 1. What You're Building (one paragraph)

A Next.js Progressive Web App where a user pastes/uploads a short audio clip (a suspicious voice note). If online, the app transcribes it (speech-to-text), sends the transcript to an LLM with a locked Socratic-examiner system prompt, and renders the response as three interactive "Critical Thinking Cards" plus a 15-second TTS audio counter-explainer, in the same language as the input. If offline, a lightweight on-device heuristic scans for urgency/panic keywords, shows cached Socratic question templates, and queues the clip for full analysis once connectivity returns. A toggle switches the entire display between Standard Mode and ElderGuard Mode (large text, high contrast, 1-tap flow).

---

## 2. Tech Stack (pinned, with rationale)

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 (App Router), TypeScript | Matches the proposal's stated architecture; App Router is the current default and has first-party PWA guidance. |
| PWA / offline engine | **Serwist** (`@serwist/next`, `@serwist/precaching`, `@serwist/sw`) | `next-pwa` is unmaintained; its own docs now point developers to Serwist, and Next.js's official PWA guide recommends Serwist for full service-worker offline caching. Do not use `next-pwa`. |
| Local persistence | IndexedDB via `idb` | Stores the offline analysis queue, cached Socratic templates, and previously-analyzed results so they render with zero network. |
| Styling | Tailwind CSS | Fast to build two visually distinct modes (Standard vs ElderGuard) from one component tree. |
| Reasoning engine | Anthropic Claude API, model `claude-sonnet-4-6`, via **Structured Outputs** (`output_config.format` with a JSON Schema, or a forced tool call) | Guarantees schema-valid JSON every call — no regex parsing of a chat response, no retries on malformed output. This replaces the proposal's vague "Strict JSON" instruction-only approach with an actually-enforced contract. |
| Speech-to-text | OpenAI Whisper API (`whisper-1`) for the primary pipeline; **Web Speech API** (`SpeechRecognition`) as the local/offline heuristic path, English + Urdu where the browser supports it | Whisper handles noisy Urdu/English voice notes well; Web Speech API needs no network round-trip to the analysis backend and works as the "on-device keyword/urgency scan" described in the proposal's 3B fallback box. |
| Text-to-speech | ElevenLabs TTS API (Urdu is supported in its multilingual model; free tier covers hackathon-scale usage) | Matches the proposal's "native-dialect TTS explainer" requirement and its own honesty note in Section 3 that "TTS naturalness varies by provider" — ElevenLabs is the strongest current option for Urdu specifically. |
| Deployment | Vercel | Zero-config Next.js hosting; needed for the HTTPS requirement service workers enforce. |
| Env/secrets | `.env.local`, never committed | `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `ELEVENLABS_API_KEY` |

Do not substitute a different LLM, STT, or TTS provider without updating this table and the system prompt contract in Section 6 — the pitch deck and jury doc name these choices explicitly.

---

## 3. Directory Structure

Create exactly this layout. Empty folders should still be created with a placeholder file (`.gitkeep`) so the structure is visible in Cursor's file tree from step one.

```
vora-global/
├── app/
│   ├── layout.tsx                      # root layout, PWA manifest link, theme provider
│   ├── page.tsx                        # main analysis screen (mode-aware)
│   ├── globals.css
│   ├── manifest.ts                     # Web App Manifest (installable PWA)
│   ├── sw.ts                           # Serwist service worker source
│   ├── offline/
│   │   └── page.tsx                    # static offline fallback shell
│   └── api/
│       ├── analyze/
│       │   └── route.ts                # POST: transcript -> Claude Socratic pipeline
│       ├── transcribe/
│       │   └── route.ts                # POST: audio blob -> Whisper -> transcript
│       └── speak/
│           └── route.ts                # POST: script text -> ElevenLabs -> audio stream
├── components/
│   ├── AudioDropzone.tsx               # step 1: user drops/records a clip
│   ├── ConnectivityBanner.tsx          # shows online/offline state, drives the toggle
│   ├── UrgencyMeter.tsx                # Standard Mode dynamic urgency meter
│   ├── SocraticCard.tsx                # single Critical Thinking Card (reused both modes)
│   ├── SocraticCardDeck.tsx            # renders 3 cards, Standard layout
│   ├── AudioExplainerPlayer.tsx        # 15s TTS playback with waveform/progress
│   ├── ElderGuardToggle.tsx            # mode switch, persisted to localStorage
│   ├── ElderGuardView.tsx              # large-text, high-contrast, 1-tap layout
│   ├── OfflineFallbackCard.tsx         # local heuristic result + "queued" state
│   └── LanguageSwitch.tsx              # Urdu / English only — do not add more options
├── lib/
│   ├── anthropic.ts                    # Claude client + structured-output call wrapper
│   ├── socratic-prompt.ts              # the locked system prompt (Section 6) + JSON Schema
│   ├── whisper.ts                      # Whisper API wrapper
│   ├── elevenlabs.ts                   # TTS API wrapper
│   ├── offline-heuristic.ts            # keyword/urgency scoring for offline fallback
│   ├── offline-queue.ts                # IndexedDB queue: add/list/sync clips pending analysis
│   ├── connectivity.ts                 # navigator.onLine + active ping check hook
│   └── i18n.ts                         # ur/en string tables
├── data/
│   └── cached-socratic-templates.json  # pre-written question templates for offline mode
├── public/
│   ├── icons/                          # 192x192, 512x512 PWA icons
│   └── audio/                          # any bundled sample clips for the demo
├── types/
│   └── vora.ts                         # shared TypeScript types (see Section 7)
├── next.config.ts                      # wraps config with withSerwist()
├── .env.local.example
└── README.md                           # setup + demo script, mirrors Section 10 below
```

---

## 4. Build Phases (do these in order; each phase should be a working, demoable state)

### Phase 0 — Scaffold + offline shell (build this before any AI integration)
1. `npx create-next-app@latest vora-global` — TypeScript, Tailwind, App Router, `src/` off, ESLint on.
2. Install Serwist: `npm i @serwist/next @serwist/precaching && npm i -D @serwist/sw serwist`.
3. Wrap `next.config.ts` with `withSerwist()`. Set `disable: process.env.NODE_ENV === "development"` so caching doesn't fight you during dev, and `reloadOnOnline: false` so an in-progress analysis isn't nuked by a forced reload the moment the network returns.
4. Write `app/sw.ts` to precache the app shell and register a runtime cache strategy: `NetworkFirst` for `/api/*`, `CacheFirst` for static assets.
5. Build `app/offline/page.tsx` as the static fallback and wire it as the service worker's navigation fallback.
6. Build `ConnectivityBanner.tsx` using a real check, not just `navigator.onLine` (that flag is unreliable — it only reflects link-layer status, not actual reachability). Implement an active check: `fetch('/api/health', { method: 'HEAD' })` on an interval and on `online`/`offline` events, per `lib/connectivity.ts`.
7. **Checkpoint:** toggle DevTools → Network → Offline. The app shell must still load and show the offline page/banner, not a browser error.

### Phase 1 — Data contracts before AI calls
1. Write `types/vora.ts` with the shared shape (see Section 7).
2. Write `lib/socratic-prompt.ts`: the system prompt text (Section 6) plus a matching JSON Schema object, exported together so the prompt and schema can never drift apart silently.
3. Write `data/cached-socratic-templates.json`: 4–6 pre-written generic Socratic question sets (emotional trigger / source verification / acoustic context) in both languages, used only when offline.

### Phase 2 — Reasoning pipeline (online path)
1. `lib/anthropic.ts`: instantiate the Anthropic client server-side only (never expose `ANTHROPIC_API_KEY` to the client). Call `claude-sonnet-4-6` using **Structured Outputs** — either `output_config.format` with the JSON Schema, or a forced single-tool call (`tool_choice: {type: "tool", name: "socratic_analysis"}`) — so the response is guaranteed schema-valid JSON and needs no manual parsing/retry logic.
2. `app/api/analyze/route.ts`: accepts `{ transcript: string, language: "ur" | "en" }`, calls `lib/anthropic.ts`, returns the typed JSON.
3. `lib/whisper.ts` + `app/api/transcribe/route.ts`: accepts an audio blob, returns `{ transcript, detectedLanguage }`.
4. `lib/elevenlabs.ts` + `app/api/speak/route.ts`: accepts the `audio_explainer_script` string, returns streamed audio (mp3) in the requested language's voice.
5. Wire `AudioDropzone.tsx` → `/api/transcribe` → `/api/analyze` → `/api/speak`, rendering results into `SocraticCardDeck.tsx` and `AudioExplainerPlayer.tsx`.
6. **Checkpoint:** a real Urdu voice note produces 3 cards + playable 15s Urdu audio end to end.

### Phase 3 — Offline path (this is what makes Feasibility & Tech Depth score well)
1. `lib/offline-heuristic.ts`: a small keyword/regex scorer (panic phrases, urgency markers, forwarding pressure — in both Urdu and English) that produces a 0–100 `urgency_score` without any network call. This is intentionally simple; it exists to prove the "degraded but honest" fallback, not to match the LLM's quality.
2. `lib/offline-queue.ts`: on offline submission, store the raw audio (as a Blob in IndexedDB, via `idb`) plus a queue entry. When `ConnectivityBanner` detects the connection restored, automatically drain the queue through Phase 2's pipeline and update the UI in place.
3. `OfflineFallbackCard.tsx`: shows the heuristic urgency flag, a cached Socratic template pulled from `data/cached-socratic-templates.json`, and a visible "Queued — will run full analysis when back online" state.
4. **Checkpoint:** submit a clip in DevTools offline mode → see the heuristic result immediately → go back online → watch it auto-upgrade to the full 3-card result without the user resubmitting.

### Phase 4 — ElderGuard Mode
1. `ElderGuardToggle.tsx`: persists choice to `localStorage`, exposed at the top level of `app/page.tsx`.
2. `ElderGuardView.tsx`: same underlying data as Standard Mode, different presentation — large type scale (minimum 20px body / 32px headings), high-contrast palette, and a collapsed "1-Tap 15s Voice Verification" flow that combines drop → transcribe → play-audio-explainer into a single button press instead of the multi-step Standard flow.
3. **Checkpoint:** toggling ElderGuard mid-session preserves the current analysis and just re-renders it in the accessible layout.

### Phase 5 — Language handling
1. `lib/i18n.ts`: two string tables (`ur`, `en`) covering all UI chrome. Do not build a language switcher with more than these two options — that would contradict the proposal's own "honest scope" section.
2. Auto-detect language from Whisper's `detectedLanguage` and default the UI + TTS voice to match; allow manual override via `LanguageSwitch.tsx`.

### Phase 6 — Polish for the demo script
Build these last, in the order the 3-minute pitch video needs them (Section 7 of the proposal):
1. A pre-loaded sample "panicky ATM shutdown" Urdu voice note, bundled in `public/audio/`, for the 00:00–00:45 problem-establishment beat.
2. A visible, obvious way to trigger the offline→online toggle live on stage (a manual "simulate offline" dev toggle in the UI is acceptable and expected for a hackathon demo, in addition to real DevTools/airplane-mode testing).
3. Make sure ElderGuard Mode toggle is one visible, labeled control on the main screen — not buried in settings — since the pitch stages it as a discrete beat at 02:15–02:40.

---

## 5. Connectivity Check — Implementation Detail

`lib/connectivity.ts` should export a hook, not just read `navigator.onLine`:

```ts
export function useConnectivity() {
  // combine navigator.onLine as a fast first signal with an active
  // HEAD request to /api/health on an interval (e.g. every 8s) and
  // on the browser's 'online'/'offline' events, since navigator.onLine
  // reports link state, not actual API reachability.
}
```

`app/api/health/route.ts` — trivial route returning `200 OK`, used only as the reachability ping.

---

## 6. The Locked System Prompt (do not let the model improvise around this)

Store this exact text in `lib/socratic-prompt.ts` as `SOCRATIC_SYSTEM_PROMPT`. This is taken directly from the proposal's Developer Blueprint (Section 4) — do not rewrite it, only pair it with the enforced schema below so the output is guaranteed valid.

```
You are an expert Media & Information Literacy (MIL) evaluator for UNESCO.
Your mandate is NOT to declare whether content is "True" or "False".
Your goal is to perform Socratic Inoculation by analyzing input text/transcripts
for behavioral manipulation markers.

TASKS:
1. Calculate an 'urgency_score' (0-100) based on panic-inducing keywords
   (e.g. "share immediately", "emergency shutdown").
2. Identify 2-3 specific manipulation triggers (e.g. missing primary sources,
   lack of dates, artificial panic loops).
3. Formulate 3 Socratic questions that force the user to think critically:
   - Q1: Questioning the emotional trigger/motivation.
   - Q2: Questioning the missing official source/evidence.
   - Q3: Questioning the acoustic/contextual anomalies.
4. Write a 15-second audio explainer script in simple language suitable for
   local-dialect Text-To-Speech synthesis.

Respond ONLY in the requested language ("ur" or "en"), and never issue a
true/false verdict on the content itself — only surface questions and
observations for the user to reason through independently.
```

Pair it with a JSON Schema matching the proposal's Expected API JSON Response Schema (urgency_score, manipulation_triggers[2-3], socratic_cards[3] with title+question, audio_explainer_script), and pass that schema via Structured Outputs (`output_config.format`, type `json_schema`) or as a forced single tool call — see Section 2. This removes any need to parse free text or handle malformed JSON defensively.

---

## 7. Shared Types (`types/vora.ts`)

```ts
export type Language = "ur" | "en";

export interface SocraticCard {
  title: string;
  question: string;
}

export interface AnalysisResult {
  urgency_score: number;          // 0-100
  manipulation_triggers: string[]; // 2-3 items
  socratic_cards: SocraticCard[]; // exactly 3
  audio_explainer_script: string;
  language: Language;
  source: "full_pipeline" | "offline_heuristic"; // which path produced this
}

export interface QueuedClip {
  id: string;
  audioBlob: Blob;
  createdAt: number;
  language: Language;
  heuristicResult: Pick<AnalysisResult, "urgency_score" | "source">;
}
```

Keeping `source` on every result is deliberate: the UI should visibly label heuristic-only results as such, never silently present a lightweight guess with the same confidence as the full pipeline. That transparency is part of what the proposal's honesty framing is scored on.

---

## 8. Environment Variables

`.env.local.example`:
```
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
ELEVENLABS_API_KEY=
```
Never call any of these three APIs from a client component — all three wrapper files in `lib/` are imported only inside `app/api/*/route.ts` files, which run server-side.

---

## 9. What to Explicitly Avoid

- Do not add a "Fake/Real" badge, red/green indicator, or confidence-as-verdict UI anywhere — this directly contradicts Article 19 alignment, which both documents flag as a scored, named criterion.
- Do not silently degrade offline results to look identical to full-pipeline results — always show the `source` distinction from Section 7.
- Do not build a moderation/reporting/block feature. It is out of scope and the proposal explicitly disclaims it in Section 3 ("Not a moderation system").
- Do not add third or fourth languages to the live demo path. Roadmap mentions belong in the README/pitch deck copy, not in working UI.
- Do not use `next-pwa` — it's unmaintained; use Serwist per Section 2.

---

## 10. README.md contents to generate at the end

Include: setup steps (`npm install`, env vars, `npm run dev`), the demo script mapped to the pitch video timing table (Section 7 of the proposal), and a one-paragraph honest-limitations section mirroring Section 3 of the proposal (2 pilot languages, offline shell vs. connectivity-dependent full analysis, TTS quality caveat). Judges reading the repo should see the same honest framing as the pitch deck — consistency between the two is part of what the proposal's self-critical scoring (Section 6) is banking on.

---

## 11. Track & Rubric Cross-Check (for your own sanity check before submitting)

| Rubric criterion | What in this build satisfies it |
|---|---|
| Theme Consistency (20) | Locked Socratic system prompt (Sec. 6), no true/false UI anywhere (Sec. 9) |
| Innovation & Originality (20) | Voice-first input, dual online/offline pipeline, ElderGuard 1-tap mode |
| Feasibility & Tech Depth (20) | Real Serwist offline shell + IndexedDB queue + auto-resync (Phase 0 & 3), pinned current-gen stack (Sec. 2) |
| Impact & Inclusion (20) | ElderGuard Mode as a real toggle (Phase 4), Urdu full pipeline including native TTS |
| Clarity & Presentation (20) | Demo script order in Phase 6 matches the pitch video table exactly |

Build in this order, keep Phase 0 and Phase 3 (offline handling) non-negotiable even under time pressure — that's the piece most hackathon teams fake with a static screenshot, and it's the piece the rubric's "realistic execution roadmap" language is specifically testing for.
