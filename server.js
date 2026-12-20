import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SERVE = path.resolve(ROOT, process.env.SERVE_DIR || ".");
const PACK_DIR = path.join(SERVE, "pack");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".pdf": "application/pdf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
  ".mp4": "video/mp4"
};

const INDEX = JSON.parse(fs.readFileSync(path.join(PACK_DIR, "index.json"), "utf8"));
const packFd = fs.openSync(path.join(PACK_DIR, "images.pack"), "r");

function notFound(res) {
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("404 Not Found");
}

function sendPacked(req, res, meta) {
  const buf = Buffer.alloc(meta.l);
  fs.readSync(packFd, buf, 0, meta.l, meta.o);
  res.writeHead(200, {
    "Content-Type": meta.t,
    "Content-Length": meta.l,
    "Cache-Control": "public, max-age=604800"
  });
  if (req.method === "HEAD") return res.end();
  res.end(buf);
}

/* 全站统一「状态 + 按钮」基线：仅向 /pages 下的页面注入公共内核。
 * 内核默认只提供 window.UiStandard 与状态芯片着色，不改动老页面按钮/DOM。 */
const UI_SCRIPT = '<script src="ui-standard.js"></script>';
function serverDateString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function injectServerDate(html) {
  if (/window\.__WS_SERVER_DATE__/.test(html)) return html;
  const script = `<script>window.__WS_SERVER_DATE__=${JSON.stringify(serverDateString())};</script>`;
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, script + "</head>");
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + script);
  return script + html;
}
function injectUiStandard(html) {
  if (/ui-standard\.js/.test(html)) return html;
  // 放在 </head> 前，避免插到 charset meta 之前；同时保证业务脚本执行前 UiStandard 已就绪
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, UI_SCRIPT + "</head>");
  }
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (m) => m + UI_SCRIPT);
  }
  return UI_SCRIPT + html;
}

function sendFile(req, res, filePath) {
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) return notFound(res);
    const ext = path.extname(filePath).toLowerCase();
    const isPageHtml = ext === ".html" &&
      filePath.split(path.sep).includes("pages");

    if (isPageHtml) {
      return fs.readFile(filePath, (readErr, buf) => {
        if (readErr) return notFound(res);
        const body = Buffer.from(injectUiStandard(injectServerDate(buf.toString("utf8"))), "utf8");
        res.writeHead(200, {
          "Content-Type": MIME[ext] || "text/html; charset=utf-8",
          "Content-Length": body.length,
          "Cache-Control": "no-cache"
        });
        if (req.method === "HEAD") return res.end();
        res.end(body);
      });
    }

    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": /\.(html|css|js|json)$/i.test(ext) ? "no-cache" : "public, max-age=3600"
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain" });
    return res.end("Method Not Allowed");
  }

  let pathname;
  try {
    pathname = decodeURIComponent((req.url || "/").split("?")[0]);
  } catch (e) {
    return notFound(res);
  }

  const key = pathname.replace(/^\/+/, "");

  // 图片包命中：精确键 -> 去掉 pages/ 前缀再匹配
  if (INDEX[key]) return sendPacked(req, res, INDEX[key]);
  if (key.startsWith("pages/") && INDEX[key.slice(6)]) return sendPacked(req, res, INDEX[key.slice(6)]);

  if (pathname === "/" || pathname === "") pathname = "/index.html";
  const target = path.normalize(path.join(SERVE, pathname));
  if (target !== SERVE && !target.startsWith(SERVE + path.sep)) return notFound(res);

  fs.stat(target, (err, st) => {
    if (!err && st.isDirectory()) return sendFile(req, res, path.join(target, "index.html"));
    if (!err && st.isFile()) return sendFile(req, res, target);
    if (!path.extname(target)) return sendFile(req, res, target + ".html");
    notFound(res);
  });
});

const PORT = Number(process.env.PORT || 8000);
server.listen(PORT, "0.0.0.0", () => {
  console.log("admin prototype server listening on 0.0.0.0:" + PORT + " root=" + SERVE);
});
