export const SUPPORTED_LANGUAGES = ["english", "hindi"];

export const DEFAULT_CHAT_MODEL =
  process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";

export const DEFAULT_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

export const RETRIEVAL_TOP_K = Number.parseInt(
  process.env.RETRIEVAL_TOP_K || "4",
  10,
);

export const PINECONE_NAMESPACE =
  process.env.PINECONE_NAMESPACE || "farmer-knowledge";

export const CHUNK_SIZE = Number.parseInt(
  process.env.INGEST_CHUNK_SIZE || "1800",
  10,
);

export const CHUNK_OVERLAP = Number.parseInt(
  process.env.INGEST_CHUNK_OVERLAP || "250",
  10,
);

export const INGEST_EMBED_BATCH_SIZE = Number.parseInt(
  process.env.INGEST_EMBED_BATCH_SIZE || "20",
  10,
);

export const INGEST_UPSERT_BATCH_SIZE = Number.parseInt(
  process.env.INGEST_UPSERT_BATCH_SIZE || "100",
  10,
);
