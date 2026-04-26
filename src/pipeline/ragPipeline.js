import { buildAnswerPrompt, buildGeneralAdvicePrompt } from "../llm/prompts.js";
import { generateText } from "../llm/geminiClient.js";
import { resolveQueryWithHistory } from "../processing/historyProcessor.js";
import { normalizeLanguage } from "../processing/languageProcessor.js";
import { parseQuery } from "../processing/queryParser.js";
import { buildClarification } from "../processing/clarification.js";
import { retrieveDocuments } from "../retrieval/retriever.js";

function buildFallback(language) {
  if (language === "hindi") {
    return {
      type: "answer",
      response:
        "मेरे पास अभी पर्याप्त जानकारी नहीं है। कृपया समस्या के बारे में और विवरण दीजिए।",
      language,
    };
  }

  return {
    type: "answer",
    response:
      "I do not have enough information right now. Please provide more details about the problem.",
    language,
  };
}

function formatContext(documents) {
  return documents
    .map(
      (doc, index) =>
        `Document ${index + 1}\nCrop: ${doc.metadata.crop || "unknown"}\nIssue: ${
          doc.metadata.disease || doc.metadata.issue || "unknown"
        }\nText: ${doc.text}`,
    )
    .join("\n\n");
}

function looksLikeRefusal(response = "") {
  const normalized = response.toLowerCase();

  return [
    "no information",
    "not given in the documents",
    "not provided in the documents",
    "given documents do not",
    "provided context does not",
    "insufficient information",
    "दस्तावेज़ों में",
    "जानकारी नहीं दी गई",
    "पर्याप्त जानकारी नहीं",
  ].some((phrase) => normalized.includes(phrase));
}

async function generateGeneralAdvice(parsedQuery, normalizedQuery, language) {
  return generateText(
    buildGeneralAdvicePrompt({
      crop: parsedQuery.crop,
      issue: parsedQuery.issue,
      question: normalizedQuery,
      language,
    }),
  );
}

export async function processQuery(input) {
  const rawQuery = typeof input === "string" ? input : input?.query;
  const rawHistory = typeof input === "string" ? [] : input?.history;
  let responseLanguage = "english";

  try {
    const resolvedQuery = await resolveQueryWithHistory(rawQuery, rawHistory);
    const normalized = await normalizeLanguage(resolvedQuery.standaloneQuery);
    responseLanguage = normalized.originalLanguage;
    const parsedQuery = await parseQuery(
      normalized.normalizedText,
      normalized.originalLanguage,
    );

    const clarification = buildClarification(parsedQuery);
    if (clarification) {
      return clarification;
    }

    const documents = await retrieveDocuments(
      normalized.normalizedText,
      parsedQuery,
    );

    if (documents.length === 0) {
      const generalAdvice = await generateGeneralAdvice(
        parsedQuery,
        normalized.normalizedText,
        normalized.originalLanguage,
      );

      return {
        type: "answer",
        response:
          generalAdvice || buildFallback(normalized.originalLanguage).response,
        language: normalized.originalLanguage,
      };
    }

    let response = await generateText(
      buildAnswerPrompt({
        context: formatContext(documents),
        question: normalized.normalizedText,
        language: normalized.originalLanguage,
      }),
    );

    if (looksLikeRefusal(response)) {
      response = await generateGeneralAdvice(
        parsedQuery,
        normalized.normalizedText,
        normalized.originalLanguage,
      );
    }

    return {
      type: "answer",
      response: response || buildFallback(normalized.originalLanguage).response,
      language: normalized.originalLanguage,
    };
  } catch {
    return buildFallback(responseLanguage);
  }
}
