import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(root, "..", "public");
const files = [
  "index.html",
  "style.css",
  "app.js",
  "supabase-config.js",
  "artigos.html",
  "gestao.html",
  "71D5758F-D8F3-4452-84F8-1A94AF478443.png",
  "E2EB8F43-BF61-4212-ABD6-404C84075103.png",
  "IMG_0270.jpeg"
];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of files) {
  await cp(path.join(root, "..", file), path.join(output, file));
}
await cp(path.join(root, "..", "assets"), path.join(output, "assets"), { recursive: true });
console.log("Vitrine copiada para public/");
