import { Pinecone } from "@pinecone-database/pinecone";
import {
  PINECONE_NAMESPACE,
  RETRIEVAL_TOP_K,
} from "../config/constants.js";
import { getEnv } from "../config/env.js";
import { embedText } from "../llm/geminiClient.js";

let pinecone;

function getPineconeIndex() {
  if (!pinecone) {
    pinecone = new Pinecone({
      apiKey: getEnv("PINECONE_API_KEY"),
    });
  }

  const indexName = getEnv("PINECONE_INDEX_NAME");
  return pinecone.index(indexName).namespace(PINECONE_NAMESPACE);
}

function buildFilter(parsedQuery) {
  if (!parsedQuery.crop) {
    return undefined;
  }

  return {
    crop: { $eq: parsedQuery.crop.toLowerCase() },
  };
}

export async function retrieveDocuments(query, parsedQuery, options = {}) {
  const vector = await embedText(query);
  const index = getPineconeIndex();
  const topK = options.topK || RETRIEVAL_TOP_K;
  const filter = buildFilter(parsedQuery);

  const filteredResult = await index.query({
    vector,
    topK,
    includeMetadata: true,
    filter,
  });

  let matches = filteredResult.matches || [];

  // Fall back to semantic-only retrieval when crop metadata is missing or mismatched.
  if (matches.length === 0 && filter) {
    const fallbackResult = await index.query({
      vector,
      topK,
      includeMetadata: true,
    });

    matches = fallbackResult.matches || [];
  }

  return matches.map((match) => ({
    id: match.id,
    score: match.score,
    text: match.metadata?.text || "",
    metadata: match.metadata || {},
  }));
}
