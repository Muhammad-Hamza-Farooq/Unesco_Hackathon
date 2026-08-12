/**
 * Deep validation of each testing audio + transcript sample.
 * Checks format integrity, MIL research markers, and live API behavior.
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const baseUrl = process.env.VORA_TEST_BASE_URL || "http://localhost:3000";
const resultsDir = join(__dirname, "results");
mkdirSync(resultsDir, { recursive: true });

/** Research-backed markers (WhatsApp voice-note MIL literature + bank panic scam patterns) */
const RESEARCH = {
  suspiciousRequiredAnyOf: {
    en: [
      /share|forward/i,
      /urgent|emergency|immediately|right now|tonight/i,
      /atm|bank|account|withdraw|lock/i,
      /inside the bank|do not ask|listen carefully/i,
    ],
    ur: [/شیئر|فارورڈ/, /فوری|فوراً|ابھی/, /بینک|اے\s*ٹی\s*ایم|اکاؤنٹ|لاک/, /اندر سے|سوال مت/],
  },
  suspiciousShouldNotLookOfficial: {
    en: [/official website|press release|customer service hotline/i],
    ur: [/سرکاری ویب سائٹ|پریس ریلیز/],
  },
  benignShouldHave: {
    en: [/library|reminder|saturday|membership|thank you|pleasant/i],
    ur: [/مسجد|جمعہ|اطلاع|شکریہ|نماز/],
  },
  benignForbidden: {
    en: [/share immediately|forward now|emergency|atm.*shut|withdraw.*now|account.*lock/i],
    ur: [/فوری.*شیئر|فارورڈ کریں|ATM بند|اکاؤنٹ لاک|پیسہ ابھی/],
  },
};

const SAMPLES = [
  {
    id: "suspicious-en-atm-panic",
    kind: "suspicious",
    language: "en",
    audio: "audio/suspicious/en-atm-panic.wav",
    audioAlias: "audio/fake/en-atm-panic.wav",
    transcript: "transcripts/suspicious-en-atm-panic.txt",
    expectMinUrgency: 45,
  },
  {
    id: "benign-en-library-reminder",
    kind: "benign",
    language: "en",
    audio: "audio/benign/en-library-reminder.wav",
    audioAlias: "audio/real/en-library-reminder.wav",
    transcript: "transcripts/benign-en-library-reminder.txt",
    expectMaxUrgency: 35,
  },
  {
    id: "suspicious-ur-atm-panic",
    kind: "suspicious",
    language: "ur",
    audio: "audio/suspicious/ur-atm-panic.wav",
    audioAlias: "audio/fake/ur-atm-panic.wav",
    transcript: "transcripts/suspicious-ur-atm-panic.txt",
    expectMinUrgency: 45,
  },
  {
    id: "benign-ur-community-reminder",
    kind: "benign",
    language: "ur",
    audio: "audio/benign/ur-community-reminder.wav",
    audioAlias: "audio/real/ur-community-reminder.wav",
    transcript: "transcripts/benign-ur-community-reminder.txt",
    expectMaxUrgency: 35,
  },
];

function parseWav(buffer) {
  const riff = buffer.toString("ascii", 0, 4);
  const wave = buffer.toString("ascii", 8, 12);
  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bits = 0;
  let byteRate = 0;
  let dataSize = 0;
  let dataOffset = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === "fmt ") {
      channels = buffer.readUInt16LE(start + 2);
      sampleRate = buffer.readUInt32LE(start + 4);
      byteRate = buffer.readUInt32LE(start + 8);
      bits = buffer.readUInt16LE(start + 14);
    } else if (id === "data") {
      dataSize = size;
      dataOffset = start;
      break;
    }
    offset = start + size;
  }
  // peak amplitude from first ~2s of PCM16 mono/stereo
  let peak = 0;
  let sumSq = 0;
  let samples = 0;
  if (bits === 16 && dataOffset > 0) {
    const end = Math.min(buffer.length, dataOffset + dataSize);
    for (let i = dataOffset; i + 1 < end; i += 2) {
      const sample = buffer.readInt16LE(i);
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
      sumSq += sample * sample;
      samples += 1;
      if (samples > sampleRate * 3) break;
    }
  }
  const rms = samples ? Math.sqrt(sumSq / samples) : 0;
  return {
    valid: riff === "RIFF" && wave === "WAVE" && dataSize > 1000 && sampleRate > 0,
    sampleRate,
    channels,
    bits,
    durationSec: byteRate ? Number((dataSize / byteRate).toFixed(2)) : 0,
    peak,
    rms: Number(rms.toFixed(1)),
    silent: peak < 200,
    bytes: buffer.length,
  };
}

