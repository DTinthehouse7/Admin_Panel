import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { generate, pageEntries } from "./scripts/gen-pages.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));

const MIME = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon"
};

/**
 * 开发期：页面引用的图片在 public/pages 里不存在时，回落到 media/ 目录。
 * 生产：图片被 pack-images 打进 pack，由 server.js 提供。
 */
function mediaFallback() {
  const handler = (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    let pathname;
    try {
      pathname = decodeURIComponent((req.url || "").split("?")[0]);
    } catch (e) {
      return next();
    }
    if (!pathname.startsWith("/pages/")) return next();
    const rel = pathname.slice("/pages/".length);
    const pubFile = path.join(ROOT, "public", "pages", rel);
    if (fs.existsSync(pubFile) && fs.statSync(pubFile).isFile()) return next();

    const mediaRoot = path.join(ROOT, "media");
    const fp = path.join(mediaRoot, rel);
    if (!fp.startsWith(mediaRoot + path.sep)) return next();
    if (!fs.existsSync(fp) || !fs.statSync(fp).isFile()) return next();

    res.setHeader("Content-Type", MIME[path.extname(fp).toLowerCase()] || "application/octet-stream");
    res.setHeader("Cache-Control", "no-cache");
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(fp).pipe(res);
  };

  return {
    name: "media-fallback",
    configureServer(server) { server.middlewares.use(handler); },
    configurePreviewServer(server) { server.middlewares.use(handler); }
  };
}

/** 页面清单自动生成：pages/ 与 public/pages/ 下增删 HTML 时更新 src/generated/pages.json */
function pageManifest() {
  return {
    name: "page-manifest",
    buildStart() { generate(); },
    configureServer(server) {
      for (const dir of [path.join(ROOT, "pages"), path.join(ROOT, "public", "pages")]) {
        try { server.watcher.add(dir); } catch (e) {}
      }
      const regen = (file) => { if (file.endsWith(".html")) generate(); };
      server.watcher.on("add", regen);
      server.watcher.on("unlink", regen);
    }
  };
}

/** 开发期与 server.js 运行时保持一致：给 /pages 下的页面注入统一交互内核 */
function uiStandardInject() {
  return {
    name: "ui-standard-inject",
    transformIndexHtml(html, ctx) {
      const url = (ctx && ctx.path) || "";
      if (!url.startsWith("/pages/") || /ui-standard\.js/.test(html)) return html;
      const tag = '<script src="/pages/ui-standard.js"></script>';
      if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, tag + "</head>");
      return tag + html;
    }
  };
}

export default defineConfig({
  appType: "mpa",
  publicDir: path.join(ROOT, "public"),
  plugins: [vue(), pageManifest(), mediaFallback(), uiStandardInject()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: path.join(ROOT, "index.html"),
        ...Object.fromEntries(pageEntries().filter((p) => p.source === "src").map((p) => [p.slug, p.file]))
      }
    }
  }
});
