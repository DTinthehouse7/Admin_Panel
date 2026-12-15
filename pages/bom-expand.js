/* BOM 展开：配件库拖拽 → 思维导图式 BOM → 右侧配件编辑 */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var CATS = ["产品", "配件", "原料", "辅料"];
  var GROUPS = ["米妮紫绳手链", "米妮系列配件", "组合件", "叶子系列", "通用配件"];
  var CRAFTS = ["珐琅+抛光", "电镀+抛光", "车花+抛光", "镶石+抛光", "组装", "无"];
  var BOMS = ["主 BOM", "替代 BOM"];
  var MODES = ["内制", "外发"];

  /* ---------------- 配件库数据 ---------------- */
  var LIB = {
    产品: [
      { code: "270197", name: "米奇电镀灌彩迪士尼米妮紫绳手链", unit: "件", spec: "链长 18cm · 宽度 3mm" },
      { code: "270198", name: "米奇电镀灌彩迪士尼米奇红绳手链", unit: "件", spec: "链长 18cm · 宽度 3mm" },
      { code: "270203", name: "迪士尼唐老鸭银色项链", unit: "件", spec: "链长 45cm · 吊坠 12mm" },
      { code: "270215", name: "冰雪奇缘雪花珐琅耳饰", unit: "件", spec: "长 15mm · 宽 10mm" }
    ],
    配件: [
      { code: "P00128", name: "米妮有珐琅", unit: "件", spec: "9.5×7.2mm 紫色珐琅" },
      { code: "P00127", name: "米妮无珐琅", unit: "件", spec: "9.5×7.2mm" },
      { code: "P00126", name: "米妮柜件", unit: "件", spec: "8.2×5.5mm" },
      { code: "P00101", name: "组合件", unit: "件", spec: "12×8mm" },
      { code: "P00130", name: "叶子有珐琅", unit: "件", spec: "6.0×4.0mm 绿色珐琅" },
      { code: "P00131", name: "叶子无珐琅", unit: "件", spec: "6.0×4.0mm" },
      { code: "P00140", name: "米妮紫绳", unit: "条", spec: "周长 16cm · 直径 1.5mm" }
    ],
    原料: [
      { code: "M00201", name: "足银 999 银料", unit: "g" },
      { code: "M00202", name: "18K 金料", unit: "g" },
      { code: "M00203", name: "珐琅釉料（紫）", unit: "g" },
      { code: "M00204", name: "珐琅釉料（粉）", unit: "g" }
    ],
    辅料: [
      { code: "A00301", name: "透明包装袋 70×90", unit: "个" },
      { code: "A00302", name: "品牌吊牌", unit: "张" },
      { code: "A00303", name: "绒布首饰盒", unit: "个" },
      { code: "A00304", name: "防氧化内衬纸", unit: "张" }
    ]
  };

  var THUMB = {
    产品: ["#3d639b", "#1d3b64"],
    配件: ["#c0a374", "#8a6f42"],
    原料: ["#9fabbd", "#63748a"],
    辅料: ["#86b39a", "#4d7d64"]
  };
  var LIB_DEFAULT = JSON.parse(JSON.stringify(LIB));

  /* ---------------- 状态 ---------------- */
  var state = { cat: "产品", keyword: "", selectedId: null, nodes: [], rows: 0, zoom: 1 };
  var seq = 0;
  var dragItem = null;
  var nodeDrag = null;
  var toastTimer = null;
  var ready = false;

  /* ---------------- 本地持久化（localStorage → window.name → 内存） ---------------- */
  var STORE_KEY = "axh-bom-expand-v1";
  var memSnapshot = null;
  var storageBlocked = false;

  function readSnapshot() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { storageBlocked = true; }
    try {
      var bucket = JSON.parse(window.name || "{}");
      if (bucket && bucket[STORE_KEY]) return bucket[STORE_KEY];
    } catch (e2) { /* ignore */ }
    return memSnapshot;
  }

  function writeSnapshot(data) {
    memSnapshot = data;
    var raw;
    try { raw = JSON.stringify(data); } catch (e) { return; }
    try {
      window.localStorage.setItem(STORE_KEY, raw);
      storageBlocked = false;
      return;
    } catch (e2) { storageBlocked = true; }
    try {
      var bucket = {};
      try { bucket = JSON.parse(window.name || "{}") || {}; } catch (e3) { bucket = {}; }
      bucket[STORE_KEY] = data;
      window.name = JSON.stringify(bucket);
    } catch (e4) { /* 仅内存 */ }
  }

  function persist() {
    if (!ready) return;
    var cleanNodes = state.nodes.map(function (n) {
      var copy = {};
      Object.keys(n).forEach(function (k) {
        if (k.charAt(0) !== "_") copy[k] = n[k];
      });
      return copy;
    });
    writeSnapshot({
      v: 1,
      seq: seq,
      selectedId: state.selectedId,
      zoom: state.zoom,
      nodes: cleanNodes,
      lib: LIB
    });
    var el = $("saveState");
    if (el) {
      var d = new Date();
      var hh = ("0" + d.getHours()).slice(-2);
      var mm = ("0" + d.getMinutes()).slice(-2);
      el.textContent = "已自动保存 " + hh + ":" + mm;
    }
  }

  function clearSnapshot() {
    try { window.localStorage.removeItem(STORE_KEY); } catch (e) {}
    try {
      var bucket = JSON.parse(window.name || "{}") || {};
      delete bucket[STORE_KEY];
      window.name = JSON.stringify(bucket);
    } catch (e2) {}
    memSnapshot = null;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function byId(id) {
    for (var i = 0; i < state.nodes.length; i++) {
      if (state.nodes[i].id === id) return state.nodes[i];
    }
    return null;
  }

  function childrenOf(id) {
    return state.nodes.filter(function (n) { return n.parentId === id; });
  }

  function rootNode() {
    for (var i = 0; i < state.nodes.length; i++) {
      if (!state.nodes[i].parentId) return state.nodes[i];
    }
    return null;
  }

  function addNode(data, parentId) {
    var n = {
      id: "n" + (++seq),
      parentId: parentId || null,
      code: "",
      name: "",
      cat: "配件",
      unit: "件",
      qty: 1,
      percent: 0,
      version: "V1.0",
      processCount: 1,
      craft: "珐琅+抛光",
      mode: "内制",
      spec: "",
      group: GROUPS[0],
      bom: "主 BOM"
    };
    for (var k in data) { if (Object.prototype.hasOwnProperty.call(data, k)) n[k] = data[k]; }
    state.nodes.push(n);
    return n;
  }

  function removeSubtree(id) {
    var ids = [id];
    for (var i = 0; i < ids.length; i++) {
      childrenOf(ids[i]).forEach(function (k) { ids.push(k.id); });
    }
    state.nodes = state.nodes.filter(function (n) { return ids.indexOf(n.id) === -1; });
  }

  /* ---------------- 轻提示 ---------------- */
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2000);
  }

  /* ---------------- 左侧配件库 ---------------- */
  function thumbStyle(cat) {
    var c = THUMB[cat] || THUMB.配件;
    return "background:linear-gradient(145deg," + c[0] + "," + c[1] + ")";
  }

  function renderLib() {
    var list = (LIB[state.cat] || []).slice();
    var kw = state.keyword.trim().toLowerCase();
    if (kw) {
      list = list.filter(function (it) {
        return (it.code + " " + it.name).toLowerCase().indexOf(kw) > -1;
      });
    }
    if (!list.length) {
      $("libList").innerHTML = '<div class="lib-empty">没有匹配的' + esc(state.cat) + "</div>";
      return;
    }
    $("libList").innerHTML = list.map(function (it) {
      return '<div class="lib-item" draggable="true" data-code="' + esc(it.code) + '" data-cat="' + esc(state.cat) + '">' +
        '<div class="li-thumb" style="' + thumbStyle(state.cat) + '">' + esc(it.name.slice(0, 2)) + "</div>" +
        '<div class="li-main">' +
          '<div class="li-name">' + esc(it.name) + "</div>" +
          '<div class="li-meta"><span>编码 ' + esc(it.code) + "</span><span>单位 " + esc(it.unit) + "</span></div>" +
        "</div>" +
        '<button type="button" class="li-add" title="添加到当前节点" data-add="' + esc(it.code) + '">+</button>' +
      "</div>";
    }).join("");
  }

  function itemOf(cat, code) {
    var list = LIB[cat] || [];
    for (var i = 0; i < list.length; i++) { if (list[i].code === code) return list[i]; }
    return null;
  }

  /* ---------------- 树布局 ---------------- */
  function layout() {
    var ROW = 128, COL = 262, PAD_X = 34, PAD_Y = 24;
    var root = rootNode();
    if (!root) { state.rows = 0; return; }
    var cursor = PAD_Y;
    (function walk(n, depth) {
      var kids = childrenOf(n.id);
      n._depth = depth;
      n._x = PAD_X + depth * COL;
      if (!kids.length) {
        n._y = cursor + 22;
        cursor += ROW;
      } else {
        kids.forEach(function (k) { walk(k, depth + 1); });
        n._y = (kids[0]._y + kids[kids.length - 1]._y) / 2;
      }
    })(root, 0);
    state.rows = cursor;
  }

  /* 类型标签与缩略图 */
  var CAT_KEYS = { "产品": "product", "配件": "part", "原料": "material", "辅料": "aux" };

  function catKey(cat) { return CAT_KEYS[cat] || "part"; }

  var IMAGE_BASE = "/images/%E6%A1%A3%E6%A1%88-%E4%BA%A7%E5%93%81%E6%A1%A3%E6%A1%88/";
  var IMAGE_FILES = ["u814-0.png", "t04-2_u244-0.png", "t08_u247.png", "t07_u246.png", "t02_u241-0.png", "u206-0.png", "u225.png"];

  function imageOf(n) {
    var s = String(n.code || n.name || "");
    var seed = 0;
    for (var i = 0; i < s.length; i++) seed += s.charCodeAt(i);
    return IMAGE_BASE + IMAGE_FILES[seed % IMAGE_FILES.length];
  }

  function nodeThumb(n, cls) {
    var text = String(n.name || n.code || "?").slice(0, 2);
    return '<span class="' + cls + '" style="' + thumbStyle(n.cat) + '" title="产品示意图，待替换为实拍图">' +
      '<i class="thumb-fallback">' + esc(text) + "</i>" +
      '<img src="' + imageOf(n) + '" alt="' + esc(n.name) + '示意图" loading="lazy" ' +
      'onerror="this.style.display=\'none\'"></span>';
  }

  function typeTag(n, cls) {
    return '<span class="nd-tag ' + catKey(n.cat) + (cls ? " " + cls : "") + '">' + esc(n.cat || "配件") + "</span>";
  }

  /* 只有产品和配件展示规格信息 */
  function specText(n) {
    return (n.cat === "产品" || n.cat === "配件") ? (n.spec || "—") : "";
  }

  function nodeHtml(n) {
    var sel = n.id === state.selectedId ? " selected" : "";
    var spec = specText(n);
    if (!n.parentId) {
      return '<div class="bom-node root' + sel + '" data-id="' + n.id + '" title="拖动到其他卡片上可调整层级" style="left:' + n._x + "px;top:0\">" +
        '<i class="node-port port-in"></i><i class="node-port port-out"></i>' +
        '<div class="rn-head">' + nodeThumb(n, "rn-thumb") +
          '<div class="rn-title">' +
            '<div class="rn-code">' + esc(n.code || "—") + "</div>" +
            '<div class="rn-name">' + esc(n.name || "未命名产品") + "</div>" +
          "</div>" +
        "</div>" +
        (spec ? '<div class="rn-spec">规格：' + esc(spec) + "</div>" : "") +
        '<div class="rn-tags">' + typeTag(n) + "</div>" +
        '<div class="rn-foot"><span>版本 ' + esc(n.version) + "</span><span>工序 " + n.processCount + " 道</span></div>" +
        '<button type="button" class="node-del" data-del="' + n.id + '" title="删除该节点">×</button>' +
      "</div>";
    }
    var kids = childrenOf(n.id).length;
    return '<div class="bom-node child' + sel + '" data-id="' + n.id + '" title="拖动到其他卡片上可调整层级" style="left:' + n._x + "px;top:0\">" +
      '<i class="node-port port-in"></i><i class="node-port port-out"></i>' +
      '<div class="cn-head">' + nodeThumb(n, "cn-thumb") +
        '<div class="cn-title">' +
          '<div class="cn-name" title="' + esc(n.name) + '">' + esc(n.name) + "</div>" +
          '<div class="cn-code">' + esc(n.code || "—") + (kids ? " · " + kids + " 项下级" : "") + "</div>" +
        "</div>" +
        '<span class="cn-qty">×' + n.qty + "</span>" +
      "</div>" +
      (spec ? '<div class="cn-spec">规格：' + esc(spec) + "</div>" : "") +
      '<div class="cn-foot">' + typeTag(n) + '<span class="cn-proc">工序 ' + n.processCount + " 道</span></div>" +
      '<button type="button" class="node-del" data-del="' + n.id + '" title="删除该节点">×</button>' +
    "</div>";
  }

  function renderTree() {
    var nodesEl = $("nodes");
    var svg = $("links");
    var vp = $("viewport");
    layout();
    if (!state.nodes.length) {
      nodesEl.innerHTML = "";
      svg.innerHTML = "";
      return;
    }
    var offset = 0;
    var contentH = state.rows - 24;
    if (contentH < vp.clientHeight - 80) {
      offset = Math.round((vp.clientHeight - contentH) / 2) - 24;
    }
    state.nodes.forEach(function (n) { n._y += offset; });
    nodesEl.innerHTML = state.nodes.map(nodeHtml).join("");
    Array.prototype.forEach.call(nodesEl.children, function (el) {
      var n = byId(el.getAttribute("data-id"));
      if (!n) return;
      n._h = el.offsetHeight;
      n._w = el.offsetWidth;
      el.style.top = Math.round(n._y - n._h / 2) + "px";
    });

    var stage = $("stage");
    var maxRight = 0;
    state.nodes.forEach(function (n) { maxRight = Math.max(maxRight, n._x + (n._w || 200)); });
    var width = Math.max(maxRight + 60, vp.clientWidth);
    var height = Math.max(state.rows + 30, vp.clientHeight);
    var z = state.zoom || 1;
    stage.style.width = Math.round(width * z) + "px";
    stage.style.height = Math.round(height * z) + "px";
    nodesEl.style.transformOrigin = "0 0";
    nodesEl.style.transform = "scale(" + z + ")";
    svg.style.transformOrigin = "0 0";
    svg.style.transform = "scale(" + z + ")";
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    var zl = $("zoomLabel");
    if (zl) zl.textContent = Math.round(z * 100) + "%";

    var parts = [];
    state.nodes.forEach(function (n) {
      if (!n.parentId) return;
      var p = byId(n.parentId);
      if (!p) return;
      var x1 = p._x + p._w, y1 = p._y;
      var x2 = n._x, y2 = n._y;
      var dx = Math.max(42, (x2 - x1) * 0.46);
      parts.push('<path d="M' + x1 + " " + y1 + " C" + (x1 + dx) + " " + y1 + " " + (x2 - dx) + " " + y2 + " " + x2 + " " + y2 +
        '" fill="none" stroke="#8fb6e4" stroke-width="1.6" stroke-linecap="round"/>');
      parts.push('<circle cx="' + x1 + '" cy="' + y1 + '" r="3" fill="#8fb6e4"/>');
      parts.push('<circle cx="' + x2 + '" cy="' + y2 + '" r="3" fill="#8fb6e4"/>');
      parts.push('<text x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 - 6) +
        '" text-anchor="middle" font-size="10.5" fill="#8b96a5" style="paint-order:stroke" stroke="#f7f9fc" stroke-width="3">用量 ×' +
        n.qty + "</text>");
    });
    svg.innerHTML = parts.join("");
  }

  /* ---------------- 节点拖拽：吸附为子级 / 前后排序 ---------------- */
  function inSubtree(maybeDesc, ancestorId) {
    var cur = byId(maybeDesc);
    var guard = 0;
    while (cur && cur.parentId && guard < 100) {
      if (cur.parentId === ancestorId) return true;
      cur = byId(cur.parentId);
      guard += 1;
    }
    return false;
  }

  function clearDropHints() {
    Array.prototype.forEach.call(document.querySelectorAll(".bom-node.drop-child,.bom-node.drop-before,.bom-node.drop-after,.bom-node.drop-forbidden"), function (el) {
      el.classList.remove("drop-child", "drop-before", "drop-after", "drop-forbidden");
    });
  }

  function dropModeFor(el, clientY, target) {
    if (!target.parentId) return "child"; // 根节点只允许作为父级
    var r = el.getBoundingClientRect();
    var ratio = (clientY - r.top) / Math.max(1, r.height);
    if (ratio < 0.28) return "before";
    if (ratio > 0.72) return "after";
    return "child";
  }

  function onNodePointerDown(e) {
    if (e.button !== 0) return;
    if (e.target.closest(".node-del")) return;
    var el = e.target.closest(".bom-node");
    if (!el) return;
    var n = byId(el.getAttribute("data-id"));
    if (!n || !n.parentId) return; // 根产品固定，不允许改父级
    nodeDrag = { id: n.id, el: el, startX: e.clientX, startY: e.clientY, moved: false, targetId: null, mode: null };
    document.addEventListener("pointermove", onNodePointerMove);
    document.addEventListener("pointerup", onNodePointerUp);
    document.addEventListener("pointercancel", onNodePointerUp);
  }

  function onNodePointerMove(e) {
    if (!nodeDrag) return;
    var dx = e.clientX - nodeDrag.startX;
    var dy = e.clientY - nodeDrag.startY;
    if (!nodeDrag.moved && Math.sqrt(dx * dx + dy * dy) < 5) return;
    if (!nodeDrag.moved) {
      nodeDrag.moved = true;
      nodeDrag.el.classList.add("dragging");
      document.body.classList.add("node-dragging");
      state.selectedId = nodeDrag.id;
      Array.prototype.forEach.call(document.querySelectorAll(".bom-node.selected"), function (el) {
        el.classList.remove("selected");
      });
      nodeDrag.el.classList.add("selected");
    }
    e.preventDefault();
    clearDropHints();
    nodeDrag.targetId = null;
    nodeDrag.mode = null;

    var under = document.elementFromPoint(e.clientX, e.clientY);
    var targetEl = under && under.closest ? under.closest(".bom-node") : null;
    if (!targetEl || targetEl === nodeDrag.el) return;
    var targetId = targetEl.getAttribute("data-id");
    var target = byId(targetId);
    if (!target || targetId === nodeDrag.id) return;
    // 不能拖到自己或自己的下级里
    if (targetId === nodeDrag.id || inSubtree(targetId, nodeDrag.id)) {
      targetEl.classList.add("drop-forbidden");
      return;
    }
    var mode = dropModeFor(targetEl, e.clientY, target);
    nodeDrag.targetId = targetId;
    nodeDrag.mode = mode;
    targetEl.classList.add(mode === "child" ? "drop-child" : (mode === "before" ? "drop-before" : "drop-after"));

    // 靠近视口边缘时自动滚动
    var vp = $("viewport");
    var vr = vp.getBoundingClientRect();
    if (e.clientY < vr.top + 36) vp.scrollTop -= 14;
    else if (e.clientY > vr.bottom - 36) vp.scrollTop += 14;
    if (e.clientX < vr.left + 36) vp.scrollLeft -= 14;
    else if (e.clientX > vr.right - 36) vp.scrollLeft += 14;
  }

  function onNodePointerUp() {
    if (!nodeDrag) return;
    var d = nodeDrag;
    document.removeEventListener("pointermove", onNodePointerMove);
    document.removeEventListener("pointerup", onNodePointerUp);
    document.removeEventListener("pointercancel", onNodePointerUp);
    document.body.classList.remove("node-dragging");
    clearDropHints();
    if (d.el) d.el.classList.remove("dragging");
    nodeDrag = null;
    if (!d.moved) return;

    var n = byId(d.id);
    var target = d.targetId ? byId(d.targetId) : null;
    if (!n || !target) {
      toast("请拖到另一张卡片上：中间为挂为子级，上下边缘为前后排序");
      return;
    }
    if (d.mode === "child") {
      if (n.parentId === target.id) { render(); return; }
      n.parentId = target.id;
      render();
      toast("已将「" + n.name + "」挂到「" + target.name + "」下级");
      return;
    }
    // before / after：同一父级内排序（跨父级时一并改父级）
    n.parentId = target.parentId;
    var from = state.nodes.indexOf(n);
    if (from > -1) state.nodes.splice(from, 1);
    var to = state.nodes.indexOf(target);
    if (to > -1) state.nodes.splice(d.mode === "after" ? to + 1 : to, 0, n);
    render();
    toast("已调整「" + n.name + "」的位置");
  }

  /* ---------------- 画布缩放 ---------------- */
  function setZoom(z) {
    state.zoom = Math.min(1.5, Math.max(0.5, Math.round(z * 100) / 100));
    renderTree();
    persist();
  }

  function fitZoom() {
    var vp = $("viewport");
    var maxRight = 0, maxBottom = 0;
    state.nodes.forEach(function (n) {
      maxRight = Math.max(maxRight, n._x + (n._w || 200));
      maxBottom = Math.max(maxBottom, n._y + (n._h || 90) / 2);
    });
    if (!maxRight || !maxBottom) return;
    var z = Math.min((vp.clientWidth - 56) / maxRight, (vp.clientHeight - 56) / (maxBottom + 24), 1.15);
    setZoom(Math.max(0.5, z));
  }

  /* ---------------- 右侧编辑 ---------------- */
  function field(label, inner) {
    return '<div class="ef"><label>' + label + '</label><div class="ctl">' + inner + "</div></div>";
  }

  function options(list, cur) {
    return list.map(function (v) {
      return '<option' + (v === cur ? " selected" : "") + ">" + esc(v) + "</option>";
    }).join("");
  }

  function renderEditor() {
    var body = $("editorBody");
    var n = byId(state.selectedId);
    if (!n) {
      body.innerHTML = '<div class="editor-empty">未选择节点<br>在画布中单击节点，或从左侧拖入配件</div>';
      return;
    }
    var parent = n.parentId ? byId(n.parentId) : null;
    var kids = childrenOf(n.id);
    var html = "";
    html += field("分组", '<select id="eGroup">' + options(GROUPS, n.group) + "</select>");
    html += field("基础信息", '<input id="eCode" value="' + esc(n.code) + '" placeholder="请输入编码">');
    html += field("名称", '<input id="eName" value="' + esc(n.name) + '" placeholder="请输入名称">');
    html += field("规格信息", '<input id="eSpec" value="' + esc(n.spec || "") + '" placeholder="如 链长 18cm · 宽度 3mm">');
    html += field("类型", '<select id="eType">' + options(CATS, n.cat) + "</select>");
    html += field("单位", '<input id="eUnit" value="' + esc(n.unit) + '" placeholder="件">');
    html += field("版本", '<input id="eVersion" value="' + esc(n.version) + '" placeholder="V1.0">');
    html += field("BOM", '<select id="eBom">' + options(BOMS, n.bom) + "</select>");
    html += field("父件", '<input id="eParent" value="' + esc(parent ? parent.name : "—") + '" readonly>');
    html += field("用量", '<input id="eQty" type="number" min="1" step="1" value="' + n.qty + '">' +
      '<div class="pct-box"><input id="ePercent" type="number" min="0" max="100" step="1" value="' + n.percent + '"><span>%</span></div>');
    html += field("工序数", '<input id="eProc" type="number" min="0" step="1" value="' + n.processCount + '">');
    html += field("默认工艺", '<select id="eCraft">' + options(CRAFTS, n.craft) + "</select>");
    html += field("内制/外发", '<select id="eMode">' + options(MODES, n.mode) + "</select>");
    html += '<div class="egroup">下级物料区<span class="sub">共 ' + kids.length + " 项</span></div>";
    if (kids.length) {
      html += '<div class="sub-parts">' + kids.map(function (k) {
        return '<div class="sub-part"><span>' + esc(k.name) + (k.code ? "（" + esc(k.code) + "）" : "") + "</span><b>×" + k.qty + "</b></div>";
      }).join("") + "</div>";
    } else {
      html += '<div class="sub-empty">暂无下级物料，可从左侧拖入</div>';
    }
    body.innerHTML = html;
  }

  function saveNode() {
    var n = byId(state.selectedId);
    if (!n) { toast("请先选择节点"); return; }
    var name = $("eName") ? $("eName").value.trim() : n.name;
    if (!name) { toast("名称不能为空"); return; }
    n.group = $("eGroup").value;
    n.code = $("eCode").value.trim();
    n.name = name;
    n.spec = $("eSpec") ? $("eSpec").value.trim() : (n.spec || "");
    n.cat = $("eType").value;
    n.unit = $("eUnit").value.trim() || "件";
    n.version = $("eVersion").value.trim() || "V1.0";
    n.bom = $("eBom").value;
    n.qty = Math.max(1, parseInt($("eQty").value, 10) || 1);
    n.percent = Math.min(100, Math.max(0, parseInt($("ePercent").value, 10) || 0));
    n.processCount = Math.max(0, parseInt($("eProc").value, 10) || 0);
    n.craft = $("eCraft").value;
    n.mode = $("eMode").value;
    render();
    toast("已保存修改");
  }

  /* ---------------- 主渲染 ---------------- */
  function updateHead() {
    var root = rootNode();
    $("headCurrent").textContent = root ? (root.name || "未命名产品") + " " + root.version : "未命名产品";
  }

  function render() {
    updateHead();
    renderTree();
    renderEditor();
    $("canvasEmpty").hidden = state.nodes.length > 0;
    persist();
  }

  /* ---------------- 增删 ---------------- */
  function addChild(parentId, item, qty, silent) {
    var parent = byId(parentId);
    if (!parent) return null;
    var n = addNode({
      code: item.code,
      name: item.name,
      cat: item.cat || (CATS.indexOf(state.cat) > -1 ? state.cat : "配件"),
      unit: item.unit || "件",
      spec: item.spec || "",
      qty: Math.max(1, parseInt(qty, 10) || 1),
      percent: 0
    }, parent.id);
    state.selectedId = n.id;
    render();
    if (!silent) toast("已添加到「" + parent.name + "」下级：" + item.name + " ×" + n.qty);
    return n;
  }

  function newProduct() {
    state.nodes = [];
    var root = addNode({
      code: "",
      name: "未命名产品",
      cat: "产品",
      unit: "件",
      qty: 1,
      percent: 100,
      version: "V1.0",
      processCount: 0,
      group: GROUPS[0]
    }, null);
    state.selectedId = root.id;
    render();
    var input = $("eCode");
    if (input) input.focus();
    toast("已新增产品，请在右侧完善产品信息");
  }

  /* ---------------- 新建配件弹窗 ---------------- */
  function openPartModal() {
    $("npType").value = "配件";
    $("npCode").value = "";
    $("npName").value = "";
    $("npUnit").value = "";
    $("npQty").value = "1";
    $("partModal").hidden = false;
    setTimeout(function () { $("npCode").focus(); }, 30);
  }

  function closePartModal() {
    $("partModal").hidden = true;
  }

  function submitPart() {
    var cat = $("npType").value;
    var code = $("npCode").value.trim();
    var name = $("npName").value.trim();
    var unit = $("npUnit").value.trim() || "件";
    var qty = Math.max(1, parseInt($("npQty").value, 10) || 1);
    if (!code) { toast("请填写配件编码"); $("npCode").focus(); return; }
    if (!name) { toast("请填写配件名称"); $("npName").focus(); return; }
    var exists = (LIB[cat] || []).some(function (it) { return it.code === code; });
    if (exists) { toast("编码 " + code + " 已存在，请换一个"); return; }

    var item = { code: code, name: name, unit: unit };
    LIB[cat] = LIB[cat] || [];
    LIB[cat].unshift(item);
    if (state.cat === cat) renderLib();

    closePartModal();
    var parent = byId(state.selectedId) || rootNode();
    if (parent) {
      addChild(parent.id, item, qty, true);
      toast("新建配件成功，已挂到「" + parent.name + "」下级");
    } else {
      toast("新建配件成功，已加入左侧" + cat + "库");
    }
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    // 页签
    $("libTabs").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-cat]");
      if (!btn) return;
      state.cat = btn.getAttribute("data-cat");
      Array.prototype.forEach.call($("libTabs").children, function (b) {
        b.classList.toggle("on", b === btn);
      });
      renderLib();
    });

    // 搜索
    $("libSearch").addEventListener("input", function () {
      state.keyword = this.value;
      renderLib();
    });

    // 拖拽：源
    $("libList").addEventListener("dragstart", function (e) {
      var item = e.target.closest(".lib-item");
      if (!item) return;
      var cat = item.getAttribute("data-cat");
      var code = item.getAttribute("data-code");
      var data = itemOf(cat, code);
      if (!data) return;
      dragItem = { code: data.code, name: data.name, unit: data.unit, cat: cat };
      e.dataTransfer.effectAllowed = "copy";
      try { e.dataTransfer.setData("text/plain", JSON.stringify(dragItem)); } catch (err) {}
      item.classList.add("dragging");
    });
    $("libList").addEventListener("dragend", function (e) {
      var item = e.target.closest(".lib-item");
      if (item) item.classList.remove("dragging");
      dragItem = null;
    });

    // 拖拽：目标
    var vp = $("viewport");
    vp.addEventListener("dragover", function (e) {
      if (!dragItem) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      vp.classList.add("dragover");
    });
    vp.addEventListener("dragleave", function (e) {
      if (!vp.contains(e.relatedTarget)) vp.classList.remove("dragover");
    });
    vp.addEventListener("drop", function (e) {
      e.preventDefault();
      vp.classList.remove("dragover");
      var item = dragItem;
      var raw = e.dataTransfer && e.dataTransfer.getData("text/plain");
      if (raw) { try { item = JSON.parse(raw); } catch (err) {} }
      if (!item) return;
      var hit = e.target.closest ? e.target.closest(".bom-node") : null;
      var parentId = hit ? hit.getAttribute("data-id") : (state.selectedId || (rootNode() && rootNode().id));
      if (!parentId) { toast("请先新增产品，再拖入配件"); return; }
      addChild(parentId, item, 1);
    });

    // 配件库：点击 + / 双击加入
    $("libList").addEventListener("click", function (e) {
      var btn = e.target.closest(".li-add");
      if (!btn) return;
      var itemEl = btn.closest(".lib-item");
      var data = itemOf(itemEl.getAttribute("data-cat"), btn.getAttribute("data-add"));
      if (!data) return;
      var parent = byId(state.selectedId) || rootNode();
      if (!parent) { toast("请先新增产品，再加入配件"); return; }
      addChild(parent.id, { code: data.code, name: data.name, unit: data.unit, cat: itemEl.getAttribute("data-cat") }, 1);
    });
    $("libList").addEventListener("dblclick", function (e) {
      var itemEl = e.target.closest(".lib-item");
      if (!itemEl) return;
      var data = itemOf(itemEl.getAttribute("data-cat"), itemEl.getAttribute("data-code"));
      var parent = byId(state.selectedId) || rootNode();
      if (!data || !parent) return;
      addChild(parent.id, { code: data.code, name: data.name, unit: data.unit, cat: itemEl.getAttribute("data-cat") }, 1);
    });

    // 画布节点选择 / 删除 / 拖动改层级
    $("nodes").addEventListener("pointerdown", onNodePointerDown);
    $("nodes").addEventListener("click", function (e) {
      var del = e.target.closest(".node-del");
      if (del) {
        var id = del.getAttribute("data-del");
        var node = byId(id);
        if (!node) return;
        if (!node.parentId) { toast("根节点不能删除，可新增产品替换"); return; }
        removeSubtree(id);
        if (!byId(state.selectedId)) {
          var root = rootNode();
          state.selectedId = root ? root.id : null;
        }
        render();
        toast("已删除节点及其下级");
        return;
      }
      var el = e.target.closest(".bom-node");
      if (!el) return;
      state.selectedId = el.getAttribute("data-id");
      renderTree();
      renderEditor();
    });

    // 抽屉收起 / 展开
    document.addEventListener("click", function (e) {
      var fold = e.target.closest("[data-fold]");
      if (fold) {
        var drawer = fold.closest(".bom-drawer");
        if (drawer) drawer.classList.toggle("folded");
        return;
      }
      var act = e.target.closest("[data-act]");
      if (!act) return;
      var name = act.getAttribute("data-act");
      if (name === "save-version") {
        var root = rootNode();
        toast(root ? "已保存当前版本 " + root.version : "暂无可保存的产品");
      } else if (name === "publish") {
        var r = rootNode();
        toast(r ? "配方已发布：" + (r.name || "未命名产品") + " " + r.version : "暂无可发布的配方");
      } else if (name === "new-product") {
        newProduct();
      } else if (name === "new-part") {
        openPartModal();
      } else if (name === "save-node") {
        saveNode();
      } else if (name === "submit-part") {
        submitPart();
      }
    });

    // 画布缩放
    document.addEventListener("click", function (e) {
      var zbtn = e.target.closest("[data-zoom]");
      if (!zbtn) return;
      var z = zbtn.getAttribute("data-zoom");
      if (z === "in") setZoom(state.zoom + 0.1);
      else if (z === "out") setZoom(state.zoom - 0.1);
      else fitZoom();
    });
    $("viewport").addEventListener("wheel", function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY < 0 ? 0.05 : -0.05));
    }, { passive: false });

    // 弹窗关闭
    $("partModal").addEventListener("click", function (e) {
      if (e.target === this || e.target.closest("[data-close]")) closePartModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("partModal").hidden) closePartModal();
    });

    // 窗口尺寸变化时重算画布尺寸
    window.addEventListener("resize", function () {
      if (state.nodes.length) renderTree();
    });
  }

  /* ---------------- 初始数据 ---------------- */
  function seed() {
    var root = addNode({
      code: "270197",
      name: "米奇电镀灌彩迪士尼米妮紫绳手链",
      cat: "产品",
      unit: "件",
      spec: "链长 18cm · 宽度 3mm",
      qty: 1,
      percent: 100,
      version: "V1.2",
      processCount: 1,
      craft: "组装",
      group: "米妮紫绳手链"
    }, null);
    var combo = addNode({
      code: "P00101", name: "组合件", unit: "件", qty: 1, percent: 40, spec: "12×8mm",
      processCount: 2, craft: "组装", group: "组合件"
    }, root.id);
    var enamel = addNode({
      code: "P00128", name: "米妮有珐琅", unit: "件", qty: 1, percent: 30, spec: "9.5×7.2mm 紫色珐琅",
      processCount: 4, craft: "珐琅+抛光", mode: "外发", group: "米妮系列配件"
    }, combo.id);
    addNode({
      code: "P00130", name: "叶子有珐琅", unit: "件", qty: 1, percent: 3, spec: "6.0×4.0mm 绿色珐琅",
      processCount: 3, craft: "珐琅+抛光", mode: "外发", group: "叶子系列"
    }, enamel.id);
    addNode({
      code: "P00126", name: "米妮柜件", unit: "件", qty: 1, percent: 10, spec: "8.2×5.5mm",
      processCount: 2, craft: "电镀+抛光", group: "米妮系列配件"
    }, combo.id);
    addNode({
      code: "P00127", name: "米妮无珐琅", unit: "件", qty: 1, percent: 15, spec: "9.5×7.2mm",
      processCount: 3, craft: "电镀+抛光", group: "米妮系列配件"
    }, root.id);
    addNode({
      code: "P00140", name: "米妮紫绳", unit: "条", qty: 1, percent: 5, spec: "周长 16cm · 直径 1.5mm",
      processCount: 1, craft: "组装", group: "通用配件"
    }, root.id);
    state.selectedId = enamel.id;
  }

  /* ---------------- 初始数据 ---------------- */
  function restore() {
    var snap = readSnapshot();
    if (snap && Array.isArray(snap.nodes) && snap.nodes.length) {
      var ids = {};
      var valid = snap.nodes.filter(function (n) {
        if (!n || !n.id || ids[n.id]) return false;
        ids[n.id] = true;
        return true;
      }).map(function (n) {
        var copy = {};
        Object.keys(n).forEach(function (k) { if (k.charAt(0) !== "_") copy[k] = n[k]; });
        return copy;
      });
      // 父节点必须存在，否则挂到根节点，避免出现孤立节点
      var rootId = null;
      valid.forEach(function (n) { if (!n.parentId && !rootId) rootId = n.id; });
      if (!rootId) return false;
      valid.forEach(function (n) {
        if (n.parentId && !ids[n.parentId]) n.parentId = rootId;
        if (typeof n.processCount !== "number") n.processCount = 1;
        if (typeof n.qty !== "number") n.qty = 1;
      });
      state.nodes = valid;
      seq = Math.max(Number(snap.seq) || 0, valid.length);
      state.selectedId = ids[snap.selectedId] ? snap.selectedId : rootId;
      state.zoom = Math.min(1.5, Math.max(0.5, Number(snap.zoom) || 1));
      if (snap.lib && typeof snap.lib === "object") {
        CATS.forEach(function (cat) {
          if (Array.isArray(snap.lib[cat])) LIB[cat] = snap.lib[cat];
        });
      }
      return true;
    }
    return false;
  }

  var restored = restore();
  if (!restored) seed();
  ready = true;
  renderLib();
  render();
  bind();
  if (restored) {
    var se = $("saveState");
    if (se) se.textContent = "已恢复上次编辑";
  }
  // 供演示“恢复初始示例”使用
  window.__bomReset = function () {
    clearSnapshot();
    state.nodes = [];
    seq = 0;
    state.selectedId = null;
    state.zoom = 1;
    CATS.forEach(function (cat) { LIB[cat] = JSON.parse(JSON.stringify(LIB_DEFAULT[cat])); });
    seed();
    state.zoom = 1;
    renderLib();
    render();
    toast("已恢复初始示例数据");
  };
})();
