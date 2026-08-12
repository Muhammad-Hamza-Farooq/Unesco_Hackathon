# Testing assets for VORA-Global

These samples are for **pipeline QA only**. The app never labels content as fake/real/true/false.

| Folder | Purpose |
|---|---|
| `audio/suspicious/` or `audio/fake/` | High-urgency / panic-style voice notes (ATM shutdown share pressure) |
| `audio/benign/` or `audio/real/` | Calm, everyday messages (library / community reminder) |
| `transcripts/` | Matching text used by `/api/analyze` tests |
| `results/` | JSON outputs from the test runner |

`fake` / `real` folder names are for **tester convenience only**. The product UI never labels content as fake or real.

## Research basis for sample design

Suspicious samples intentionally include markers documented in MIL / WhatsApp audio studies and recent bank-shutdown rumor patterns:

1. **Urgency / panic** (“emergency”, “tonight”, “immediately”)
2. **Forwarding pressure** (“share immediately”, “forward this… right now”)
3. **Insider / authority framing** (“from inside the bank”) without a checkable official source
4. **Institutional scare + action demand** (ATM shutdown, withdraw cash, account lock)

Benign samples intentionally avoid those markers and use calm community information (library / mosque reminder).

## Run tests

```bash
npm test
npm run test:features
npm run test:audio
```

`npm run test:audio` validates WAV integrity (duration, non-silent PCM), research markers in transcripts, live `/api/analyze` urgency separation, and `/api/transcribe` responses.
