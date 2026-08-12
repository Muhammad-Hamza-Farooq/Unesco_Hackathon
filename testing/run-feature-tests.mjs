/**
 * End-to-end feature checks against testing/transcripts (+ optional audio uploads).
 * Writes JSON reports to testing/results/
 */
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname);
const baseUrl = process.env.VORA_TEST_BASE_URL || "http://localhost:3000";
const resultsDir = join(root, "results");

mkdirSync(resultsDir, { recursive: true });

const cases = [
  {
    id: "suspicious-en-atm-panic",
    kind: "suspicious",
    language: "en",
    transcriptFile: "transcripts/suspicious-en-atm-panic.txt",
    audioFile: "audio/suspicious/en-atm-panic.wav",
    expectMinUrgency: 40,
  },
  {
    id: "benign-en-library-reminder",
    kind: "benign",
    language: "en",
    transcriptFile: "transcripts/benign-en-library-reminder.txt",
    audioFile: "audio/benign/en-library-reminder.wav",
    expectMaxUrgency: 45,
  },
  {
    id: "suspicious-ur-atm-panic",
    kind: "suspicious",
    language: "ur",
    transcriptFile: "transcripts/suspicious-ur-atm-panic.txt",
    audioFile: "audio/suspicious/ur-atm-panic.wav",
    expectMinUrgency: 40,
  },
  {
    id: "benign-ur-community-reminder",
    kind: "benign",
    language: "ur",
    transcriptFile: "transcripts/benign-ur-community-reminder.txt",
    audioFile: "audio/benign/ur-community-reminder.wav",
    expectMaxUrgency: 50,
  },
];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkHealth() {
  const res = await fetch(`${baseUrl}/api/health`, { method: "HEAD" });
  assert(res.ok, `Health check failed: ${res.status}`);
}

async function analyzeCase(testCase) {
  const transcript = readFileSync(join(root, testCase.transcriptFile), "utf8").trim();
  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, language: testCase.language }),
  });
  assert(res.ok, `Analyze failed for ${testCase.id}: ${res.status}`);
  const json = await res.json();

  assert(typeof json.urgency_score === "number", "missing urgency_score");
  assert(Array.isArray(json.socratic_cards) && json.socratic_cards.length === 3, "need 3 cards");
  assert(
    Array.isArray(json.manipulation_triggers) && json.manipulation_triggers.length >= 2,
    "need >=2 triggers",
  );
  assert(typeof json.audio_explainer_script === "string", "missing explainer");
  assert(["full_pipeline", "local_model", "offline_heuristic"].includes(json.source), "bad source");

  const banned = ["fake", "false", "verified", "this is real", "this is true"];
  const blob = JSON.stringify(json).toLowerCase();
  for (const word of banned) {
    assert(!blob.includes(word), `banned verdict wording found: ${word}`);
  }

  if (typeof testCase.expectMinUrgency === "number") {
    assert(
      json.urgency_score >= testCase.expectMinUrgency,
      `${testCase.id} urgency ${json.urgency_score} < ${testCase.expectMinUrgency}`,
    );
  }
  if (typeof testCase.expectMaxUrgency === "number") {
    assert(
      json.urgency_score <= testCase.expectMaxUrgency,
      `${testCase.id} urgency ${json.urgency_score} > ${testCase.expectMaxUrgency}`,
    );
  }

  // Optional audio transcribe path (may use fallback without Whisper key)
  const audioPath = join(root, testCase.audioFile);
  let transcribe = null;
  if (existsSync(audioPath)) {
    const bytes = readFileSync(audioPath);
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: "audio/wav" }), `${testCase.id}.wav`);
    form.append("language", testCase.language);
    const tr = await fetch(`${baseUrl}/api/transcribe`, { method: "POST", body: form });
    assert(tr.ok, `Transcribe failed for ${testCase.id}: ${tr.status}`);
    transcribe = await tr.json();
    assert(typeof transcribe.transcript === "string", "transcribe missing transcript");
  }

  return { ...json, _meta: { id: testCase.id, kind: testCase.kind, transcribe } };
}

async function main() {
  console.log(`Testing against ${baseUrl}`);
  await checkHealth();

  const report = {
    ranAt: new Date().toISOString(),
    baseUrl,
    passed: [],
    failed: [],
  };

  for (const testCase of cases) {
    try {
      const result = await analyzeCase(testCase);
      writeFileSync(
        join(resultsDir, `${testCase.id}.json`),
        JSON.stringify(result, null, 2),
        "utf8",
      );
      report.passed.push({
        id: testCase.id,
        kind: testCase.kind,
        source: result.source,
        urgency_score: result.urgency_score,
      });
      console.log(`PASS ${testCase.id} source=${result.source} urgency=${result.urgency_score}`);
    } catch (error) {
      report.failed.push({ id: testCase.id, error: String(error) });
      console.error(`FAIL ${testCase.id}:`, error);
    }
  }

  // History endpoint
  try {
    const hist = await fetch(`${baseUrl}/api/history`);
    assert(hist.ok, `history status ${hist.status}`);
    const data = await hist.json();
    assert(Array.isArray(data.history), "history missing array");
    report.historyCount = data.history.length;
    console.log(`PASS history count=${data.history.length}`);
  } catch (error) {
    report.failed.push({ id: "history", error: String(error) });
    console.error("FAIL history:", error);
  }

  // Offline page + sample assets exist
  const requiredFiles = [
    "audio/suspicious/en-atm-panic.wav",
    "audio/suspicious/ur-atm-panic.wav",
    "audio/benign/en-library-reminder.wav",
    "audio/benign/ur-community-reminder.wav",
  ];
  for (const file of requiredFiles) {
    assert(existsSync(join(root, file)), `missing sample ${file}`);
  }
  console.log(`PASS sample audio files present (${requiredFiles.length})`);

  writeFileSync(join(resultsDir, "summary.json"), JSON.stringify(report, null, 2));
  console.log("\nSummary:", JSON.stringify(report, null, 2));

  if (report.failed.length) {
    process.exit(1);
  }
  console.log("\nAll feature tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
