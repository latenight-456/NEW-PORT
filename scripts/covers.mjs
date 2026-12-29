// Makes the small album covers (public/images/covers/*.jpg) from the first picture of every project in CASES.
// Run it after adding a project:  npm i --no-save --legacy-peer-deps sharp && node scripts/covers.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const src = fs.readFileSync("src/components/WorkGrid.tsx", "utf8").replace(/\r\n/g, "\n");
const from = src.indexOf("export const CASES");
const cases = src.slice(from, src.indexOf("\n];", from));
const covers = [...new Set([...cases.matchAll(/^ {4}img: "(\/images\/[^"]+)"/gm)].map((m) => m[1]))];
const out = "public/images/covers";
fs.mkdirSync(out, { recursive: true });
let bytes = 0;
for (const c of covers) {
  const file = path.join(out, path.parse(c).name + ".jpg");
  await sharp("public" + c).rotate().resize({ width: 900, withoutEnlargement: true }).flatten({ background: "#f3efe9" }).jpeg({ quality: 80, mozjpeg: true }).toFile(file);
  bytes += fs.statSync(file).size;
}
console.log(`${covers.length} covers, ${(bytes / 1e6).toFixed(1)} MB`);
