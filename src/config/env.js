import dotenv from "dotenv";

dotenv.config();

export function getEnv(name, { optional = false, fallback } = {}) {
  const value = process.env[name] ?? fallback;

  if (!optional && (value === undefined || value === "")) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}
