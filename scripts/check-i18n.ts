import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { dict } from "../src/client/dict";

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk("src/client").filter((f) => /\.tsx?$/.test(f) && !/dict(\.\w+)?\.ts$/.test(f));
const used = new Set<string>();
const families = new Set<string>();
for (const f of files) {
  const src = readFileSync(f, "utf8");
  for (const m of src.matchAll(/\bt\(\s*(["'])([^"']+)\1/g)) used.add(m[2]);
  for (const m of src.matchAll(/\bt\(`([^`]+)`/g)) if (m[1].includes("${")) families.add(m[1]);
}
let bad = 0;
for (const k of used) for (const l of ["en", "ru"] as const) if (!dict[l][k]) (console.error(`MISSING ${l}: ${k}`), bad++);
for (const k of used) if (dict.en[k] && !dict.uz[k]) (console.error(`MISSING uz: ${k}`), bad++);
for (const k of Object.keys(dict.en)) if (!dict.ru[k]) (console.error(`MISSING ru: ${k}`), bad++);
for (const k of Object.keys(dict.ru)) if (!dict.en[k]) (console.error(`MISSING en: ${k}`), bad++);
console.log(`static keys: ${used.size}, dynamic families: ${[...families].join(" | ")}`);
console.log(bad ? `${bad} problems` : "i18n OK");
process.exit(bad ? 1 : 0);
