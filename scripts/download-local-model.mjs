/**
 * Downloads the local fallback Socratic model into ./models/local-socratic
 * so analysis can work when Gemini is unavailable/offline.
 *
 * Default model is small (~flan-t5-small) for reliable hackathon downloads.
 */
import { mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const cacheDir = join(root, "models", "local-socratic");
const modelId = process.env.LOCAL_MODEL_ID || "Xenova/flan-t5-small";

async function main() {
  mkdirSync(cacheDir, { recursive: true });
  console.log(`Downloading local model: ${modelId}`);
  console.log(`Cache directory: ${cacheDir}`);
  console.log("This can take a few minutes on first run...");

  const transformers = await import("@huggingface/transformers");
  const { env, pipeline } = transformers;

  env.cacheDir = cacheDir;
  env.allowLocalModels = true;
  env.allowRemoteModels = true;

  const generator = await pipeline("text2text-generation", modelId);
  const smoke = await generator(
    "Summarize: Pause before sharing urgent bank messages and verify official sources.",
    { max_new_tokens: 32 },
  );

  console.log("Download complete. Smoke output:", JSON.stringify(smoke).slice(0, 240));
  console.log("Local model is ready for offline/fallback use.");
}

main().catch((error) => {
  console.error("Model download failed:", error);
  console.error(
    "You can still use the bundled rules model (no download). Set LOCAL_MODEL_ENABLED=true.",
  );
  process.exit(1);
});
