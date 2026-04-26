import { fileURLToPath } from "node:url";
import { processQuery } from "./pipeline/ragPipeline.js";

export { processQuery } from "./pipeline/ragPipeline.js";
export { runIngestion } from "./ingestion/ingest.js";

async function main() {
  const query = process.argv.slice(2).join(" ").trim();

  if (!query) {
    console.log(
      JSON.stringify(
        {
          type: "clarification",
          response: "Please provide a farmer query.",
          language: "english",
        },
        null,
        2,
      ),
    );
    return;
  }

  const result = await processQuery({ query });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