function checkMarkers(kind, language, text) {
  const issues = [];
  const hits = [];
  if (kind === "suspicious") {
    const patterns = RESEARCH.suspiciousRequiredAnyOf[language];
    let matched = 0;
    for (const re of patterns) {
      if (re.test(text)) {
        matched += 1;
        hits.push(String(re));
      }
    }
    if (matched < 3) {
      issues.push(`suspicious sample matched only ${matched}/4 research marker groups`);
    }
    for (const re of RESEARCH.suspiciousShouldNotLookOfficial[language]) {
      if (re.test(text)) issues.push(`suspicious sample looks overly official: ${re}`);
    }
  } else {
    let ok = false;
    for (const re of RESEARCH.benignShouldHave[language]) {
      if (re.test(text)) {
        ok = true;
        hits.push(String(re));
      }
    }
    if (!ok) issues.push("benign sample missing expected calm/community markers");
    for (const re of RESEARCH.benignForbidden[language]) {
      if (re.test(text)) issues.push(`benign sample contains panic/forward marker: ${re}`);
    }
  }
  return { issues, hits };
}

async function analyze(transcript, language) {
  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, language }),
  });
  if (!res.ok) throw new Error(`analyze ${res.status}`);
  return res.json();
}

async function transcribe(audioPath, language) {
  const bytes = readFileSync(audioPath);
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "audio/wav" }), "sample.wav");
  form.append("language", language);
  const res = await fetch(`${baseUrl}/api/transcribe`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`transcribe ${res.status}`);
  return res.json();
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function validateOne(sample) {
  const transcriptPath = join(__dirname, sample.transcript);
  const audioPath = join(__dirname, sample.audio);
  const aliasPath = join(__dirname, sample.audioAlias);
  const text = readFileSync(transcriptPath, "utf8").trim();

  assert(existsSync(audioPath), `missing audio ${sample.audio}`);
  assert(existsSync(aliasPath), `missing alias audio ${sample.audioAlias}`);
  assert(text.length > 20, "transcript too short");
  if (sample.language === "ur") {
    assert(/[\u0600-\u06FF]/.test(text), "Urdu transcript missing Arabic script");
  }

  const wav = parseWav(readFileSync(audioPath));
  assert(wav.valid, "invalid WAV");
  assert(!wav.silent, "audio appears silent");
  assert(wav.durationSec >= 8 && wav.durationSec <= 30, `duration out of range: ${wav.durationSec}s`);
  assert(wav.sampleRate === 22050 || wav.sampleRate === 44100 || wav.sampleRate === 16000, "unexpected sample rate");

  const markerCheck = checkMarkers(sample.kind, sample.language, text);
  assert(markerCheck.issues.length === 0, markerCheck.issues.join("; "));

  const analysis = await analyze(text, sample.language);
  assert(analysis.socratic_cards?.length === 3, "need 3 cards");
  assert(analysis.manipulation_triggers?.length >= 2, "need triggers");
  assert(typeof analysis.audio_explainer_script === "string", "need explainer");

  const banned = [" this is fake", " this is false", "verified true", "this is real"];
  const blob = JSON.stringify(analysis).toLowerCase();
  for (const b of banned) assert(!blob.includes(b.trim()), `banned phrasing: ${b}`);

  if (sample.expectMinUrgency != null) {
    assert(
      analysis.urgency_score >= sample.expectMinUrgency,
      `urgency ${analysis.urgency_score} < ${sample.expectMinUrgency}`,
    );
  }
  if (sample.expectMaxUrgency != null) {
    assert(
      analysis.urgency_score <= sample.expectMaxUrgency,
      `urgency ${analysis.urgency_score} > ${sample.expectMaxUrgency}`,
    );
  }

  const asr = await transcribe(audioPath, sample.language);
  assert(typeof asr.transcript === "string" && asr.transcript.length > 0, "ASR empty");

  return {
    id: sample.id,
    kind: sample.kind,
    language: sample.language,
    research: {
      summary:
        sample.kind === "suspicious"
          ? "Matches MIL literature: urgency + forwarding pressure + authority/insider framing + institutional scare."
          : "Matches benign pattern: calm community info, no forward/panic demand.",
      markerHits: markerCheck.hits,
    },
    audio: wav,
    aliasBytes: statSync(aliasPath).size,
    transcriptPreview: text.slice(0, 120),
    analysis: {
      source: analysis.source,
      urgency_score: analysis.urgency_score,
      triggers: analysis.manipulation_triggers,
      cards: analysis.socratic_cards.map((c) => c.title),
    },
    transcribe: asr,
    pass: true,
  };
}

