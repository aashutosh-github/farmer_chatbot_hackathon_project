import { processQuery } from "../src/pipeline/ragPipeline.js";

const sampleQueries = [
  "गेहूं में कीड़ा लग गया",
  "rice leaves turning yellow",
  "plant not growing",
];

for (const query of sampleQueries) {
  const result = await processQuery({ query });
  console.log(JSON.stringify({ query, result }, null, 2));
}
