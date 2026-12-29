// After the build: writes dist/en, dist/ru and dist/uz, each with its own HTML document.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const PAGES = {
  en: "Find programmes that fit you and apply in time.",
  ru: "Найдите программы, которые вам подходят, и подайте вовремя.",
  uz: "Sizga mos dasturlarni toping va vaqtida ariza bering.",
};
const base = readFileSync("dist/index.html", "utf8");
for (const [lang, text] of Object.entries(PAGES)) {
  const links = Object.keys(PAGES).map((l) => `<link rel="alternate" hreflang="${l}" href="/${l}" />`).join("\n    ");
  const html = base
    .replace('<html lang="en">', `<html lang="${lang}">`)
    .replace("<title>StudentRise</title>", `<title>StudentRise</title>\n    <meta name="description" content="${text}" />\n    ${links}`);
  mkdirSync(`dist/${lang}`, { recursive: true });
  writeFileSync(`dist/${lang}/index.html`, html);
}
console.log("language pages: dist/en, dist/ru, dist/uz");
