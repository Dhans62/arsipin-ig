import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const required = [
  "README.md", "package.json", "capacitor.config.json",
  "docs/RENCANA.md", "docs/FASE-0.md",
  "web/index.html", "web/styles.css", "web/app.js", "web/manifest.webmanifest", "web/sw.js",
  "web/js/core.js", "web/js/profile-parser.js", "web/js/adapter.js", "web/js/sample-data.js",
  ".github/workflows/check.yml", ".github/workflows/pages.yml", ".github/workflows/android.yml",
];
const failures = [];
for (const file of required) {
  try {
    const info = await stat(join(root, file));
    if (!info.isFile() || info.size === 0) failures.push(`File kosong: ${file}`);
  } catch {
    failures.push(`File hilang: ${file}`);
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (["node_modules", ".git", "build", ".gradle"].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files;
}

const emojiPattern = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
const textExtensions = /\.(html|css|js|mjs|json|md|yml|yaml|webmanifest|svg)$/i;
for (const file of await walk(root)) {
  if (!textExtensions.test(file) || file.endsWith("scripts/check.mjs")) continue;
  const text = await readFile(file, "utf8");
  if (emojiPattern.test(text)) failures.push(`Emoji ditemukan: ${file.replace(root, "")}`);
  if (/allorigins|corsproxy|thingproxy|proxy\.cors/i.test(text)) {
    failures.push(`Proxy publik ditemukan: ${file.replace(root, "")}`);
  }
}

const appJs = await readFile(join(root, "web/app.js"), "utf8");
if (/\bfetch\s*\(/.test(appJs)) failures.push("web/app.js tidak boleh fetch langsung; adapter native yang bertugas.");

const indexHtml = await readFile(join(root, "web/index.html"), "utf8");
const stylesCss = await readFile(join(root, "web/styles.css"), "utf8");
if (/parsed-chip|parsedChip/.test(indexHtml + appJs + stylesCss)) {
  failures.push("Chip username/link hasil parsing tidak boleh tampil di UI.");
}
if (/placeholder="[^"]*instagram\.com\/username/.test(indexHtml)) {
  failures.push("Placeholder input tidak boleh memuat contoh link akun.");
}
if (/id="profileInput"[^>]*\svalue=/.test(indexHtml)) {
  failures.push("Input profil harus mulai kosong.");
}
if (!/-webkit-tap-highlight-color:\s*transparent/.test(stylesCss)) {
  failures.push("Highlight biru bawaan browser belum dimatikan.");
}
if (!/::selection\s*\{/.test(stylesCss) || !/:active\s*\{/.test(stylesCss)) {
  failures.push("Selection dan active state harus memakai tema Arsipin IG.");
}
const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const version = packageJson.version;
for (const [file, text] of [
  ["web/index.html", indexHtml],
  ["web/styles.css", stylesCss],
  ["web/app.js", appJs],
  ["web/js/adapter.js", await readFile(join(root, "web/js/adapter.js"), "utf8")],
  ["web/sw.js", await readFile(join(root, "web/sw.js"), "utf8")],
  ["android/app/build.gradle", await readFile(join(root, "android/app/build.gradle"), "utf8")],
]) {
  if (file !== "web/styles.css" && file !== "web/app.js" && !text.includes(version)) {
    failures.push(`Versi ${version} tidak konsisten di ${file}.`);
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(`Pemeriksaan dasar lolos: ${required.length} file wajib ada, tanpa emoji, tanpa proxy publik, tanpa chip parsing, tanpa highlight biru bawaan.`);
