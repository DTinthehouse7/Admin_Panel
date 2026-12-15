/* 顶栏待办中心：待查看 / 待处理 / 已完成 三态流转的原型实现。
 * 数据保存在浏览器 localStorage，仅用于原型演示。 */
const STORE_KEY = "shell_todo_v2";

const DEMO_ITEMS = [
  { id: "t1", type: "客户订单", tone: "blue", title: "客户订单待审核", desc: "安盛华集团 · 500 件", no: "KH20261204009", time: "10 分钟前", status: "unread", slug: "customer-order-proto" },
  { id: "t2", type: "生产订单", tone: "orange", title: "客户订单已审核，等待派单", desc: "安盛华集团 · 500 件", no: "PJ3000105261200009", time: "32 分钟前", status: "unread", slug: "sys-dispatch-order" },
  { id: "t3", type: "客户订单", tone: "blue", title: "增加单量待审核", desc: "270196迪士尼转运珠黄金吊坠 · 500 → 510 件", no: "KH20261204009", time: "今天 10:20", status: "pending", slug: "customer-order-proto" },
  { id: "t4", type: "客户订单", tone: "blue", title: "加急订单待审核", desc: "270196迪士尼转运珠黄金吊坠 · 加急至 2026-12-18", no: "KH20261204009", time: "今天 10:32", status: "pending", slug: "customer-order-proto" },
  { id: "t5", type: "黄金锁价", tone: "orange", title: "锁价单待审核", desc: "客户：安盛华集团", no: "SJ20261214002", time: "今天 09:12", status: "unread", slug: "sys-gold-lock" },
  { id: "t6", type: "客户订单", tone: "blue", title: "订单合并待审核", desc: "合并 2 个订单为 KH20261214007", no: "KH20261214007", time: "今天 11:05", status: "pending", slug: "customer-order-proto" },
  { id: "t9", type: "催单", tone: "orange", title: "催单信息待反馈", desc: "270196迪士尼转运珠黄金吊坠 · 500 件", no: "KH20261204009", time: "今天 09:40", status: "pending", slug: "customer-order-proto", act: "urge" },
  { id: "t7", type: "工序派发", tone: "purple", title: "交回数量差异已确认", desc: "差异 8 件", no: "GXPF202611300002", time: "昨天 14:05", status: "done", slug: "sys-process" },
  { id: "t8", type: "生产订单", tone: "green", title: "订单已派发至车间", desc: "打砂车间 · 100 件", no: "JSGPC202612030003", time: "12-12 11:20", status: "done", slug: "sys-dispatch-order" }
];

const TABS = [
  { key: "pending", label: "待处理" },
  { key: "unread", label: "待查看" },
  { key: "done", label: "已完成" }
];

let items = loadItems();
let activeTab = "unread";
let mask = null;
let lastFocus = null;
let navigateTo = null;

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function loadItems() {
  let list = null;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved) && saved.length) list = saved;
    }
  } catch (e) { /* 解析失败时回退演示数据 */ }
  const base = list || DEMO_ITEMS.map((x) => ({ ...x }));
  /* 新增的演示待办（如催单）对已持久化的旧缓存补一条 */
  DEMO_ITEMS.forEach((demo) => {
    if (!base.some((x) => x.id === demo.id)) base.push({ ...demo });
  });
  return base;
}

function saveItems() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(items)); } catch (e) { /* 忽略存储异常 */ }
}

function countOf(status) {
  return items.filter((x) => x.status === status).length;
}

function pendingCount() {
  return countOf("unread") + countOf("pending");
}

function badgeEl() {
  return document.getElementById("todoBadge");
}

function renderBadge() {
  const el = badgeEl();
  if (!el) return;
  const n = pendingCount();
  el.textContent = n > 99 ? "99+" : String(n);
  el.classList.toggle("zero", n === 0);
}

function buildMask() {
  mask = document.createElement("div");
  mask.className = "todo-mask";
  mask.id = "todoMask";
  mask.innerHTML = `
    <section class="todo-dialog" role="dialog" aria-modal="true" aria-labelledby="todoTitle">
      <header class="todo-head">
        <div>
          <h3 id="todoTitle">待办中心</h3>
          <p id="todoSummary"></p>
        </div>
        <button type="button" class="todo-close" data-todo-close aria-label="关闭待办">×</button>
      </header>
      <div class="todo-tabs" id="todoTabs"></div>
      <div class="todo-body" id="todoBody"></div>
      <footer class="todo-foot">
        <span class="tip">原型演示：处理状态保存在本机浏览器</span>
        <button type="button" class="btn" data-todo-close>关闭</button>
      </footer>
    </section>`;
  document.body.appendChild(mask);

  mask.addEventListener("click", (event) => {
    if (event.target === mask || event.target.closest("[data-todo-close]")) {
      closeTodo();
      return;
    }
    const tab = event.target.closest("[data-todo-tab]");
    if (tab) {
      activeTab = tab.getAttribute("data-todo-tab");
      renderBody();
      return;
    }
    if (event.target.closest("[data-todo-readall]")) {
      items.forEach((x) => { if (x.status === "unread") x.status = "pending"; });
      saveItems();
      renderBadge();
      renderBody();
      return;
    }
    const act = event.target.closest("[data-todo-act]");
    if (!act) return;
    const item = items.find((x) => x.id === act.getAttribute("data-todo-id"));
    if (!item) return;
    const action = act.getAttribute("data-todo-act");
    if (action === "done") {
      item.status = "done";
      saveItems();
      renderBadge();
      renderBody();
      return;
    }
    if (action === "view") {
      openUrgeDialog(item, true);
      return;
    }
    if (action === "open") {
      if (item.act === "urge") {
        openUrgeDialog(item, false);
        return;
      }
      const wasPending = item.status === "pending";
      if (item.status === "unread") {
        item.status = "pending";
        saveItems();
        renderBadge();
      }
      closeTodo();
      if (wasPending && item.type === "客户订单") {
        openBizAudit(item.no);
        return;
      }
      if (navigateTo && item.slug) navigateTo(item.slug);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mask && mask.classList.contains("open")) closeTodo();
  });
}

