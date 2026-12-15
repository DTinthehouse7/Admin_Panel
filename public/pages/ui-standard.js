/* ============================================================================
 * 全系统统一「状态 + 按钮」交互基线 v1.0
 * ----------------------------------------------------------------------------
 * 单一配置源：状态字典、旧状态名映射、动作定义、各状态按钮矩阵都维护在这里。
 * 各业务页面只负责：
 *   1) 读取 actionsFor(status, options) 决定显示哪些按钮；
 *   2) 实现自己的动作处理（审核弹窗、删除、清除、业务扩展动作）；
 *   3) 特殊业务通过 allow / deny / extra 调整，不复制一份状态判断。
 *
 * 严格版基准（与「新车间排产」一致）：
 *   未选择      → 不显示任何主操作
 *   待审核      → 编辑、审核
 *   不通过      → 审核、删除（不显示编辑）
 *   已审核      → 取消审核
 *   生产中      → 无审核类按钮
 *   未完成      → 仅 left > 0 时显示「清除」（清零并保留清除数/日志）
 *   已完成/滚存 → 无基础操作
 *
 * 全站默认只对 .chip / .status-chip / .audit-chip 做统一着色，不改文字、
 * 不移动 DOM、不接管老页面按钮；页面可加 data-ui-standard="off" 关闭。
 * ==========================================================================*/
