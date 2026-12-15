import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PAGES_DIR = path.join(ROOT, "public", "pages");
const OUT = path.join(ROOT, "src", "generated", "pages.json");

/** 去掉 Axure 导出标题里的编号前缀，如 "6.1、产品档案" -> "产品档案" */
function cleanTitle(raw) {
  return String(raw || "")
    .replace(/^\s*\d+(\.\d+)*\s*[、.．]?\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function generate() {
  if (!fs.existsSync(PAGES_DIR)) return { pages: [] };
  const pages = fs
    .readdirSync(PAGES_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".html"))
    .map((d) => {
      const slug = d.name.slice(0, -5);
      const html = fs.readFileSync(path.join(PAGES_DIR, d.name), "utf8");
      const m = /<title>([\s\S]*?)<\/title>/i.exec(html);
      return { slug, title: cleanTitle(m ? m[1] : slug) };
    })
    .sort((a, b) => a.slug.localeCompare(b.slug));

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ pages }, null, 2) + "\n", "utf8");
  return { pages };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { pages } = generate();
  console.log(`已生成 ${path.relative(ROOT, OUT)}：${pages.length} 个页面`);
}
