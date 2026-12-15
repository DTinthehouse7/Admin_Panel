import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PAGE_DIRS = [path.join(ROOT, "pages"), path.join(ROOT, "public", "pages")];
const OUT = path.join(ROOT, "src", "generated", "pages.json");

/** 去掉 Axure 导出标题里的编号前缀，如 "6.1、产品档案" -> "产品档案" */
function cleanTitle(raw) {
  return String(raw || "")
    .replace(/^\s*\d+(\.\d+)*\s*[、.．]?\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function pageEntries() {
  const entries = new Map();
  for (const dir of PAGE_DIRS) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith(".html")) continue;
      const slug = name.slice(0, -5);
      const file = path.join(dir, name);
      if (entries.has(slug)) {
        throw new Error(`页面 slug 重复：${slug}（${path.relative(ROOT, entries.get(slug).file)} 与 ${path.relative(ROOT, file)}）`);
      }
      entries.set(slug, { slug, file, source: dir === PAGE_DIRS[0] ? "src" : "legacy" });
    }
  }
  return [...entries.values()];
}

export function generate() {
  const pages = pageEntries().map(({ slug, file, source }) => {
    const html = fs.readFileSync(file, "utf8");
    const m = /<title>([\s\S]*?)<\/title>/i.exec(html);
    return { slug, title: cleanTitle(m ? m[1] : slug), source };
  }).sort((a, b) => a.slug.localeCompare(b.slug));

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ pages }, null, 2) + "\n", "utf8");
  return { pages };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { pages } = generate();
  console.log(`已生成 ${path.relative(ROOT, OUT)}：${pages.length} 个页面`);
}
