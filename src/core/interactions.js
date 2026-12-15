/**
 * 原型交互补丁层
 *
 * 我们把 Axure 导出页放进 iframe，但 Axure 导出的原型是纯静态的（没有定义跳转、弹窗、输入验证等）。
 * 本模块负责在 iframe load 后，根据页面标题自动识别常见交互元素并注入行为，
 * 让原型能跑通完整的用户流程。
 *
 * 设计原则：
 *   1. 不修改 Axure 导出文件本身，补丁完全在外层通过 DOM API 完成。
 *   2. 行为可覆盖、可扩展——新页面进来只需要加一条规则。
 *   3. 操作类按钮（删除、审核、确认）统一走 shell 级的 toast / confirm，保证风格一致。
 */

/* ========== 通用工具 ========== */

const TARGET_BLANK = "_blank"; // 让 iframe 内点击打开新窗口，避免 iframe 内跳转后外壳不同步

function findByText(doc, selector, text, partial) {
  const nodes = doc.querySelectorAll(selector);
  const hit = [];
  nodes.forEach((n) => {
    const t = (n.innerText || n.textContent || "").trim();
    if (partial ? t.includes(text) : t === text) hit.push(n);
  });
  return hit;
}

function addClick(el, fn) {
  if (!el || el.dataset.interactionAttached) return;
  el.dataset.interactionAttached = "1";
  el.style.cursor = "pointer";
  el.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    try { fn(el, e); } catch (err) { console.error("[patch]", err); }
  });
}

function attachFindClick(doc, selector, text, fn) {
  const nodes = findByText(doc, selector, text, true);
  nodes.forEach((n) => addClick(n, fn));
  return nodes.length;
}

/* ========== 全局提示（toast / confirm）========== */

function ensureToastHost() {
  let host = document.getElementById("__proto_toast_host");
  if (host) return host;
  host = document.createElement("div");
  host.id = "__proto_toast_host";
  host.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:99999;display:flex;" +
    "align-items:flex-start;justify-content:center;padding-top:24px;";
  document.body.appendChild(host);

  const style = document.createElement("style");
  style.textContent = `
    #__proto_toast_host .__t {
      pointer-events:auto;background:rgba(35,37,63,.92);color:#fff;
      padding:12px 20px;border-radius:8px;font-size:14px;line-height:1.6;
      box-shadow:0 8px 30px rgba(0,0,0,.25);max-width:440px;
      display:flex;align-items:center;gap:8px;
    }
    #__proto_toast_host .__t.ok { background:#0f8a4f; }
    #__proto_toast_host .__t.warn { background:#c7742a; }
    #__proto_toast_host .__t.err { background:#b5393f; }
    #__proto_toast_host .__t.info { background:rgba(35,37,63,.92); }
    #__proto_toast_host .__t button {
      margin-left:12px;background:rgba(255,255,255,.2);border:0;color:#fff;
      padding:4px 10px;border-radius:4px;font-size:12px;cursor:pointer;
    }
    #__proto_toast_host .__mask { pointer-events:auto; position:absolute; inset:0; background:rgba(0,0,0,.35); display:flex; align-items:center; justify-content:center; }
    #__proto_toast_host .__dlg { pointer-events:auto; background:#fff; color:#23253f; padding:20px 24px; border-radius:10px; min-width:320px; box-shadow:0 12px 40px rgba(0,0,0,.3); }
    #__proto_toast_host .__dlg h4 { margin:0 0 12px; font-size:15px; }
    #__proto_toast_host .__dlg p { margin:0 0 18px; font-size:13px; color:#666; }
    #__proto_toast_host .__dlg .btns { display:flex; gap:8px; justify-content:flex-end; }
    #__proto_toast_host .__dlg button { border:1px solid #ddd; background:#fff; color:#333; padding:6px 16px; border-radius:6px; cursor:pointer; font-size:13px; }
    #__proto_toast_host .__dlg button.primary { background:#2073cf; color:#fff; border-color:#2073cf; }
  `;
  document.head.appendChild(style);
  return host;
}

