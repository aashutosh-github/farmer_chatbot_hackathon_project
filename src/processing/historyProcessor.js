import { generateJson } from "../llm/geminiClient.js";
import { buildStandaloneQueryPrompt } from "../llm/prompts.js";

const MAX_HISTORY_TURNS = 8;

function isValidRole(role) {
  return role === "user" || role === "assistant";
}

export function sanitizeHistory(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .filter(
      (item) =>
        item &&
        isValidRole(item.role) &&
        typeof item.content === "string" &&
        item.content.trim(),
    )
    .slice(-MAX_HISTORY_TURNS)
    .map((item) => ({
      role: item.role,
      content: item.content.trim(),
    }));
}

export async function resolveQueryWithHistory(query, history) {
  const cleanedHistory = sanitizeHistory(history);

  if (cleanedHistory.length === 0) {
    return {
      standaloneQuery: query,
      usedHistory: false,
    };
  }

  try {
    const result = await generateJson(
      buildStandaloneQueryPrompt({
        history: cleanedHistory,
        query,
      }),
    );

    return {
      standaloneQuery: result.standaloneQuery?.trim() || query,
      usedHistory: true,
    };
  } catch {
    return {
      standaloneQuery: query,
      usedHistory: false,
    };
  }
}
