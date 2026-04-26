import { generateJson } from "../llm/geminiClient.js";
import { buildLanguagePrompt } from "../llm/prompts.js";

function detectLanguageFallback(query) {
  return /[\u0900-\u097f]/.test(query) ? "hindi" : "english";
}

export async function normalizeLanguage(query) {
  const trimmedQuery = query?.trim();

  if (!trimmedQuery) {
    throw new Error("Query cannot be empty.");
  }

  try {
    const result = await generateJson(buildLanguagePrompt(trimmedQuery));

    return {
      normalizedText: result.normalizedText?.trim() || trimmedQuery,
      originalLanguage:
        result.originalLanguage === "hindi" ? "hindi" : "english",
    };
  } catch {
    return {
      normalizedText: trimmedQuery,
      originalLanguage: detectLanguageFallback(trimmedQuery),
    };
  }
}
