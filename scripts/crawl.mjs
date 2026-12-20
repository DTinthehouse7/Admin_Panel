import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.join(ROOT, "dist");
const PORT = Number(process.env.CRAWL_PORT || 8137);
const BASE = `http://127.0.0.1:${PORT}`;

if (!fs.existsSync(path.join(DIST, "pages"))) {
  console.error("缺少 dist/，请先执行 npm run build");
  process.exit(1);
}

const server = spawn(process.execPath, [path.join(ROOT, "server.js")], {
  env: { ...process.env, PORT: String(PORT), SERVE_DIR: "dist" },
  stdio: ["ignore", "pipe", "pipe"]
});
server.stderr.on("data", (d) => process.stderr.write(d));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitUp() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(BASE + "/");
      if (r.ok) return;
    } catch (e) {}
    await sleep(100);
  }
  throw new Error("服务未启动");
}

function extractRefs(html) {
  const refs = [];
  let m;
  const attrRe = /(?:src|href)="([^"]+)"/g;
  while ((m = attrRe.exec(html))) refs.push(m[1]);
  const urlRe = /url\((['"]?)([^)'"]+)\1\)/g;
  while ((m = urlRe.exec(html))) refs.push(m[2]);
  return refs;
}

async function main() {
  await waitUp();

  const pages = fs.readdirSync(path.join(DIST, "pages")).filter((f) => f.endsWith(".html"));
  const urls = new Set(["/"]);
  for (const p of pages) urls.add("/pages/" + encodeURI(p));

  if (!(await fetch(BASE + "/")).ok) throw new Error("首页不可用");

  let bad = [];
  // 逐页抓取并收集资源引用
  for (const p of pages) {
    const url = "/pages/" + encodeURI(p);
    const r = await fetch(BASE + url);
    if (!r.ok) { bad.push(`${url} -> ${r.status}`); continue; }
    const html = await r.text();
    for (const ref of extractRefs(html)) {
      if (!ref || /^(https?:|data:|#|javascript:|mailto:)/i.test(ref)) continue;
      const clean = ref.split("#")[0].split("?")[0];
      if (!clean) continue;
      try {
        urls.add(new URL(clean, BASE + url).pathname);
      } catch (e) {}
    }
  }

  const list = [...urls];

  // 图片包全量校验：940 张图逐一确认可访问
  const packIndexPath = path.join(DIST, "pack", "index.json");
  if (fs.existsSync(packIndexPath)) {
    const index = JSON.parse(fs.readFileSync(packIndexPath, "utf8"));
    for (const key of Object.keys(index)) list.push("/pages/" + encodeURI(key));
  }
  const results = [];
  const CONCURRENCY = 24;
  let idx = 0;
  async function worker() {
    while (idx < list.length) {
      const u = list[idx++];
      try {
        const r = await fetch(BASE + encodeURI(decodeURI(u)), { method: "GET" });
        if (!r.ok) results.push(`${u} -> ${r.status}`);
      } catch (e) {
        results.push(`${u} -> ERR`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // 404 语义：未知页面不能返回首页
  const ghost = await fetch(BASE + "/pages/__not_exist__.html");
  if (ghost.status !== 404) results.push(`未知页面返回 ${ghost.status}（应为 404）`);

  const all = bad.concat(results);
  console.log(`页面 ${pages.length} 个 | 请求 ${list.length} 个 | 失败 ${all.length} 个`);
  if (all.length) {
    for (const a of all.slice(0, 30)) console.error(" -", a);
  }
  process.exitCode = all.length ? 1 : 0;
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sleep(100);
    server.kill();
  });