(function () {
  "use strict";

  var VERSION = "1.1.0";

  /* ---------- 状态字典：tone 与 .chip 色系对应 ---------- */
  var STATUS = {
    "待审核": {
      tone: "blue", group: "audit", aliases: ["待审"],
      desc: "新建或提交后等待审核；可编辑、审核。"
    },
    "已审核": {
      tone: "green", group: "audit", aliases: ["审核通过", "已通过"],
      desc: "审核通过；可取消审核，随后进入业务执行。"
    },
    "不通过": {
      tone: "red", group: "audit", aliases: ["未通过", "已驳回", "驳回", "审核不通过"],
      desc: "审核不通过/驳回；可重新审核或删除，不显示编辑。"
    },
    "生产中": {
      tone: "orange", group: "execution", aliases: ["进行中", "生产进行中"],
      desc: "已下达并正在生产；不显示审核类按钮。"
    },
    "未完成": {
      tone: "purple", group: "execution", aliases: ["部分完成", "未完工", "待完成"],
      desc: "仍有未完成数量；left > 0 时可清除余量。"
    },
    "已完成": {
      tone: "green", group: "execution", aliases: ["完成", "已完工"],
      desc: "生产或业务已完成；无基础操作。"
    },
    "滚存": {
      tone: "blue", group: "trace", aliases: ["已滚存", "已清除", "清除留痕"],
      desc: "清除未完成数量后保留的历史留痕状态（历史筛选仍沿用「滚存」）。"
    },

    /* ----- 常见业务扩展状态：只统一名称/颜色，不进入通用审核矩阵 ----- */
    "待派发": { tone: "orange", group: "extension", aliases: [] },
    "已派发": { tone: "blue", group: "extension", aliases: ["已派单"] },
    "待发货": { tone: "orange", group: "extension", aliases: ["待出库"] },
    "部分交货": { tone: "purple", group: "extension", aliases: ["部分发货", "部分出库"] },
    "已交货": { tone: "green", group: "extension", aliases: [] },
    "已取消": { tone: "gray", group: "terminal", aliases: ["取消", "已取消订单"] },
    "已作废": { tone: "gray", group: "terminal", aliases: ["作废"] }
  };

  var GROUPS = {
    audit: "审核状态",
    execution: "执行状态",
    trace: "留痕状态",
    extension: "业务扩展状态",
    terminal: "终止状态"
  };

  /* ---------- 动作定义：顺序即按钮顺序 ---------- */
  var ACTIONS = {
    edit: { label: "编辑", tone: "default", order: 10 },
    audit: { label: "审核", tone: "default", order: 20 },
    cancelAudit: { label: "取消审核", tone: "default", order: 30 },
    del: { label: "删除", tone: "danger", order: 40 },
    clear: { label: "清除", tone: "primary", order: 50 }
  };

  /* ---------- 状态 → 基础动作矩阵（唯一来源） ---------- */
  var MATRIX = {
    "待审核": ["edit", "audit"],
    "不通过": ["audit", "del"],
    "已审核": ["cancelAudit"],
    "生产中": [],
    "未完成": ["clear"],
    "已完成": [],
    "滚存": [],
    "待派发": [],
    "已派发": [],
    "待发货": [],
    "部分交货": [],
    "已交货": [],
    "已取消": [],
    "已作废": []
  };

  var ALIAS_MAP = {};
  Object.keys(STATUS).forEach(function (name) {
    (STATUS[name].aliases || []).forEach(function (alias) {
      ALIAS_MAP[alias] = name;
    });
  });

  function canonical(status) {
    var s = String(status == null ? "" : status).trim();
    return ALIAS_MAP[s] || s;
  }

  function meta(status) {
    return STATUS[canonical(status)] || null;
  }

  function tone(status) {
    var m = meta(status);
    return m ? m.tone : "gray";
  }

  function group(status) {
    var m = meta(status);
    return m ? m.group : "";
  }

  function isKnown(status) {
    return !!meta(status);
  }

  /* 芯片容器里可能带“审核状态：”等前缀；仅对短文本做包含匹配，避免误判长文本 */
  function detect(text) {
    var s = String(text == null ? "" : text).trim();
    var exact = canonical(s);
    if (STATUS[exact]) return exact;
    if (!s || s.length > 30) return "";
    var names = Object.keys(STATUS);
    for (var i = 0; i < names.length; i++) {
      if (s.indexOf(names[i]) >= 0) return names[i];
    }
    for (var j = 0; j < names.length; j++) {
      var aliases = STATUS[names[j]].aliases || [];
      for (var k = 0; k < aliases.length; k++) {
        if (s.indexOf(aliases[k]) >= 0) return names[j];
      }
    }
    return "";
  }

  /* 兼容旧数据：把记录上的旧状态名原地归一化，默认字段 audit，可传 status */
  function normalizeRecord(rec, field) {
    if (!rec || typeof rec !== "object") return rec;
    field = field || "audit";
    if (rec[field] != null) rec[field] = canonical(rec[field]);
    return rec;
  }

  function normalizeList(list, field) {
    (list || []).forEach(function (rec) { normalizeRecord(rec, field); });
    return list;
  }

  function toAction(idOrObj) {
    var a;
    if (typeof idOrObj === "string") {
      a = ACTIONS[idOrObj];
      if (!a) return null;
      return { id: idOrObj, label: a.label, tone: a.tone, order: a.order };
    }
    if (!idOrObj || !idOrObj.id) return null;
    a = idOrObj;
    return {
      id: a.id,
      label: a.label || a.id,
      tone: a.tone || "default",
      order: a.order == null ? 100 : a.order
    };
  }

  /**
   * 取某状态下应显示的动作。
   * opts:
   *   left         未完成数量；传了 left 时，clear 仅在 left > 0 显示
   *   allow        白名单（只允许这些基础动作，如历史页 ["clear"]）
   *   deny         黑名单
   *   capabilities { edit:false, del:false } 关闭当前页未实现/不适用的动作
   *   extra        业务扩展动作数组（字符串或 {id,label,tone}），追加在基础动作后
   */
  function actionsFor(status, opts) {
    opts = opts || {};
    var st = canonical(status);
    var ids = (MATRIX[st] || []).slice();

    if (opts.allow && opts.allow.length) {
      ids = ids.filter(function (id) { return opts.allow.indexOf(id) >= 0; });
    }
    if (opts.deny && opts.deny.length) {
      ids = ids.filter(function (id) { return opts.deny.indexOf(id) < 0; });
    }

    var list = [];
    ids.forEach(function (id) {
      var a = ACTIONS[id];
      if (!a) return;
      if (opts.capabilities && opts.capabilities[id] === false) return;
      if (id === "clear") {
        if (opts.clearable === false) return;
        if (opts.left != null && !(Number(opts.left) > 0)) return;
      }
      list.push(toAction(id));
    });

    (opts.extra || []).forEach(function (x) {
      var a = toAction(x);
      if (!a) return;
      if (list.some(function (old) { return old.id === a.id; })) return;
      list.push(a);
    });

    list.sort(function (a, b) { return a.order - b.order; });
    return list;
  }

  function actionIds(status, opts) {
    return actionsFor(status, opts).map(function (a) { return a.id; });
  }

  /* 批量可清除数量：仅「未完成」且 left > 0 */
  function clearableCount(records, statusField) {
    statusField = statusField || "status";
    var n = 0;
    (records || []).forEach(function (r) {
      if (!r) return;
      if (canonical(r[statusField]) === "未完成" && Number(r.left) > 0) n++;
    });
    return n;
  }

  /* ---------- 全站状态芯片统一着色（只加 class / data 属性，不改文字） ---------- */
  var STYLE_ID = "ui-standard-tone-style";
  var TONE_CSS =
    ".ui-std-tone.ui-std-tone-blue{background-color:#2f76cc!important;color:#fff!important}" +
    ".ui-std-tone.ui-std-tone-green{background-color:#20a97a!important;color:#fff!important}" +
    ".ui-std-tone.ui-std-tone-red{background-color:#d9363e!important;color:#fff!important}" +
    ".ui-std-tone.ui-std-tone-orange{background-color:#f08a24!important;color:#fff!important}" +
    ".ui-std-tone.ui-std-tone-purple{background-color:#7a4fd0!important;color:#fff!important}" +
    ".ui-std-tone.ui-std-tone-gray{background-color:#8a909c!important;color:#fff!important}" +
    /* 危险按钮基线；页面自身更具体的样式仍可覆盖 */
    ".btn.danger{background-color:#d9363e;border-color:#d9363e;color:#fff}";

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = TONE_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  var SELECTOR = ".chip, .status-chip, .audit-chip, [data-ui-status]";
  var scanning = false;

  function isDisabled(el) {
    return el.closest && el.closest('[data-ui-standard="off"]');
  }

  function scan(root) {
    if (scanning) return;
    scanning = true;
    try {
      var scope = root && root.nodeType === 1 ? root : document;
      var nodes = [];
      if (scope.matches && scope.matches(SELECTOR)) nodes.push(scope);
      if (scope.querySelectorAll) {
        nodes = nodes.concat(Array.prototype.slice.call(scope.querySelectorAll(SELECTOR)));
      }
      nodes.forEach(function (el) {
        if (isDisabled(el)) return;
        // 以当前文本为准；data-ui-status 仅作为首次显式覆盖，复用节点时不能沿用旧值
        var current = el.textContent || "";
        var forced = el.getAttribute("data-ui-status");
        var st = detect(current.trim() ? current : forced);
        var tones = ["blue", "green", "red", "orange", "purple", "gray"];
        tones.forEach(function (c) { el.classList.remove("ui-std-tone-" + c); });
        if (!isKnown(st)) {
          el.classList.remove("ui-std-tone");
          el.removeAttribute("data-ui-status");
          return;
        }
        // 状态芯片上的旧叫法直接换成标准名（只处理短状态文本，不动日志/说明段落）
        var raw = current.trim();
        if (raw && raw.length <= 12 && canonical(raw) !== raw && STATUS[canonical(raw)]) {
          el.textContent = st;
        }
        var t = tone(st);
        el.setAttribute("data-ui-status", st);
        el.classList.add("ui-std-tone", "ui-std-tone-" + t);
      });
    } finally {
      scanning = false;
    }
  }

  /* ---------- 手写/静态详情页：按审核状态裁剪已有通用按钮 ----------
   * 只“隐藏/恢复”页面里已经存在的 编辑/审核/取消审核/删除 按钮，不新建、不移动、
   * 不接管点击；撤回派发、生产单、发货等业务按钮完全不动。
   * data-custom=1 的页面由各自脚本精确渲染，跳过自动裁剪。 */
  var BTN_IDS = {
    "编辑": "edit",
    "审核": "audit",
    "重新审核": "audit",
    "取消审核": "cancelAudit",
    "删除": "del"
  };

  function cleanBtnText(s) {
    return String(s || "").replace(/[⊗✕×✖\s]/g, "");
  }

  function statusFromCard(card) {
    if (!card) return null;
    var nodes = card.querySelectorAll(".chip, .status-chip, .audit-chip, [data-ui-status], span");
    for (var i = 0; i < nodes.length; i++) {
      var txt = String(nodes[i].textContent || "").trim();
      if (txt.length > 12) continue;
      var st = detect(txt);
      if (st && (canonical(txt) === st || /审核|状态/.test(txt) === false)) {
        return { el: nodes[i], status: st };
      }
    }
    return null;
  }

  function detailStatusEl() {
    var rows = document.querySelectorAll(".info > div, .info .info-item, .info li");
    // 第一轮只认「审核状态」；第二轮认单据/出入库状态。
    // 不把交货/生产/返单等执行状态当审核依据，避免误隐藏审核按钮。
    var LABEL_RE = [/审核状态/, /单据状态|出库状态|入库状态/];
    for (var pass = 0; pass < LABEL_RE.length; pass++) {
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var label = row.querySelector("label, .label, span");
        if (!label || !LABEL_RE[pass].test(label.textContent)) continue;
        var b = row.querySelector("b, strong, .value");
        var st = detect((b || label.parentElement).textContent);
        if (st) return { el: b || label.parentElement, status: st };
      }
    }

    // 兜底1：左侧高亮选中卡（各页高亮蓝不完全一致，放宽为常见选中底色/边框）
    var cards = document.querySelectorAll(
      ".card-item, .po-sync, .pd-sync, .cards > div, " +
      "[style*='border'][style*='2f76'], [style*='background'][style*='eaf2'], " +
      "[style*='eef5ff'], [style*='cfe0f7'], [class*='active'], [class*='selected']"
    );
    for (var k = 0; k < cards.length; k++) {
      var card = cards[k];
      if (card.closest(".detail, .info, .filters, .toolbar, .tabs, script, style")) continue;
      var style = card.getAttribute("style") || "";
      var cls = card.getAttribute("class") || "";
      var highlighted = /#2f76|#eaf2|#eef5ff|#cfe0f7|#dceafc|#e8f1fd|238,245,255|207,224,247/i.test(style) ||
        /(^|\s)(on|active|selected|cur|current)(\s|$)/i.test(cls);
      if (!highlighted) continue;
      var fromActive = statusFromCard(card);
      if (fromActive) return fromActive;
    }

    // 兜底2：唯一被勾选的卡片（复选框 checked）
    var checked = document.querySelectorAll('input[type="checkbox"]:checked');
    if (checked.length === 1) {
      var box = checked[0].parentElement;
      var fromChecked = statusFromCard(box);
      if (fromChecked) return fromChecked;
    }
    return null;
  }

  function actionScopes() {
    return Array.prototype.slice.call(document.querySelectorAll(".dacts, .detail .tabs, .tabs"));
  }

  function applyGenericActions() {
    var html = document.documentElement;
    if (!html || html.getAttribute("data-custom") === "1") return;
    if (html.getAttribute("data-ui-standard") === "off") return;
    var found = detailStatusEl();
    if (!found) return;

    // 统一旧状态名（仅审核状态值节点）
    var raw = String(found.el.textContent || "").trim();
    if (raw.length <= 12 && canonical(raw) !== raw && STATUS[canonical(raw)]) {
      found.el.textContent = found.status;
    }

    var allowed = {};
    actionsFor(found.status).forEach(function (a) { allowed[a.id] = true; });

    actionScopes().forEach(function (scope) {
      if (scope.closest('[data-ui-standard="off"]')) return;
      var btns = scope.querySelectorAll("button.btn, .dacts .btn, .acts .btn");
      Array.prototype.forEach.call(btns, function (btn) {
        if (btn.getAttribute("data-ui-ignore") === "1") return;
        var id = BTN_IDS[cleanBtnText(btn.textContent)];
        if (!id) return; // 业务按钮不动
        if (!btn.hasAttribute("data-ui-display")) {
          btn.setAttribute("data-ui-display", btn.style.display || "");
        }
        btn.style.display = allowed[id] ? btn.getAttribute("data-ui-display") : "none";
      });
    });
  }

  function nodeTouchesStatus(node) {
    if (!node) return false;
    if (node.nodeType === 3) node = node.parentElement; // 文本节点
    if (!node || node.nodeType !== 1) return false;
    if (node.matches && node.matches(SELECTOR)) return true;
    if (node.closest && node.closest(".info")) return true;
    return !!(node.querySelector && node.querySelector(SELECTOR));
  }

  function refresh() {
    scan(document);
    applyGenericActions();
  }

  function startAutoTone() {
    injectStyle();
    refresh();
    if (typeof MutationObserver === "undefined" || !document.body) return;
    var timer = null;
    function schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; refresh(); }, 160);
    }
    var observer = new MutationObserver(function (mutations) {
      // 只在状态芯片新增/文本变化时扫描，避免 Axure 动画等无关 DOM 变动引起全页扫描
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === "characterData") {
          if (nodeTouchesStatus(m.target)) return schedule();
        } else if (m.addedNodes && m.addedNodes.length) {
          for (var j = 0; j < m.addedNodes.length; j++) {
            if (nodeTouchesStatus(m.addedNodes[j])) return schedule();
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  var api = {
    VERSION: VERSION,
    STATUS: STATUS,
    GROUPS: GROUPS,
    ACTIONS: ACTIONS,
    MATRIX: MATRIX,
    canonical: canonical,
    meta: meta,
    tone: tone,
    group: group,
    isKnown: isKnown,
    normalizeRecord: normalizeRecord,
    normalizeList: normalizeList,
    actionsFor: actionsFor,
    actionIds: actionIds,
    clearableCount: clearableCount,
    scan: scan,
    refresh: refresh,
    applyActions: applyGenericActions
  };

  window.UiStandard = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAutoTone);
  } else {
    startAutoTone();
  }
})();