function itemHtml(item) {
  const acts = [];
  if (item.readonly) {
    acts.push(`<button type="button" class="todo-act primary" data-todo-act="view" data-todo-id="${esc(item.id)}">查看</button>`);
  } else if (item.status === "unread") {
    acts.push(`<button type="button" class="todo-act primary" data-todo-act="open" data-todo-id="${esc(item.id)}">查看</button>`);
  } else if (item.status === "pending") {
    acts.push(`<button type="button" class="todo-act primary" data-todo-act="open" data-todo-id="${esc(item.id)}">处理</button>`);
  } else {
    acts.push(`<button type="button" class="todo-act" data-todo-act="open" data-todo-id="${esc(item.id)}">查看</button>`);
  }
  return `<article class="todo-item">
    <div class="todo-item-main">
      <div class="todo-item-head">
        <span class="todo-type ${esc(item.tone || "")}">${esc(item.type)}</span>
        <b class="todo-title" title="${esc(item.title)}">${esc(item.title)}</b>
      </div>
      <div class="todo-meta">
        <span>单号：<b>${esc(item.no)}</b></span>
        <span>${esc(item.desc)}</span>
        <span>${esc(item.time)}</span>
      </div>
    </div>
    <div class="todo-acts">${acts.join("")}</div>
  </article>`;
}

function renderBody() {
  const tabsEl = document.getElementById("todoTabs");
  const bodyEl = document.getElementById("todoBody");
  const summaryEl = document.getElementById("todoSummary");
  if (!tabsEl || !bodyEl) return;

  const counts = {
    unread: countOf("unread"),
    pending: countOf("pending"),
    done: countOf("done")
  };
  const unresolved = counts.unread + counts.pending;
  summaryEl.textContent = unresolved
    ? `共 ${unresolved} 条未完成待办：${counts.unread} 条待查看，${counts.pending} 条待处理。`
    : "所有待办均已处理完成。";

  tabsEl.innerHTML = TABS.map((t) =>
    `<button type="button" class="todo-tab${t.key === activeTab ? " on" : ""}" data-todo-tab="${t.key}">` +
    `${t.label}<span class="n">${counts[t.key]}</span></button>`
  ).join("") +
    `<button type="button" class="todo-readall" data-todo-readall${counts.unread ? "" : " disabled"}>全部标为已查看</button>`;

  const list = items.filter((x) => x.status === activeTab);
  bodyEl.innerHTML = list.length
    ? list.map(itemHtml).join("")
    : `<div class="todo-empty">${activeTab === "done" ? "暂无已完成待办" : "暂无待办，辛苦了"}</div>`;
}

function openTodo() {
  if (!mask) buildMask();
  lastFocus = document.activeElement;
  if (countOf("pending")) activeTab = "pending";
  else if (countOf("unread")) activeTab = "unread";
  renderBody();
  mask.classList.add("open");
  const closeBtn = mask.querySelector(".todo-close");
  if (closeBtn) closeBtn.focus();
}

function closeTodo() {
  if (!mask) return;
  mask.classList.remove("open");
  if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
}

/* 待办「处理」：已在客户订单页时直接唤起业务审核，否则跳转并携带一次性标记 */
function openBizAudit(no) {
  const frame = document.getElementById("pageFrame");
  try {
    const win = frame && frame.contentWindow;
    const page = win && win.document && win.document.documentElement.getAttribute("data-page");
    if (page === "customer-order" && typeof win.protoOpenBizAuditFor === "function") {
      win.protoOpenBizAuditFor(no);
      return;
    }
  } catch (e) { /* 未加载完成时回退为导航 */ }
  try { sessionStorage.setItem("proto_biz_audit_target", no); } catch (e) { /* 忽略存储异常 */ }
  if (navigateTo) navigateTo("customer-order-proto");
}

/* 催单信息：打开客户订单页内的独立催单弹窗；readonly 时仅查看 */
function openUrgeDialog(item, readonly) {
  const payload = { no: item.no, readonly: !!readonly, todoId: readonly ? "" : item.id, feedback: item.feedback || [] };
  const frame = document.getElementById("pageFrame");
  try {
    const win = frame && frame.contentWindow;
    const page = win && win.document && win.document.documentElement.getAttribute("data-page");
    if (page === "customer-order" && typeof win.protoOpenUrge === "function") {
      closeTodo();
      win.protoOpenUrge(payload);
      return;
    }
  } catch (e) { /* 未加载完成时回退为导航 */ }
  try { sessionStorage.setItem("proto_urge_payload", JSON.stringify(payload)); } catch (e) { /* 忽略存储异常 */ }
  closeTodo();
  if (navigateTo) navigateTo("customer-order-proto");
}

export function initTodo(options = {}) {
  navigateTo = options.navigate || null;
  /* 供页面内弹窗提交后写入待办（同源 iframe 调用） */
  window.__todoApi = {
    add(item) {
      if (!item || !item.id) return;
      items = [item].concat(items.filter((x) => x.id !== item.id));
      saveItems();
      renderBadge();
      renderBody();
    },
    complete(id) {
      const item = items.find((x) => x.id === id);
      if (!item) return;
      item.status = "done";
      saveItems();
      renderBadge();
      renderBody();
    }
  };
  const entry = document.getElementById("todoEntry");
  if (!entry) return;
  renderBadge();
  entry.addEventListener("click", openTodo);
}
