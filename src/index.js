import { fileURLToPath } from "node:url";
import fs from "node:fs/promises";
import { processQuery } from "./pipeline/ragPipeline.js";

export { processQuery } from "./pipeline/ragPipeline.js";
export { runIngestion } from "./ingestion/ingest.js";

async function main() {
  const args = process.argv.slice(2);
  const historyFlagIndex = args.indexOf("--history");
  let history = [];

  if (historyFlagIndex !== -1) {
    const historyPath = args[historyFlagIndex + 1];

    if (!historyPath) {
      throw new Error("Expected a JSON file path after --history");
    }

    const historyFile = await fs.readFile(historyPath, "utf8");
    history = JSON.parse(historyFile);
    args.splice(historyFlagIndex, 2);
  }

  const query = args.join(" ").trim();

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

  const result = await processQuery({ query, history });
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
