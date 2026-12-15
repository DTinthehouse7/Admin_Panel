import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const DOCS = path.join(ROOT, "public", "docs");
const MANIFEST = path.join(ROOT, "src", "generated", "pages.json");

if (!fs.existsSync(path.join(DOCS, "index.json"))) {
  console.error("缺少 public/docs/index.json");
  process.exit(1);
}
if (!fs.existsSync(MANIFEST)) {
  console.error("缺少 src/generated/pages.json，请先执行 npm run gen");
  process.exit(1);
}

const index = JSON.parse(fs.readFileSync(path.join(DOCS, "index.json"), "utf8"));
const pages = JSON.parse(fs.readFileSync(MANIFEST, "utf8")).pages;
const slugSet = new Set(pages.map((p) => p.slug));

const errors = [];
const moduleIds = new Set();
const covered = new Set();

for (const mod of index.modules || []) {
  if (moduleIds.has(mod.id)) errors.push(`文档模块 id 重复：${mod.id}`);
  moduleIds.add(mod.id);

  const file = path.join(DOCS, mod.file || "");
  if (!mod.file || !fs.existsSync(file)) {
    errors.push(`模块「${mod.title}」的正文文件不存在：${mod.file}`);
    continue;
  }

  for (const p of mod.pages || []) {
    covered.add(p.slug);
    if (!slugSet.has(p.slug)) errors.push(`模块「${mod.title}」登记了不存在的页面：${p.slug}`);
  }

  const html = fs.readFileSync(file, "utf8");
  const slugs = new Set();
  const re = /data-slug="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) slugs.add(m[1]);
  for (const s of slugs) {
    covered.add(s);
    if (!slugSet.has(s)) errors.push(`文档「${mod.title}」中的链接失效：${s}`);
  }

  console.log(`模块 ${mod.title}：页面 ${(mod.pages || []).length} 个，正文链接 ${slugs.size} 个，正文 ${(html.length / 1024).toFixed(1)}KB`);
}

const uncovered = pages.filter((p) => !covered.has(p.slug));
console.log(`\n原型页面 ${pages.length} 个，已有需求文档 ${covered.size} 个，未覆盖 ${uncovered.length} 个`);
if (uncovered.length) {
  console.log("未覆盖页面：" + uncovered.slice(0, 20).map((p) => p.title).join("、") + (uncovered.length > 20 ? " …" : ""));
}

if (errors.length) {
  console.error("\n发现 " + errors.length + " 个错误：");
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log("\n文档检查通过");
