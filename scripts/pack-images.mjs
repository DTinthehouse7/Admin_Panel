import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const MEDIA = path.join(ROOT, "media");
const DIST = path.join(ROOT, "dist");
const OUT_DIR = path.join(DIST, "pack");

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

function walk(dir, base, out) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, d.name);
    if (d.isDirectory()) walk(fp, base, out);
    else out.push(path.relative(base, fp).split(path.sep).join("/"));
  }
}

export function packImages() {
  if (!fs.existsSync(MEDIA)) throw new Error("缺少 media/ 目录");
  const files = [];
  walk(MEDIA, MEDIA, files);

  // vite build 会清空 dist，缓存母本放在 dist 之外
  const CACHE = path.join(ROOT, ".pack-cache");
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const packPath = path.join(OUT_DIR, "images.pack");
  const indexPath = path.join(OUT_DIR, "index.json");

  // media 内容指纹（数量|总字节|最大 mtime）：未变化时跳过整体重打包，仅拷贝缓存
  let count = 0, total = 0, maxM = 0;
  for (const rel of files) {
    const st = fs.statSync(path.join(MEDIA, rel));
    count++; total += st.size;
    if (st.mtimeMs > maxM) maxM = st.mtimeMs;
  }
  const stamp = `${count}|${total}|${Math.round(maxM)}`;

  let removed = 0;
  const prune = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, d.name);
      if (d.isDirectory()) prune(fp);
      else if (MIME[path.extname(d.name).toLowerCase()]) { fs.unlinkSync(fp); removed++; }
    }
  };

  const cachePack = path.join(CACHE, "images.pack");
  const cacheIndex = path.join(CACHE, "index.json");
  const cacheStamp = path.join(CACHE, "stamp.txt");

  if (fs.existsSync(cachePack) && fs.existsSync(cacheIndex) &&
      fs.existsSync(cacheStamp) && fs.readFileSync(cacheStamp, "utf8") === stamp) {
    fs.copyFileSync(cachePack, packPath);
    fs.copyFileSync(cacheIndex, indexPath);
    prune(path.join(DIST, "pages"));
    return { files: count, bytes: total, packPath, removed, skipped: true };
  }

  const index = {};
  const fd = fs.openSync(cachePack, "w");
  let offset = 0;
  try {
    for (const rel of files) {
      const buf = fs.readFileSync(path.join(MEDIA, rel));
      fs.writeSync(fd, buf);
      index[rel] = { o: offset, l: buf.length, t: MIME[path.extname(rel).toLowerCase()] || "application/octet-stream" };
      offset += buf.length;
    }
  } finally {
    fs.closeSync(fd);
  }
  fs.writeFileSync(cacheIndex, JSON.stringify(index), "utf8");
  fs.writeFileSync(cacheStamp, stamp, "utf8");
  fs.copyFileSync(cachePack, packPath);
  fs.copyFileSync(cacheIndex, indexPath);

  // 确保构建产物里不残留图片文件（规避部署平台图片数量限制）
  prune(path.join(DIST, "pages"));

  return { files: count, bytes: offset, packPath, removed, skipped: false };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = packImages();
  console.log(r.skipped
    ? `图片未变化，跳过打包（${r.files} 张，${(r.bytes / 1024 / 1024).toFixed(1)}MB），清理 dist 内图片 ${r.removed} 个`
    : `图片打包完成：${r.files} 张，${(r.bytes / 1024 / 1024).toFixed(1)}MB，清理 dist 内图片 ${r.removed} 个`);
}
