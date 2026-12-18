import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { pageEntries } from "./gen-pages.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const PAGES = path.join(ROOT, "public", "pages");
const ACTIVE_PAGES = path.join(ROOT, "pages");
const MEDIA = path.join(ROOT, "media");

const errors = [];
const warnings = [];

let entries;
try {
  entries = pageEntries();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const pageFiles = entries.map((p) => `${p.slug}.html`);
const pageSet = new Set(entries.map((p) => `${p.slug}.html`));
const slugSet = new Set(entries.map((p) => p.slug));

/* ---------- 1. 菜单与页面一致性 ---------- */
const { default: rawMenu } = await import(pathToFileURL(path.join(ROOT, "src/menu.js")).href);
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, "src/generated/pages.json"), "utf8")).pages;

const MENU = rawMenu;
const menuSlugs = [];
const seen = new Map();
const walkMenu = (items) => {
  for (const it of items) {
    if (it.slug) menuSlugs.push(it);
    if (it.children) walkMenu(it.children);
  }
};
walkMenu(MENU);
for (const it of menuSlugs) {
  if (seen.has(it.slug)) warnings.push(`菜单 slug 重复（允许，同一页面在多个分组挂载）：${it.slug}（${it.title} / ${seen.get(it.slug)}）`);
  seen.set(it.slug, it.title);
  if (!slugSet.has(it.slug)) errors.push(`菜单项「${it.title}」指向不存在的页面：pages/${it.slug}.html`);
  if (/^(index|data|resources|plugins|files)$/.test(it.slug)) errors.push(`slug 使用了保留字：${it.slug}`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(it.slug)) warnings.push(`slug 不是小写短横线格式：${it.slug}`);
}

const unlisted = MANIFEST.filter((p) => !seen.has(p.slug));
for (const slug of slugSet) {
  if (!MANIFEST.find((p) => p.slug === slug)) errors.push(`页面未进入清单：pages/${slug}.html（可执行 npm run gen）`);
}

/* ---------- 2. 跨页链接（.html 字面量） ---------- */
const DEAD_LINKS = new Set([
  "15_1、临时工档案__1_.html", // 原型导出时指向的历史备份页，源包中已不存在
  "报名结果_1.html",
  "车间排产__1_.html",
  "sitemap.html",
  "sitemap-___2026_10_20_.html"
]);
const EXTRA_OK = new Set(["index.html"]); // 外壳自身

function walkFiles(dir, out) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, d.name);
    if (d.isDirectory()) walkFiles(fp, out);
    else out.push(fp);
  }
  return out;
}

