import { state } from "../core/state.js";
import { pageUrl } from "../core/router.js";
import { patchFrameInteractions } from "../core/interactions.js";

let elFrame, elWrap, elContent, elSizer, elLoader;
let loadTimer = null;
let onFrameNavigate = () => {};
let navigateShell = () => {};

export function initFrame(opts) {
  elFrame = opts.elFrame;
  elWrap = opts.elWrap;
  elContent = opts.elContent;
  elSizer = opts.elSizer;
  elLoader = opts.elLoader;
  onFrameNavigate = opts.onNavigate || (() => {});
  navigateShell = opts.navigateShell || (() => {});

  elFrame.addEventListener("load", () => {
    endLoading();
    measure();
    setTimeout(measure, 350);
    syncRouteFromFrame();
    // 给 iframe 内页面补交互补丁（跳转/弹窗/Tab 切换/提示）
    patchFrameInteractions(elFrame, navigateShell);
  });
}

export function setPage(slug) {
  elWrap.style.display = "block";
  const url = pageUrl(slug);
  if (elFrame.getAttribute("src") !== url) {
    state.contentW = 0;
    state.contentH = 0;
    elFrame.setAttribute("src", url);
  }
}

export function hideFrame() {
  elWrap.style.display = "none";
  if (elSizer) elSizer.style.height = "0";
}

/* iframe 内部发生跨页跳转时，把外壳的菜单/地址同步过去（不重载 iframe） */
function syncRouteFromFrame() {
  let pathname = "";
  try { pathname = elFrame.contentWindow.location.pathname; } catch (e) { return; }
  const m = /\/pages\/([^/]+)\.html$/.exec(decodeURIComponent(pathname));
  if (!m) return;
  const slug = m[1];
  if (slug && slug !== state.slug) onFrameNavigate(slug);
}

/* 量取页面真实内容尺寸（去掉 Axure 画布多余留白），按内容宽度铺满 */
export function measure() {
  let doc;
  try { doc = elFrame.contentDocument; } catch (e) { return; }
  if (!doc || !doc.documentElement) return;
  const de = doc.documentElement;
  const bd = doc.body;
  if (!bd) return;

  /* 手写页可声明 data-fill=1；Axure 导出页（含 #base）同样处理：
     内容不足一屏时按视口高度撑满，避免页面下方露出外壳灰底（留白） */
  const fill = de.getAttribute("data-fill") === "1";
  const hasBase = !!doc.getElementById("base");
  state.fillHeight = fill || hasBase;
  /* 量取自然高度时必须先把 iframe 压扁，否则 scrollHeight 会等于当前 iframe 高度，
     从高页面切到矮页面时高度就永远缩不回去，底部会留下大片空白 */
  const natural = fill || hasBase;
  let prevH = null;
  if (natural) {
    prevH = elFrame.style.height;
    elFrame.style.height = "1px";
    void elFrame.offsetHeight;
  }

  try {
    let cw = Math.max(de.scrollWidth || 0, bd ? bd.scrollWidth : 0);
    let ch = Math.max(de.scrollHeight || 0, bd ? bd.scrollHeight : 0);

    try {
      const nodes = doc.querySelectorAll("#base, #base *");
      let maxR = 0, maxB = 0;
      const limit = Math.min(nodes.length, 6000);
      for (let i = 0; i < limit; i++) {
        const el = nodes[i];
        if (!el.getBoundingClientRect) continue;
        const st = doc.defaultView.getComputedStyle(el);
        if (st.display === "none" || st.visibility === "hidden") continue;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (r.right > maxR) maxR = r.right;
        if (r.bottom > maxB) maxB = r.bottom;
      }
      if (maxR > 300) cw = Math.min(cw || maxR, Math.ceil(maxR) + 2);
      if (maxB > 300) ch = Math.max(ch, Math.ceil(maxB));
    } catch (e) {}

    /* 手写页没有 #base 锚点：按 body 的实际内容尺寸测量，
       避免把 iframe 默认画布（1920）当成页面宽度而留出右侧空白 */
    if (!doc.getElementById("base")) {
      const bw = Math.ceil(bd.getBoundingClientRect().width);
      const bh = Math.ceil(bd.getBoundingClientRect().height);
      if (bw > 300) cw = bw;
      if (bh > 300) ch = bh;
    }

    state.contentW = Math.max(cw || 0, 960);
    state.contentH = Math.max(ch || 0, 600);
  } finally {
    if (prevH !== null) elFrame.style.height = prevH;
  }

  fit();
}

export function fit(depth) {
  if (!state.slug) return;
  depth = depth || 0;
  const w = elContent.clientWidth;
  const cw = state.contentW || 1920;
  const chh = state.contentH || 990;
  let scale = w / cw;
  /* 小尺寸页面（弹窗、下拉示例等）不放大，居中显示 */
  const maxScale = cw >= 1200 ? 1.3 : 1;
  if (scale > maxScale) scale = maxScale;
  /* data-fill 页面：内容不足一屏时把 iframe 撑到视口高度，避免容器外留白 */
  let hh = chh;
  if (state.fillHeight) {
    const minH = Math.ceil(elContent.clientHeight / scale);
    if (minH > hh) hh = minH;
  }
  const offsetLeft = Math.max(0, (w - cw * scale) / 2);
  elWrap.style.transform = "scale(" + scale + ")";
  elWrap.style.transformOrigin = "top left";
  elWrap.style.width = cw + "px";
  elWrap.style.height = hh + "px";
  elWrap.style.marginLeft = offsetLeft + "px";
  elFrame.style.width = cw + "px";
  elFrame.style.height = hh + "px";
  /* 用 floor 避免撑高 1px 诱发竖向滚动条，导致可用宽度变小 */
  if (elSizer) elSizer.style.height = Math.max(1, Math.floor(hh * scale)) + "px";
  /* 滚动条显隐会改变 clientWidth：若本次设置后宽度变了，立即按新宽度再适配，
     避免出现横向滚动条或右侧灰边（递归最多 3 层，稳定即停） */
  const w2 = elContent.clientWidth;
  if (w2 !== w && depth < 3) fit(depth + 1);
}

export function startLoading() {
  elLoader.classList.remove("done");
  elLoader.classList.add("on");
  clearTimeout(loadTimer);
  loadTimer = setTimeout(() => elLoader.classList.remove("on"), 6000);
}

export function endLoading() {
  clearTimeout(loadTimer);
  elLoader.classList.remove("on");
  elLoader.classList.add("done");
  setTimeout(() => { elLoader.classList.remove("done"); elLoader.style.width = "0"; }, 350);
}

export function currentFrameSrc() {
  return elFrame.getAttribute("src") || "";
}
