/* 今日／历史排产：产品维度卡片、结存标识与工序详情。 */
(function () {
  "use strict";

  var IMAGE_BASE = "/images/%E6%A1%A3%E6%A1%88-%E4%BA%A7%E5%93%81%E6%A1%A3%E6%A1%88/";
  var PRODUCT_IMAGES = {
    PJ30002: "u814-0.png",
    PJ30003: "t04-2_u244-0.png",
    PJ30004: "t08_u247.png",
    PJ30005: "t07_u246.png",
    PJ30006: "t02_u241-0.png",
    PJ30007: "u206-0.png",
    PJ30008: "u225.png"
  };

  var DEMO_PRODUCTS = {
    "42152050526080190": { code: "PJ30003", name: "120069 CNC车花喷星耳饰", spec: "宽:10.7毫米", due: "2026-08-17 18:00",
      operations: [["车花", "车花一组"], ["执模", "执模三组"], ["抛光", "压光二组"]] },
    "42152050526080191": { code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "无", due: "2026-08-18 18:00",
      operations: [["硬金打砂", "打砂一组"], ["喷砂", "喷砂组"], ["字印", "字印组"]] },
    "42152050526080192": { code: "PJ30008", name: "古法金祥云手镯", spec: "圈口:58毫米", due: "2026-12-14 18:00",
      operations: [["压丝", "压光一组"], ["抛光", "压光二组"], ["字印", "字印组"]] },
    "42152050526080193": { code: "PJ30005", name: "120066 黄金转运珠吊坠", spec: "直径:8毫米", due: "2026-08-20 18:00",
      operations: [["硬金打砂", "打砂二组"], ["喷砂", "喷砂组"]] },
    "42152050526080194": { code: "PJ30006", name: "20261200526 黄金素圈戒指", spec: "圈口:17号", due: "2026-08-21 18:00",
      operations: [["车花", "车花二组"], ["抛光", "压光一组"], ["字印", "字印组"]] },
    "42152050526080195": { code: "PJ30007", name: "120042 3D硬金生肖吊坠", spec: "高度:18毫米", due: "2026-08-22 18:00",
      operations: [["执模", "执模一组"], ["抛光", "压光二组"]] },
    "42152050526080196": { code: "PJ30004", name: "160128 古法金圆满手镯", spec: "圈口:56毫米", due: "2026-08-23 18:00",
      operations: [["压丝", "压光一组"], ["执模", "执模三组"]] },
    "42152050526080197": { code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", due: "2026-08-24 18:00",
      operations: [["硬金打砂", "打砂一组"], ["喷砂", "喷砂组"], ["抛光", "压光二组"]] },
    "42152050526070120": { code: "PJ30003", name: "120069 CNC车花喷星耳饰", spec: "宽:10.7毫米", due: "2026-07-06 18:00",
      operations: [["车花", "车花一组"], ["执模", "执模三组"], ["抛光", "压光二组"]] },
    "42152050526070124": { code: "PJ30008", name: "古法金祥云手镯", spec: "圈口:58毫米", due: "2026-07-13 18:00",
      operations: [["压丝", "压光一组"], ["抛光", "压光二组"], ["字印", "字印组"]] },
    "42152050526070131": { code: "PJ30005", name: "120066 黄金转运珠吊坠", spec: "直径:8毫米", due: "2026-07-21 18:00",
      operations: [["硬金打砂", "打砂二组"], ["喷砂", "喷砂组"]] },
    "42152050526070132": { code: "PJ30006", name: "20261200526 黄金素圈戒指", spec: "圈口:17号", due: "2026-07-23 18:00",
      operations: [["车花", "车花二组"], ["抛光", "压光一组"], ["字印", "字印组"]] }
  };

  var FALLBACK = { code: "PJ30002", name: "迪士尼转运珠黄金吊坠", spec: "无", operations: [["硬金打砂", "打砂车间"], ["喷砂", "喷砂车间"]] };

  /* 车间只保留名称；兼容旧缓存中的“第几组／某组”演示值。 */
  function workshopName(value) {
    var name = String(value || "").trim();
    if (!name || /^未指派/.test(name)) return "未指派车间";
    name = name.replace(/[一二三四五六七八九十百\d]+组$/, "").replace(/组$/, "");
    if (!name) return "未指派车间";
    return /车间$/.test(name) ? name : name + "车间";
  }

  /* 演示批次：前两张不同产品的排产单共用一个批次，用于验证整批汇总。 */
  var BATCH_NUMBERS = {
    "42152050526080190": "PC202608150001",
    "42152050526080191": "PC202608150001"
  };

  function batchNo(it) {
    if (!it) return "";
    if (it.batchNo) return it.batchNo;
    if (BATCH_NUMBERS[it.no]) return BATCH_NUMBERS[it.no];
    return "PC" + String(it.date || "").replace(/-/g, "") + String(it.no || "").slice(-3);
  }
  var viewMode = "bom";

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(value) { return Number(value || 0); }
  function seedOf(value) {
    var text = String(value || ""), total = 0;
    for (var i = 0; i < text.length; i++) total += text.charCodeAt(i);
    return total;
  }
  function displayName(name) { return String(name || "").replace(/^\d+\s*/, ""); }
  function uniq(list) { return Array.from(new Set(list.filter(Boolean))); }
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function addDays(date, days) {
    var d = new Date(date + "T00:00:00");
    if (isNaN(d.getTime())) return date;
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function imageHtml(code, name) {
    var file = PRODUCT_IMAGES[code] || PRODUCT_IMAGES.PJ30002;
    return '<span class="pd-product-thumb" title="产品示意图，待替换为对应实拍图">' +
      '<img src="' + IMAGE_BASE + file + '" alt="' + esc(name) + '示意图" loading="lazy" ' +
      'onerror="this.style.display=\'none\';this.parentNode.classList.add(\'pd-image-missing\');this.parentNode.setAttribute(\'data-image-label\',\'暂无图片\')">' +
      "</span>";
  }
  function statusTone(status) {
    if (window.UiStandard && window.UiStandard.tone) return window.UiStandard.tone(status);
    return { "已完成": "green", "已审核": "green", "不通过": "red", "待审核": "blue", "生产中": "orange", "未完成": "purple" }[status] || "blue";
  }
  function productArchiveUrl(code) {
    var slug = "product-archive-proto";
    try {
      if (window.parent && window.parent !== window && window.parent.location) {
        var u = new URL(window.parent.location.href);
        u.searchParams.set("p", slug);
        u.searchParams.set("productCode", code);
        return u.pathname + u.search + u.hash;
      }
    } catch (e) { /* 跨域时使用当前文档 */ }
    var base = location.pathname.replace(/\/pages\/[^/]*$/, "/");
    return base + "?p=" + encodeURIComponent(slug) + "&productCode=" + encodeURIComponent(code);
  }
  function openProductArchive(code) {
    if (code) window.open(productArchiveUrl(code), "_blank", "noopener");
  }

  function normalizeProduct(it, raw, index, totalQty) {
    var demo = DEMO_PRODUCTS[it.productNo || it.no] || FALLBACK;
    var code = raw && raw.code || demo.code;
    var name = displayName(raw && raw.name || demo.name);
    var spec = raw && raw.spec || demo.spec || "无";
    var qty = num(raw && (raw.total != null ? raw.total : raw.qty)) || (index === 0 ? num(it.total) : 0);
    if (!qty && totalQty > 0) qty = totalQty;
    var ratio = num(it.total) > 0 ? Math.min(1, num(it.done) / num(it.total)) : 0;
    var done = raw && raw.done != null ? num(raw.done) : Math.round(qty * ratio);
    done = Math.min(qty, done);
    var finished = raw && raw.finished != null ? num(raw.finished) : Math.max(0, done - (seedOf(it.no) % 6));
    var due = raw && (raw.due || raw.dueDate) || demo.due || addDays(it.date, 3) + " 18:00";
    var templates = raw && raw.operations && raw.operations.length
      ? raw.operations.map(function (op) {
        return { name: op.name || op.process || "未命名工序", workshop: op.workshop || op.team || "未指派班组", qty: num(op.qty) || qty, done: op.done != null ? num(op.done) : null, status: op.status, due: op.dueDate || due };
      })
      : demo.operations.map(function (op) {
        return { name: op[0], workshop: op[1], qty: qty, done: null, status: "", due: due };
      });
    var cleared = !!(it.cleared || (raw && num(raw.clearReleased) > 0 && !(num(raw.outstanding) > 0)));
    var operations = templates.map(function (op, oi) {
      var opDone = op.done == null ? Math.min(op.qty, Math.round(op.qty * ratio)) : Math.min(op.qty, op.done);
      var outstanding = cleared ? 0 : Math.max(0, op.qty - opDone);
      var opStatus = cleared ? "已清除" : (op.status || (outstanding === 0 && op.qty > 0 ? "已完成" : opDone > 0 ? "生产中" : it.status === "待审核" ? "待审核" : "待生产"));
      return { seq: oi + 1, name: op.name, workshop: workshopName(op.workshop), qty: op.qty, done: opDone, outstanding: outstanding, status: opStatus, due: op.due };
    });
    var outstanding = cleared ? 0 : raw && raw.outstanding != null ? num(raw.outstanding) : Math.max(0, qty - done);
    return {
      key: [it.no, code, spec, index].join("||"), no: it.no, batchNo: batchNo(it), code: code, name: name, spec: spec,
      qty: qty, done: done, finished: finished, outstanding: Math.max(0, outstanding), cleared: cleared, due: due,
      workshops: uniq(operations.map(function (op) { return op.workshop; })), operations: operations,
      orderNos: it.sourceOrders || []
    };
  }

  function specCountOf(it, product) {
    var specs = uniq(productsOf(it).filter(function (p) {
      return !product || p.code === product.code;
    }).map(function (p) { return p.spec; }));
    return specs.length;
  }

  function productsOf(it) {
    if (!it) return [];
    var rawProducts = Array.isArray(it.products) && it.products.length ? it.products : null;
    if (!rawProducts) {
      var single = normalizeProduct(it, null, 0, num(it.total));
      if (it.left != null && (it.balance || rawProducts === null)) single.outstanding = Math.max(0, num(it.left));
      return [single];
    }
    return rawProducts.map(function (p, i) {
      var product = normalizeProduct(it, p, i, 0);
      if ((rawProducts.length === 1 || it.balance) && it.left != null && p.done == null) {
        product.outstanding = Math.max(0, num(it.left));
      }
      return product;
    });
  }

  function todayDateString() {
    if (window.WsSchedule && window.WsSchedule.todayStr) return window.WsSchedule.todayStr();
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  /* 历史状态只用于追溯；有效结存不会进入历史页。
   * v6 演示单覆盖审核状态；真实过期原单仍按完成情况显示。 */
  function historyStatus(it, p) {
    if (!it) return "";
    if (it.cleared || (p && p.cleared) || it.status === "已清除" || it.status === "滚存") return "已清除";
    if (it.demo === "history" && it.status && it.status !== "生产中") return it.status;
    if (it.status === "已完成" || (p && num(p.qty) > 0 && num(p.done) >= num(p.qty))) return "已完成";
    return String(it.date || it.sourceDate || "") >= todayDateString() ? "生产中" : "未完成";
  }

  function matchesHistoryStatus(it, status) {
    if (!status) return true;
    return productsOf(it).some(function (p) { return historyStatus(it, p) === status; });
  }

  function field(label, value, className) {
    return '<div class="pd-field' + (className ? " " + className : "") + '"><span class="pd-label">' + esc(label) +
      ': </span><b class="pd-value" title="' + esc(value) + '">' + esc(value == null || value === "" ? "—" : value) + "</b></div>";
  }

  /* 本日卡片按完成进度显示状态：未开工=待生产，部分完成=生产中，全部完成=已完成。 */
  function progressStatus(p) {
    if (p.qty > 0 && p.done >= p.qty) return "已完成";
    return p.done > 0 ? "生产中" : "待生产";
  }
  function todayStatus(it, p) {
    if (it.cleared || p.cleared || it.status === "已清除" || it.status === "滚存") return "已清除";
    if (it.balance) return "结存";
    return progressStatus(p);
  }
  function matchesStatus(it, status) {
    if (!status) return true;
    return productsOf(it).some(function (p) { return todayStatus(it, p) === status; });
  }

  function cardHtml(it, opts) {
    opts = opts || {};
    var list = productsOf(it);
    if (opts.status) {
      list = list.filter(function (p) { return (opts.history ? historyStatus(it, p) : todayStatus(it, p)) === opts.status; });
    }
    return list.map(function (p) {
      var rate = p.qty > 0 ? Math.min(100, Math.round(p.done * 100 / p.qty)) : 0;
      var state = opts.history ? historyStatus(it, p) : todayStatus(it, p);
      var badgeStatus = state;
      var tone = state === "已完成" ? "green" : state === "生产中" ? "blue" : "orange";
      var canCheck = !opts.history && !!it.balance && !it.cleared && num(it.left) > 0;
      var checked = opts.checked && canCheck ? " checked" : "";
      return '<article class="pd-product-card ws-product-card' + (opts.activeKey === p.key ? " on" : "") + '" data-no="' + esc(it.no) + '" data-card-key="' + esc(p.key) + '" role="option">' +
        '<input type="checkbox" class="ck pd-check" data-record-no="' + esc(it.no) + '" aria-label="选择排产单 ' + esc(it.no) + '"' + checked + (canCheck ? "" : " disabled") + ">" +
        imageHtml(p.code, p.name) +
        '<div class="pd-card-content">' +
          '<div class="pd-card-head"><div class="pd-code-line"><span class="pd-label">产品编号: </span>' +
            '<button type="button" class="pd-product-link pd-code" data-ws-product-code="' + esc(p.code) + '" title="在新页签打开产品档案">' + esc(p.code) + "</button></div>" +
            '<span class="pd-status pd-status-' + esc(statusTone(badgeStatus)) + '">' + esc(badgeStatus) + "</span></div>" +
          field("产品名称", p.name, "pd-name-line") +
          field("排产单号", it.no, "ws-card-no-line") +
          '<div class="pd-task-panel pd-task-' + tone + '">' +
            '<div class="pd-task-numbers">' +
              '<div class="pd-task-number"><span>排产数</span><b>' + p.qty + "</b></div>" +
              '<div class="pd-task-number"><span>未完成</span><b>' + p.outstanding + "</b></div>" +
              '<div class="pd-task-number pd-task-received"><span>已完成</span><b>' + p.done + "</b></div>" +
              '<div class="pd-task-number"><span>成品数</span><b>' + p.finished + "</b></div>" +
            "</div>" +
            '<div class="pd-task-progress-row">' +
              '<span class="pd-task-state">' + state + "</span>" +
              '<div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + rate + '" aria-label="' + esc(state) + '，完成率"><i style="width:' + rate + '%"></i></div>' +
            "</div>" +
          "</div>" +
          '<div class="pd-info-grid pd-meta-grid ws-card-meta">' +
            field("规格数", specCountOf(it, p) + " 个", "pd-spec-count") +
            field(it.balance ? "结存人" : "排产人", it.person) +
            field(it.balance ? "结存日期" : "排产日期", it.balance ? it.firstDate || it.date : it.date) +
          "</div>" +
          '<div class="pd-batch-nos ws-card-batch"><span class="pd-batch-label">排产批次: </span>' +
            '<button type="button" class="pd-batch-link" data-ws-batch-no="' + esc(p.batchNo) + '" title="查看 ' + esc(p.batchNo) + ' 的全部排产产品">' + esc(p.batchNo) + "</button>" +
          "</div>" +
        "</div>" +
      "</article>";
    }).join("");
  }

  function infoItem(label, value, raw) {
    return '<div><label>' + esc(label) + '</label><b>' + (raw ? value : esc(value == null || value === "" ? "—" : value)) + "</b></div>";
  }

  function tableRows(p) {
    var operations = p.operations.slice();
    if (viewMode === "workshop") {
      var groups = {};
      operations.forEach(function (op) { (groups[op.workshop] = groups[op.workshop] || []).push(op); });
      return Object.keys(groups).sort().map(function (workshop) {
        var list = groups[workshop];
        var head = '<tr class="ws-workshop-group"><td colspan="14">' + esc(workshop) + "<span>" + list.length + " 道工序</span></td></tr>";
        return head + list.map(function (op) { return rowHtml(p, op); }).join("");
      }).join("");
    }
    return operations.map(function (op) { return rowHtml(p, op); }).join("");
  }

  function rowHtml(p, op) {
    return "<tr>" +
      "<td>" + op.seq + "</td>" +
      '<td><button type="button" class="pd-product-link" data-ws-product-code="' + esc(p.code) + '">' + esc(p.code) + "</button></td>" +
      "<td>" + esc(p.name) + "</td>" +
      '<td class="pd-detail-image-cell">' + imageHtml(p.code, p.name) + "</td>" +
      "<td>" + esc(p.spec) + "</td><td>" + esc(p.no) + "</td>" +
      "<td>" + op.seq + "</td><td>" + esc(op.name) + "</td><td>" + esc(op.workshop) + "</td>" +
      '<td class="pd-num pd-qty-cell">' + op.qty + '</td><td class="pd-num pd-received-cell">' + op.done + '</td>' +
      '<td class="pd-num">' + op.outstanding + '</td><td>' + esc(op.status) + "</td><td>" + esc(op.due) + "</td></tr>";
  }

  function render(it, selectedKey, opts) {
    opts = opts || {};
    var container = document.getElementById("wsBasicPane");
    if (!container) return;
    if (!it) {
      container.innerHTML = '<div class="empty">没有符合查询条件的排产单</div>';
      return;
    }
    var products = productsOf(it);
    var p = products.filter(function (x) { return x.key === selectedKey; })[0] || products[0];
    if (!p) { container.innerHTML = '<div class="empty">暂无产品数据</div>'; return; }
    var productLink = '<button type="button" class="pd-product-link pd-info-product-link" data-ws-product-code="' + esc(p.code) + '" title="在新页签打开产品档案">' + esc(p.code) + "</button>";
    var balanceQty = it.balance ? (it.cleared ? num(it.clearedQty) : num(it.left)) : num(it.rolled);
    var stats = [["排产数", p.qty], ["已完成", p.done], ["未完成", p.outstanding], [it.cleared ? "已清除数" : "结存数", balanceQty], ["工序数", p.operations.length]];
    container.innerHTML =
      '<h3 class="sec">排产信息</h3>' +
      '<div class="info pd-dispatch-info ws-info-grid">' +
        infoItem("产品编码", productLink, true) +
        infoItem("产品名称", p.name) +
        infoItem("规格数", specCountOf(it, p) + " 个") +
        infoItem(opts.history || it.balance ? "状态" : "审核状态", opts.history ? historyStatus(it, p) : it.balance ? "结存" : it.status) +
        infoItem(it.balance ? "结存单号" : "排产单号", it.no) +
        (it.balance ? infoItem("来源排产单", (it.sourceScheduleNos || []).join("、") || "—") : "") +
        infoItem("排产批次", '<button type="button" class="pd-product-link" data-ws-batch-no="' + esc(p.batchNo) + '">' + esc(p.batchNo) + "</button>", true) +
        infoItem("排产人", it.person) +
        infoItem("排产日期", it.date) +
        infoItem("预交时间", p.due) +
        infoItem("派发车间", p.workshops.join("、")) +
        infoItem("来源订单", p.orderNos.join("、")) +
        infoItem("创建人", it.creator || it.person) +
        infoItem("创建时间", it.createTime || (it.date ? it.date + " 09:30:00" : "")) +
        infoItem("更新人", it.updater || it.person) +
        infoItem("更新时间", it.updateTime || (it.clearedAt || it.settledAt || (it.date ? it.date + " 10:00:00" : ""))) +
      "</div>" +
      '<div class="sec pd-detail-section ws-detail-sec">排产明细</div>' +
      '<div class="ws-stats">' + stats.map(function (x) {
        return '<div class="ws-stat"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>";
      }).join("") + "</div>" +
      '<div class="ws-detail-toolbar"><div class="seg ws-view-seg" id="wsViewSeg">' +
        '<button type="button" data-ws-view="bom" class="' + (viewMode === "bom" ? "on" : "") + '">按BOM</button>' +
        '<button type="button" data-ws-view="workshop" class="' + (viewMode === "workshop" ? "on" : "") + '">按车间</button>' +
      '</div><span class="ws-scroll-hint">表格可在区域内横向滚动</span></div>' +
      '<div class="twrap pd-detail-table-wrap ws-table-wrap"><table class="pd-detail-table ws-detail-table"><thead><tr>' +
        ["序号", "产品编码", "产品名称", "产品图片", "规格", "排产单号", "工序号", "工序名称", "派发车间", "排产数", "已完成", "未完成", "状态", "预交时间"]
          .map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + tableRows(p) + "</tbody></table></div>";

    var wrap = container.querySelector(".ws-table-wrap");
    if (wrap) { wrap.scrollLeft = 0; wrap.scrollTop = 0; }
    container.onclick = function (event) {
      var link = event.target.closest("[data-ws-product-code]");
      if (link) { openProductArchive(link.getAttribute("data-ws-product-code")); return; }
      var modeButton = event.target.closest("[data-ws-view]");
      if (!modeButton) return;
      viewMode = modeButton.getAttribute("data-ws-view");
      render(it, p.key);
    };
  }

  function matches(it, filters) {
    filters = filters || {};
    var products = productsOf(it);
    if (filters.name && !products.some(function (p) { return p.name.toLowerCase().indexOf(filters.name) >= 0; })) return false;
    if (filters.code && !products.some(function (p) { return p.code.toLowerCase().indexOf(filters.code) >= 0; })) return false;
    if (filters.workshop && !products.some(function (p) { return p.workshops.some(function (w) { return w.indexOf(filters.workshop) >= 0; }); })) return false;
    return true;
  }

  var activeBatchModal = null;

  function closeBatchModal() {
    if (!activeBatchModal) return;
    var mask = activeBatchModal;
    activeBatchModal = null;
    if (mask.__removeKeyHandler) mask.__removeKeyHandler();
    var doc = mask.ownerDocument || document;
    mask.remove();
    if (doc && doc.body && !doc.getElementById("ws-batch-modal")) doc.body.classList.remove("pd-modal-open");
  }

  function mountBatchModal(mask) {
    var doc = document;
    try {
      if (window.parent && window.parent !== window && window.parent.document && window.parent.document.body) doc = window.parent.document;
    } catch (e) { doc = document; }
    ["process-product-cards.css?v=20261217-clean1", "workshop-product-view.css?v=20261217-clean1"].forEach(function (href, index) {
      var id = index === 0 ? "ws-process-shared-css" : "ws-product-view-css";
      if (doc.getElementById(id)) return;
      var link = doc.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href = new URL(href, document.baseURI).href;
      doc.head.appendChild(link);
    });
    doc.body.appendChild(mask);
    doc.body.classList.add("pd-modal-open");
    return doc;
  }

  function openBatchModal(batchNoValue, trigger) {
    closeBatchModal();
    var data = window.WsSchedule;
    var records = [];
    if (data) {
      // 原单、有效结存和历史留痕按单号去重。
      data.today().concat(data.balances ? data.balances() : [], data.history ? data.history() : []).forEach(function (it) {
        if (!records.some(function (x) { return x.no === it.no; })) records.push(it);
      });
    }
    var items = [];
    records.forEach(function (it) {
      productsOf(it).forEach(function (p) {
        if (p.batchNo === batchNoValue) items.push({ it: it, p: p });
      });
    });
    var orderNos = uniq(items.map(function (x) { return x.it.no; }));
    var heads = ["产品编码", "产品名称", "排产数", "已完成", "未完成", "产品图片", "规格", "派发车间", "排产单号", "排产人", "排产日期", "预交时间"];
    var rows = items.map(function (x) {
      var it = x.it, p = x.p;
      return "<tr>" +
        '<td><button type="button" class="pd-product-link" data-ws-modal-product-code="' + esc(p.code) + '">' + esc(p.code) + "</button></td>" +
        "<td>" + esc(p.name) + "</td>" +
        '<td class="pd-num">' + p.qty + '</td><td class="pd-num">' + p.done + '</td><td class="pd-num">' + p.outstanding + "</td>" +
        '<td class="pd-image-cell">' + imageHtml(p.code, p.name) + "</td>" +
        "<td>" + esc(p.spec) + "</td><td>" + esc(p.workshops.join("、")) + "</td>" +
        "<td>" + esc(it.no) + "</td><td>" + esc(it.person) + "</td><td>" + esc(it.date) + "</td><td>" + esc(p.due) + "</td></tr>";
    }).join("");

    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "ws-batch-modal";
    mask.innerHTML = '<section class="pd-modal" role="dialog" aria-modal="true" aria-labelledby="ws-batch-title">' +
      '<header class="pd-modal-head"><div><h3 id="ws-batch-title">排产批次明细</h3><p>' + esc(batchNoValue) + " · " + items.length + " 个产品 · " + orderNos.length + ' 张排产单</p></div>' +
      '<button type="button" class="pd-modal-close" data-ws-close-batch aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body"><div class="pd-table-wrap"><table class="pd-batch-table ws-batch-table"><thead><tr>' +
      heads.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      (rows || '<tr><td colspan="12" class="pd-empty">该批次暂无排产产品</td></tr>') + "</tbody></table></div></div>" +
      '<footer class="pd-modal-foot"><button type="button" class="btn primary" data-ws-close-batch>关闭</button></footer></section>';
    var modalDoc = mountBatchModal(mask);
    activeBatchModal = mask;

    function close() {
      closeBatchModal();
      if (trigger && trigger.focus) trigger.focus();
    }
    mask.addEventListener("click", function (event) {
      var product = event.target.closest("[data-ws-modal-product-code]");
      if (product) {
        event.preventDefault();
        event.stopPropagation();
        openProductArchive(product.getAttribute("data-ws-modal-product-code"));
        return;
      }
      if (event.target === mask || event.target.closest("[data-ws-close-batch]")) close();
    });
    function onKeydown(event) {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    }
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    modalDoc.addEventListener("keydown", onKeydown);
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  document.addEventListener("click", function (event) {
    var batch = event.target.closest("[data-ws-batch-no]");
    if (batch) {
      event.preventDefault();
      event.stopPropagation();
      openBatchModal(batch.getAttribute("data-ws-batch-no"), batch);
      return;
    }
    var link = event.target.closest("[data-ws-product-code]");
    if (!link || link.closest("#wsBasicPane")) return;
    event.preventDefault();
    event.stopPropagation();
    openProductArchive(link.getAttribute("data-ws-product-code"));
  }, true);
  window.addEventListener("pagehide", closeBatchModal);

  window.WorkshopProductView = {
    productsOf: productsOf,
    cardHtml: cardHtml,
    render: render,
    matches: matches,
    matchesStatus: matchesStatus,
    historyStatus: historyStatus,
    matchesHistoryStatus: matchesHistoryStatus,
    firstKey: function (it) { var p = productsOf(it)[0]; return p ? p.key : null; },
    hasKey: function (it, key) { return productsOf(it).some(function (p) { return p.key === key; }); },
    batchNo: batchNo,
    openBatchModal: openBatchModal,
    closeBatchModal: closeBatchModal,
    openProductArchive: openProductArchive
  };
})();
