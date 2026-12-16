// Pulls the TXNS / PERIODS_META / ALL_CATS constants out of an original single-file
// app.jsx export and writes them to src/data/local.js (gitignored) so the app uses
// your real data locally while the repo only ships synthetic sample data.
// Usage: node scripts/extract-data.mjs path/to/app.jsx
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync(process.argv[2], "utf8");
const grab = (name) => {
  const m = src.match(new RegExp(`^const ${name} = (.*?);?$`, "m"));
  if (!m) throw new Error(`${name} not found`);
  return m[1];
};
const out = ["TXNS", "PERIODS_META", "ALL_CATS"].map((n) => `export const ${n} = ${grab(n)};`).join("\n");
writeFileSync(new URL("../src/data/local.js", import.meta.url), out + "\n");
console.log("wrote src/data/local.js");
