import { generateJson } from "../llm/geminiClient.js";
import { buildQueryParserPrompt } from "../llm/prompts.js";

const EMPTY_QUERY_SHAPE = {
  crop: "",
  issue: "",
  symptoms: "",
  intent: "",
  language: "english",
};

const CROP_ALIASES = {
  wheat: ["wheat", "gehu", "gehun", "gehूं", "गेहूं", "गेहू"],
  rice: ["rice", "paddy", "dhan", "धान", "chawal"],
  maize: ["maize", "corn", "makka", "मक्का"],
  cotton: ["cotton", "kapas", "कपास"],
  sugarcane: ["sugarcane", "ganna", "गन्ना"],
  potato: ["potato", "aloo", "आलू"],
};

const ISSUE_ALIASES = {
  pest: ["pest", "insect", "bug", "worms", "keeda", "keede", "कीड़ा", "कीड़े"],
  disease: ["disease", "infection", "bimari", "बीमारी", "rog", "रोग"],
  yellowing: ["yellow", "yellowing", "peela", "पीला", "पीले"],
  "stunted growth": [
    "not growing",
    "slow growth",
    "stunted",
    "ruk gaya",
    "growth kam",
    "बढ़ नहीं",
    "विकास नहीं",
  ],
};

function inferValue(query, aliases) {
  const normalizedQuery = query.toLowerCase();

  for (const [canonicalValue, patterns] of Object.entries(aliases)) {
    if (patterns.some((pattern) => normalizedQuery.includes(pattern))) {
      return canonicalValue;
    }
  }

  return "";
}

function canonicalizeValue(value, aliases) {
  const normalizedValue = value?.trim().toLowerCase();

  if (!normalizedValue) {
    return "";
  }

  for (const [canonicalValue, patterns] of Object.entries(aliases)) {
    if (
      normalizedValue === canonicalValue ||
      patterns.some((pattern) => normalizedValue.includes(pattern))
    ) {
      return canonicalValue;
    }
  }

  return value.trim();
}

export async function parseQuery(query, language = "english") {
  try {
    const result = await generateJson(buildQueryParserPrompt(query, language));

    return {
      crop:
        canonicalizeValue(result.crop, CROP_ALIASES) ||
        inferValue(query, CROP_ALIASES),
      issue:
        canonicalizeValue(result.issue, ISSUE_ALIASES) ||
        inferValue(query, ISSUE_ALIASES),
      symptoms: result.symptoms?.trim() || "",
      intent: result.intent?.trim() || "",
      language: result.language === "hindi" ? "hindi" : language,
    };
  } catch {
    return {
      ...EMPTY_QUERY_SHAPE,
      crop: inferValue(query, CROP_ALIASES),
      issue: inferValue(query, ISSUE_ALIASES),
      symptoms: query,
      language,
    };
  }
}