const allFiles = [...walkFiles(PAGES, []), ...(fs.existsSync(ACTIVE_PAGES) ? walkFiles(ACTIVE_PAGES, []) : [])];
const IGNORE_LINKS = new Set(["Other.html", "home.html", "index.html", "reload.html"]);
let linkCount = 0;
for (const fp of allFiles) {
  if (!/\.(html|js|css)$/.test(fp)) continue;
  if (/[\\/]plugins[\\/]/.test(fp)) continue; // Axure 调试/站点地图插件，不参与原型导航
  const text = fs.readFileSync(fp, "utf8");
  const re = /["']([A-Za-z0-9_\u4e00-\u9fa5、（）()\-_.]+\.html)["']/g;
  let m;
  while ((m = re.exec(text))) {
    const name = m[1];
    linkCount++;
    if (pageSet.has(name) || EXTRA_OK.has(name) || DEAD_LINKS.has(name) || IGNORE_LINKS.has(name)) continue;
    errors.push(`失效页面链接：${name}（${path.relative(ROOT, fp)}）`);
  }
}

/* ---------- 3. 静态资源引用 ---------- */
const mediaExists = (rel) => {
  const clean = rel.replace(/^\/+/, "").replace(/^pages\//, "");
  if (clean.startsWith("src/")) return fs.existsSync(path.join(ROOT, clean));
  return fs.existsSync(path.join(MEDIA, clean)) || fs.existsSync(path.join(PAGES, clean));
};

const missingAssets = new Map();
function noteMissing(ref, from) {
  const key = ref;
  if (!missingAssets.has(key)) missingAssets.set(key, new Set());
  missingAssets.get(key).add(path.relative(ROOT, from));
}

for (const entry of entries) {
  const file = entry.file;
  const text = fs.readFileSync(file, "utf8");
  const refs = [];
  const attrRe = /(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = attrRe.exec(text))) refs.push(m[1]);
  const urlRe = /url\((['"]?)([^)'"]+)\1\)/g;
  while ((m = urlRe.exec(text))) refs.push(m[2]);

  for (const raw of refs) {
    if (!raw || /^(https?:|data:|#|javascript:|mailto:)/i.test(raw)) continue;
    const clean = raw.split("#")[0].split("?")[0];
    if (!clean) continue;
    if (!mediaExists(clean)) noteMissing(clean, file);
  }
}

if (missingAssets.size) {
  warnings.push(`资源缺失 ${missingAssets.size} 个（原型导出包本身缺失，线上同样 404）`);
}

/* ---------- 4. 自有 JavaScript 语法 ---------- */
function collectJavaScript(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "resources" || entry.name === "files" || entry.name === "plugins") continue;
    const fp = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJavaScript(fp, out);
    else if (entry.name.endsWith(".js")) out.push(fp);
  }
  return out;
}

const scriptFiles = [
  ...collectJavaScript(PAGES),
  ...walkFiles(path.join(ROOT, "src"), []).filter((fp) => fp.endsWith(".js")),
  ...(fs.existsSync(ACTIVE_PAGES) ? walkFiles(ACTIVE_PAGES, []).filter((fp) => fp.endsWith(".js")) : []),
  path.join(ROOT, "server.js"),
  ...fs.readdirSync(path.join(ROOT, "scripts"))
    .filter((name) => name.endsWith(".mjs"))
    .map((name) => path.join(ROOT, "scripts", name))
];

/* ---------- 4b. 资源缓存版本与公共资源引用 ---------- */
const versionSpecs = new Map();
function noteVersion(asset, version, from) {
  if (!versionSpecs.has(asset)) versionSpecs.set(asset, new Map());
  const versions = versionSpecs.get(asset);
  if (!versions.has(version)) versions.set(version, new Set());
  versions.get(version).add(path.relative(ROOT, from));
}

const HTML_VERSION_RE = /(?:src|href)=["']([^"'\s]+\.(?:js|css))\?v=([A-Za-z0-9._-]+)["']/g;
const JS_VERSION_RE = /["']([A-Za-z0-9_./-]+\.(?:js|css))\?v=([A-Za-z0-9._-]+)["']/g;
const normalizeAsset = (raw) => decodeURIComponent(raw).replace(/^\.?\//, "").replace(/^pages\//, "");
const srcScriptFiles = walkFiles(path.join(ROOT, "src"), []).filter((fp) => /\.(js|vue|css)$/.test(fp));
const versionScanFiles = new Set([
  ...allFiles.filter((fp) => /\.(html|js|css)$/.test(fp) && !/[\\/](resources|plugins|files)[\\/]/.test(fp)),
  ...srcScriptFiles,
  path.join(ROOT, "index.html")
]);
for (const fp of versionScanFiles) {
  if (!fs.existsSync(fp)) continue;
  const text = fs.readFileSync(fp, "utf8");
  const re = fp.endsWith(".html") ? HTML_VERSION_RE : JS_VERSION_RE;
  let m;
  while ((m = re.exec(text))) {
    const raw = m[1];
    if (/^(https?:)?\/\//.test(raw)) continue;
    noteVersion(normalizeAsset(raw), m[2], fp);
  }
}
for (const [asset, versions] of versionSpecs) {
  if (versions.size <= 1) continue;
  const detail = [...versions]
    .map(([v, files]) => `${v}（${files.size} 处，如 ${[...files][0]}）`)
    .join(" / ");
  errors.push(`资源缓存版本不一致：${asset} → ${detail}`);
}

const ownPublicAssets = fs.readdirSync(PAGES).filter((name) => /\.(js|css)$/.test(name));
const referenceCorpus = new Map();
for (const fp of allFiles.filter((f) => /\.(html|js|css)$/.test(f))) {
  const text = fs.readFileSync(fp, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  referenceCorpus.set(fp, text);
}
for (const fp of [
  path.join(ROOT, "index.html"),
  path.join(ROOT, "server.js"),
  ...walkFiles(path.join(ROOT, "src"), []).filter((f) => /\.(js|vue|css)$/.test(f))
]) {
  if (fs.existsSync(fp)) {
    const text = fs.readFileSync(fp, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    referenceCorpus.set(fp, text);
  }
}
for (const name of ownPublicAssets) {
  const target = path.join(PAGES, name);
  const referenced = [...referenceCorpus].some(([fp, text]) => path.resolve(fp) !== path.resolve(target) && text.includes(name));
  if (!referenced) errors.push(`公共资源未被引用：public/pages/${name}`);
}

for (const fp of scriptFiles) {
  const result = spawnSync(process.execPath, ["--check", fp], { encoding: "utf8" });
  if (result.status !== 0) {
    errors.push(`JavaScript 语法错误：${path.relative(ROOT, fp)}：${(result.stderr || result.stdout).trim()}`);
  }
}

/* ---------- 5. 输出 ---------- */
console.log("页面数:", pageFiles.length, "| 菜单挂载:", seen.size, "| 自动归入其他页面:", unlisted.length);
console.log("跨页 .html 引用:", linkCount, "| 脚本语法检查:", scriptFiles.length);
console.log("公共脚本/样式:", ownPublicAssets.length, "| 版本化资源:", versionSpecs.size);

if (unlisted.length) {
  console.log("其他页面:", unlisted.map((p) => `${p.title}(${p.slug})`).join("、"));
}
if (missingAssets.size) {
  let i = 0;
  for (const [ref, from] of missingAssets) {
    if (i++ >= 10) { console.log(`  … 其余 ${missingAssets.size - 10} 个省略`); break; }
    console.log(`  [缺失资源] ${ref}  ← ${[...from][0]}`);
  }
}
for (const w of warnings) console.log("警告:", w);

if (errors.length) {
  console.error("\n发现", errors.length, "个错误：");
  for (const e of errors.slice(0, 50)) console.error(" -", e);
  process.exit(1);
}
console.log("\n检查通过");
