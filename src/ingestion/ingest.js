import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pinecone } from "@pinecone-database/pinecone";
import {
  CHUNK_OVERLAP,
  CHUNK_SIZE,
  INGEST_EMBED_BATCH_SIZE,
  INGEST_UPSERT_BATCH_SIZE,
  PINECONE_NAMESPACE,
} from "../config/constants.js";
import { getEnv } from "../config/env.js";
import { embedText } from "../llm/geminiClient.js";

const execFileAsync = promisify(execFile);

function chunkText(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const chunks = [];
  let start = 0;

  while (start < cleaned.length) {
    const end = Math.min(start + chunkSize, cleaned.length);
    chunks.push(cleaned.slice(start, end).trim());

    if (end === cleaned.length) {
      break;
    }

    start = Math.max(end - overlap, start + 1);
  }

  return chunks.filter(Boolean);
}

function normalizeMetadata(metadata = {}) {
  return Object.fromEntries(
    Object.entries(metadata).map(([key, value]) => [
      key,
      typeof value === "string" ? value.toLowerCase() : value,
    ]),
  );
}

async function loadJsonDataset(filePath) {
  const fileContents = await fs.readFile(filePath, "utf8");
  const dataset = JSON.parse(fileContents);

  if (!Array.isArray(dataset)) {
    throw new Error("Dataset must be a JSON array.");
  }

  return dataset;
}

async function extractPdfText(filePath) {
  const { stdout } = await execFileAsync(
    "pdftotext",
    ["-layout", "-enc", "UTF-8", filePath, "-"],
    { maxBuffer: 1024 * 1024 * 50 },
  );

  return stdout.replace(/\u000c/g, "\n").trim();
}

function inferMetadataFromFilename(filePath) {
  const sourceFile = path.basename(filePath);
  const normalizedName = sourceFile.toLowerCase();

  let crop = "general";
  if (normalizedName.includes("wheat") || normalizedName.includes("gehu")) {
    crop = "wheat";
  } else if (
    normalizedName.includes("rice") ||
    normalizedName.includes("paddy") ||
    normalizedName.includes("dhan")
  ) {
    crop = "rice";
  } else if (normalizedName.includes("cotton")) {
    crop = "cotton";
  }

  return {
    crop,
    sourceFile,
    sourceType: "pdf",
    title: path.parse(sourceFile).name.toLowerCase(),
  };
}

async function loadPdfDataset(filePath) {
  const text = await extractPdfText(filePath);

  if (!text) {
    throw new Error(`No text could be extracted from PDF: ${filePath}`);
  }

  return [
    {
      text,
      metadata: inferMetadataFromFilename(filePath),
    },
  ];
}

async function collectInputFiles(inputPath) {
  const stats = await fs.stat(inputPath);

  if (stats.isDirectory()) {
    const entries = await fs.readdir(inputPath);
    return entries
      .map((entry) => path.join(inputPath, entry))
      .filter((entry) => /\.(json|pdf)$/i.test(entry))
      .sort();
  }

  return [inputPath];
}

async function loadDatasetFromPath(inputPath) {
  const resolvedPath = path.resolve(inputPath);
  const files = await collectInputFiles(resolvedPath);

  if (files.length === 0) {
    throw new Error(`No PDF or JSON files found at: ${resolvedPath}`);
  }

  const dataset = [];

  for (const filePath of files) {
    if (filePath.toLowerCase().endsWith(".pdf")) {
      dataset.push(...(await loadPdfDataset(filePath)));
      continue;
    }

    if (filePath.toLowerCase().endsWith(".json")) {
      dataset.push(...(await loadJsonDataset(filePath)));
    }
  }

  return dataset;
}

function buildChunkRecords(dataset) {
  const records = [];

  for (const item of dataset) {
    const metadata = normalizeMetadata(item.metadata);
    const chunks = chunkText(item.text);

    for (let i = 0; i < chunks.length; i += 1) {
      records.push({
        id: `${metadata.crop || "record"}-${randomUUID()}`,
        text: chunks[i],
        metadata: {
          ...metadata,
          text: chunks[i],
          chunk: i,
        },
      });
    }
  }

  return records;
}

function getBatches(items, batchSize) {
  const batches = [];

  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }

  return batches;
}

export async function runIngestion(datasetPath) {
  const resolvedPath = path.resolve(datasetPath);
  const dataset = await loadDatasetFromPath(resolvedPath);

  const pinecone = new Pinecone({ apiKey: getEnv("PINECONE_API_KEY") });
  const index = pinecone
    .index(getEnv("PINECONE_INDEX_NAME"))
    .namespace(PINECONE_NAMESPACE);

  const chunkRecords = buildChunkRecords(dataset);

  if (chunkRecords.length === 0) {
    throw new Error("No records were generated from the dataset.");
  }

  let recordsInserted = 0;
  const embedBatches = getBatches(chunkRecords, INGEST_EMBED_BATCH_SIZE);

  for (const embedBatch of embedBatches) {
    const embeddedBatch = await Promise.all(
      embedBatch.map(async (record) => ({
        id: record.id,
        values: await embedText(record.text),
        metadata: record.metadata,
      })),
    );

    const upsertBatches = getBatches(embeddedBatch, INGEST_UPSERT_BATCH_SIZE);

    for (const upsertBatch of upsertBatches) {
      await index.upsert(upsertBatch);
      recordsInserted += upsertBatch.length;
    }
  }

  return {
    recordsInserted,
    namespace: PINECONE_NAMESPACE,
  };
}

async function main() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const datasetPath =
    process.argv[2] || path.join(__dirname, "../../data");

  const result = await runIngestion(datasetPath);
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