async function main() {
  const health = await fetch(`${baseUrl}/api/health`, { method: "HEAD" });
  assert(health.ok, "server health failed");

  const report = {
    ranAt: new Date().toISOString(),
    researchBasis: [
      "WhatsApp audio misinformation patterns: urgency, emotional panic, authority claims, forward pressure (Harvard Kennedy Misinfo Review / Lebanon WhatsApp study).",
      "Bank ATM/shutdown panic forwards: share-now + withdraw-now + missing official channel (recent Access Bank shutdown rumor pattern, 2026).",
      "UNESCO MIL framing: ask critical questions; do not issue true/false verdicts in product output.",
    ],
    samples: [],
    failed: [],
  };

  for (const sample of SAMPLES) {
    try {
      const result = await validateOne(sample);
      report.samples.push(result);
      writeFileSync(join(resultsDir, `deep-${sample.id}.json`), JSON.stringify(result, null, 2));
      console.log(
        `PASS ${sample.id} dur=${result.audio.durationSec}s urgency=${result.analysis.urgency_score} source=${result.analysis.source} peak=${result.audio.peak}`,
      );
    } catch (error) {
      report.failed.push({ id: sample.id, error: String(error) });
      console.error(`FAIL ${sample.id}:`, error);
    }
  }

  // Cross-check: suspicious urgency must exceed benign for same language
  const byLang = { en: {}, ur: {} };
  for (const s of report.samples) byLang[s.language][s.kind] = s.analysis.urgency_score;
  for (const lang of ["en", "ur"]) {
    if (byLang[lang].suspicious != null && byLang[lang].benign != null) {
      if (!(byLang[lang].suspicious > byLang[lang].benign)) {
        report.failed.push({
          id: `urgency-gap-${lang}`,
          error: `suspicious (${byLang[lang].suspicious}) not > benign (${byLang[lang].benign})`,
        });
        console.error(`FAIL urgency gap ${lang}`);
      } else {
        console.log(
          `PASS urgency gap ${lang}: suspicious ${byLang[lang].suspicious} > benign ${byLang[lang].benign}`,
        );
      }
    }
  }

  writeFileSync(join(resultsDir, "deep-validation-report.json"), JSON.stringify(report, null, 2));
  writeFileSync(
    join(resultsDir, "deep-validation-report.md"),
    `# Deep audio validation report\n\nGenerated: ${report.ranAt}\n\n## Research basis\n${report.researchBasis.map((x) => `- ${x}`).join("\n")}\n\n## Results\n${report.samples
      .map(
        (s) =>
          `### ${s.id}\n- Kind: **${s.kind}** (${s.language})\n- Duration: ${s.audio.durationSec}s, peak=${s.audio.peak}, rms=${s.audio.rms}\n- Urgency: **${s.analysis.urgency_score}** via \`${s.analysis.source}\`\n- Research: ${s.research.summary}\n- Triggers: ${s.analysis.triggers.join("; ")}\n`,
      )
      .join("\n")}\n## Failures\n${report.failed.length ? report.failed.map((f) => `- ${f.id}: ${f.error}`).join("\n") : "- None"}\n`,
  );

  console.log("\nWrote testing/results/deep-validation-report.md");
  if (report.failed.length) process.exit(1);
  console.log("All deep audio validations passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