function toast(msg, type) {
  const host = ensureToastHost();
  const el = document.createElement("div");
  el.className = "__t " + (type || "info");
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => { el.style.transition = "opacity .2s"; el.style.opacity = "0"; }, 1600);
  setTimeout(() => el.remove(), 2000);
}

function protoConfirm(title, msg, { ok = "确定", cancel = "取消" } = {}) {
  return new Promise((resolve) => {
    const host = ensureToastHost();
    const mask = document.createElement("div");
    mask.className = "__mask";
    const dlg = document.createElement("div");
    dlg.className = "__dlg";
    dlg.innerHTML = `<h4>${title || "确认操作"}</h4><p>${msg || "确定要执行该操作吗？"}</p>` +
      `<div class="btns"><button class="__cancel">${cancel}</button><button class="primary __ok">${ok}</button></div>`;
    mask.appendChild(dlg);
    host.appendChild(mask);
    const close = (v) => { mask.remove(); resolve(v); };
    dlg.querySelector(".__cancel").onclick = () => close(false);
    dlg.querySelector(".__ok").onclick = () => close(true);
  });
}

/* ========== 页面交互规则 ========== */

/* 规则定义：key 为识别用的页面标题关键字（模糊匹配），value 为补丁函数
 *
 * 补丁函数接收一个参数：ctx = { doc (iframe document), navigateShell(slug), toast(msg,type), confirm(title,msg) }
 */

const PATCHES = {
  "车间排产列表": patchScheduleList,
  "新增车间排产": patchScheduleNew,
  "添加排产": patchScheduleAdd
};

function patchScheduleList(ctx) {
  const { doc, navigateShell, toast, confirm } = ctx;

  // +新增 → 跳到新增车间排产
  attachFindClick(doc, "div, p, a, span", "新增", () => navigateShell("workshop-schedule-new"));

  // 搜索 / 重置 → 提示
  attachFindClick(doc, "div, p, a", "搜索", () => toast("模拟查询：已应用筛选条件（原型演示）", "ok"));
  attachFindClick(doc, "div, p, a", "重置", () => toast("模拟重置：已清空查询条件（原型演示）", "info"));

  // 编辑 / 审核 / 删除 / 取消订单 → 操作提示
  attachFindClick(doc, "div, p, a", "编辑", () => toast("打开编辑表单（原型演示）", "info"));
  attachFindClick(doc, "div, p, a", "审核", () => toast("打开审核流程（原型演示）", "info"));
  attachFindClick(doc, "div, p, a", "删除", async () => {
    const ok = await confirm("删除确认", "确定要删除这条排产记录吗？删除后不可恢复。");
    if (ok) toast("已删除该排产记录（原型演示）", "err");
  });
  attachFindClick(doc, "div, p, a", "取消订单", async () => {
    const ok = await confirm("取消订单", "取消订单后该排产将停止，是否继续？");
    if (ok) toast("订单已取消（原型演示）", "warn");
  });

  // 详情 Tab 切换：基本信息/锁重信息/派单信息/交货信息/退货信息/操作日志
  const tabNames = ["基本信息", "锁重信息", "派单信息", "交货信息", "退货信息", "操作日志"];
  tabNames.forEach((n) => {
    attachFindClick(doc, "div, p, a", n, () => toast(`切换到「${n}」Tab（原型演示）`, "info"));
  });
}

function patchScheduleNew(ctx) {
  const { doc, navigateShell, toast } = ctx;

  // +添加排产 → 跳到添加排产页面
  attachFindClick(doc, "div, p, a", "添加排产", () => navigateShell("workshop-schedule-add"));

  // 其他按钮：查询 / 关闭 / 排序
  attachFindClick(doc, "div, p, a", "查询", () => toast("已应用筛选（原型演示）", "ok"));
  attachFindClick(doc, "div, p, a", "关闭", () => navigateShell("workshop-schedule-list"));
  ["按订单", "按产品", "按客户"].forEach((n) => {
    attachFindClick(doc, "div, p, a", n, () => toast(`排序方式：${n}（原型演示）`, "info"));
  });
}

