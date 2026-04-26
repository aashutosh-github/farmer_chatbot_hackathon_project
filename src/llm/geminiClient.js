import { GoogleGenAI } from "@google/genai";
import {
  DEFAULT_CHAT_MODEL,
  DEFAULT_EMBEDDING_MODEL,
} from "../config/constants.js";
import { getEnv } from "../config/env.js";

let client;

function getClient() {
  if (!client) {
    client = new GoogleGenAI({ apiKey: getEnv("GEMINI_API_KEY") });
  }

  return client;
}

function cleanJsonText(text) {
  return text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
}

export async function generateText(prompt, options = {}) {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: options.model || DEFAULT_CHAT_MODEL,
    contents: prompt,
    config: options.config,
  });

  return response.text?.trim() || "";
}

export async function generateJson(prompt, options = {}) {
  const text = await generateText(prompt, {
    model: options.model,
    config: {
      responseMimeType: "application/json",
      ...options.config,
    },
  });

  return JSON.parse(cleanJsonText(text));
}

export async function embedText(text, options = {}) {
  const ai = getClient();
  const response = await ai.models.embedContent({
    model: options.model || DEFAULT_EMBEDDING_MODEL,
    contents: text,
  });

  const values =
    response.embeddings?.[0]?.values ||
    response.embedding?.values ||
    response.embeddings?.[0]?.embedding?.values;

  if (!values) {
    throw new Error("Gemini embedding response did not include vector values.");
  }

  return values;
}
