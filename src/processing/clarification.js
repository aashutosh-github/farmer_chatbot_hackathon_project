function buildClarificationMessage(language, missingCrop, missingSymptoms) {
  if (language === "hindi") {
    if (missingCrop && missingSymptoms) {
      return "कृपया फसल का नाम और दिख रहे लक्षण बताइए ताकि मैं सही सलाह दे सकूं।";
    }

    if (missingCrop) {
      return "कृपया फसल का नाम बताइए ताकि मैं सही सलाह दे सकूं।";
    }

    return "कृपया जो लक्षण दिख रहे हैं उन्हें थोड़ा विस्तार से बताइए।";
  }

  if (missingCrop && missingSymptoms) {
    return "Please share the crop name and the visible symptoms so I can give the right advice.";
  }

  if (missingCrop) {
    return "Please share the crop name so I can give the right advice.";
  }

  return "Please describe the visible symptoms in a bit more detail.";
}

export function buildClarification(parsedQuery) {
  const missingCrop = !parsedQuery.crop;
  const missingProblemDetails = !parsedQuery.symptoms && !parsedQuery.issue;

  if (!missingCrop && !missingProblemDetails) {
    return null;
  }

  return {
    type: "clarification",
    response: buildClarificationMessage(
      parsedQuery.language || "english",
      missingCrop,
      missingProblemDetails,
    ),
    language: parsedQuery.language || "english",
  };
}
