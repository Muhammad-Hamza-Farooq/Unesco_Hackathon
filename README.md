# VORA-Global

Voice-first Media & Information Literacy (MIL) PWA for the UNESCO Global MIL Youth Hackathon 2026.

VORA helps users analyze suspicious voice notes through **Socratic questioning** — never true/false labeling. It supports **Urdu and English**, works **offline with honest degraded guidance**, and includes **ElderGuard Mode** for accessible large-text use.

## Setup

```bash
npm install
cp .env.local.example .env.local
# Add API keys (optional for local demo — fallbacks exist without keys)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini Socratic analysis (required for full online analysis) |
| `GEMINI_MODEL` | Optional model override (default `gemini-2.0-flash`) |
| `OPENAI_API_KEY` | Optional Whisper transcription (browser STT used by default) |
| `ELEVENLABS_API_KEY` | Optional cloud TTS (browser speech used by default) |
| `ANTHROPIC_API_KEY` | Optional legacy Claude path (unused if Gemini is set) |
| `DATABASE_URL` | SQLite path (default `file:./data/vora.db`) |

### Database

Local SQLite is created automatically at `./data/vora.db`. To migrate later to Supabase/Postgres, swap `DATABASE_URL` to your Supabase connection string and use the same Drizzle schema in `lib/db/schema.ts`.

```bash
npm run db:push
```

## Demo script (3-minute pitch)

| Time | Action |
|---|---|
| 0:00–0:45 | Load demo clip → show panicky ATM shutdown Urdu transcript analysis |
| 0:45–1:30 | Walk through 3 Critical Thinking Cards + urgency meter |
| 1:30–2:15 | Toggle **Simulate offline** → submit clip → show heuristic + queued state |
| 2:15–2:40 | Toggle **ElderGuard Mode** → 1-tap verification flow |
| 2:40–3:00 | Go back online → watch queued item auto-upgrade to full pipeline |

## Local fallback model

Download the on-device alternate model once (used when Gemini is down/quota/offline):

```bash
npm run model:download
```

### Fallback rules (priority order)

1. **Gemini cloud** (`full_pipeline`) — when online + `GEMINI_API_KEY` works
2. **Local model** (`local_model`) — downloaded Transformers.js weights, or bundled rules model if weights missing
3. **Offline heuristic** (`offline_heuristic`) — keyword templates, always available

Forced local mode for demos:

```env
FORCE_LOCAL_MODEL=true
```

Optional heavier Transformers inference (uses the downloaded weights; slower on CPU):

```env
USE_TRANSFORMERS_LOCAL=true
LOCAL_MODEL_TIMEOUT_MS=20000
```

## Architecture

- **Online path:** audio → browser STT (optional Whisper) → `/api/analyze` (Gemini → local model → heuristic) → browser TTS
- **Offline path:** Web Speech / keyword heuristic → cached Socratic templates → IndexedDB queue → auto-sync when online
- **Persistence:** SQLite analysis history via Drizzle ORM

## Tests

```bash
npm test
```

## Honest limitations

- **2 pilot languages only** (Urdu + English) — Punjabi/Sindhi/Pashto are roadmap, not shipped.
- **Offline mode** provides heuristic guidance, not LLM-quality analysis — always labeled as such.
- **TTS naturalness** varies by provider; ElevenLabs multilingual model used where configured.
- **Not a moderation system** — nothing is blocked, reported, or labeled true/false.

## Rubric alignment

| Criterion | How this build addresses it |
|---|---|
| Theme Consistency | Locked Socratic prompt, no verdict UI |
| Innovation | Voice-first input, dual online/offline pipeline, ElderGuard |
| Feasibility & Tech Depth | Serwist PWA, IndexedDB queue, SQLite history |
| Impact & Inclusion | ElderGuard Mode, Urdu full pipeline |
| Clarity | Demo controls surfaced on main screen |