function patchScheduleAdd(ctx) {
  const { doc, navigateShell, toast, confirm } = ctx;

  // +确认排产 → 弹窗确认 → 成功后回到列表
  attachFindClick(doc, "div, p, a", "确认排产", async () => {
    const ok = await confirm("确认排产", "请核对排产量和工序分配，确认后将提交到车间。", { ok: "确认提交" });
    if (!ok) return;
    toast("排产已提交，正在返回列表...", "ok");
    setTimeout(() => navigateShell("workshop-schedule-list"), 800);
  });

  // 关闭（X）→ 返回列表
  attachFindClick(doc, "div, p, a", "关闭", () => navigateShell("workshop-schedule-list"));
  attachFindClick(doc, "div, p, a", "×", () => navigateShell("workshop-schedule-list"));

  // 输入框 placeholder 提示（让用户知道这些是可编辑的）
  const inputs = doc.querySelectorAll("input, textarea");
  inputs.forEach((inp) => {
    if (!inp.placeholder) inp.placeholder = "请输入";
    inp.style.outline = "1px dashed rgba(32,115,207,.45)";
    inp.style.outlineOffset = "2px";
  });
}

/* ========== 主入口：给当前 iframe 页面打补丁 ========== */

/**
 * 给 iframe 里的 Axure 原型打上交互补丁。
 * @param {HTMLIFrameElement} iframe
 * @param {(slug:string)=>void} navigateShell  让外壳跳到某个 slug
 */
export function patchFrameInteractions(iframe, navigateShell) {
  try {
    const doc = iframe.contentDocument;
    if (!doc) return;
    /* 自定义页面（data-custom="1"）交互由页面自身实现，不再注入 Axure 补丁 */
    if (doc.documentElement && doc.documentElement.getAttribute("data-custom") === "1") return;
    const title = (doc.title || "").trim();
    if (!title) return;

    // 先移除旧补丁（iframe reload 后 DOM 变了，但 JS 绑定可能残留）
    try {
      const host = iframe.ownerDocument.getElementById("__proto_toast_host");
      if (host) host.remove();
    } catch (e) {}

    const ctx = {
      doc,
      navigateShell: (slug) => navigateShell && navigateShell(slug),
      toast,
      confirm: protoConfirm
    };

    // 按标题模糊匹配对应补丁
    for (const key of Object.keys(PATCHES)) {
      if (title.includes(key)) {
        PATCHES[key](ctx);
        return;
      }
    }
    // 通用补丁：任何带"新增"、"返回"、"关闭"文字的按钮都提示
    const generic = [
      ["div, p, a", "返回", () => navigateShell && navigateShell("workshop-schedule-list")],
      ["div, p, a", "关闭", () => toast("关闭当前面板（原型演示）", "info")],
      ["div, p, a", "保存", () => toast("已保存（原型演示）", "ok")],
      ["div, p, a", "提交", () => toast("已提交（原型演示）", "ok")]
    ];
    if (generic.some(([s, t, fn]) => attachFindClick(doc, s, t, fn))) {
      // 通用补丁已附加
    }
  } catch (err) {
    // 跨域或 iframe 尚未就绪：静默失败
  }
}

/**
 * 列出页面中可以自动识别的交互（供后端 / 管理员参考用）。
 * 这是个同步的纯扫描函数，不注入事件。
 */
export function scanInteractions(doc) {
  const items = [];
  const textNodes = doc.querySelectorAll("div, p, a, button, span");
  const KEYWORDS = [
    "新增", "添加", "编辑", "删除", "审核", "取消", "保存", "提交", "确认",
    "搜索", "查询", "筛选", "重置", "返回", "关闭",
    "导入", "导出", "打印", "下载",
    "基本信息", "锁重信息", "派单信息", "交货信息", "退货信息", "操作日志",
    "下一步", "上一步", "完成", "完成"
  ];
  textNodes.forEach((n) => {
    const t = (n.innerText || n.textContent || "").trim();
    if (!t || t.length > 12) return;
    if (KEYWORDS.some((kw) => t.includes(kw))) {
      items.push({ text: t, tag: n.tagName });
    }
  });
  return items;
}
