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

  /* 车间排产中工序归属固定：硬金打砂与喷砂同属打砂车间。 */
  var OP_WORKSHOP = { "硬金打砂": "打砂车间", "喷砂": "打砂车间", "硬压": "执模车间", "字印": "字印车间", "编绳": "编绳车间" };
  function operationWorkshop(name, value) {
    return OP_WORKSHOP[String(name || "").trim()] || workshopName(value);
  }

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
        return { name: op.name || op.process || "未命名工序", workshop: op.workshop || op.team || "未指派班组", qty: num(op.qty) || qty, done: op.done != null ? num(op.done) : null, finished: op.finished != null ? num(op.finished) : null, status: op.status, due: op.dueDate || due, spec: op.spec || spec, stock: num(op.stock) };
      })
      : demo.operations.map(function (op) {
        return { name: op[0], workshop: op[1], qty: qty, done: null, finished: null, status: "", due: due, spec: spec, stock: 0 };
      });
    var cleared = !!(it.cleared || (raw && num(raw.clearReleased) > 0 && !(num(raw.outstanding) > 0)));
    var productKey = [it.no, code, spec, index].join("||");
    var operations = templates.map(function (op, oi) {
      var baseQty = op.qty;
      var opQty = baseQty;
      var adjustKey = productKey + "||" + (oi + 1);
      if (it.opAdjust && it.opAdjust[adjustKey] != null) opQty = num(it.opAdjust[adjustKey]);
      var opDone = op.done == null ? Math.min(baseQty, Math.round(baseQty * ratio)) : Math.min(baseQty, op.done);
      opDone = Math.min(opQty, opDone);
      var opFinished = op.finished == null ? Math.max(0, opDone - (seedOf(String(it.no || "") + op.name) % 6)) : num(op.finished);
      opFinished = Math.min(opDone, opFinished);
      var outstanding = cleared ? 0 : Math.max(0, opQty - opDone);
      var opStatus = cleared ? "已清除" : (op.status || (outstanding === 0 && opQty > 0 ? "已完成" : opDone > 0 ? "生产中" : it.status === "待审核" ? "待审核" : "待生产"));
      return { seq: oi + 1, name: op.name, workshop: operationWorkshop(op.name, op.workshop), qty: opQty, done: opDone, finished: opFinished, outstanding: outstanding, status: opStatus, due: op.due, spec: op.spec, stock: op.stock || 0 };
    });
    var materials = (raw && Array.isArray(raw.materials) ? raw.materials : []).map(function (m) {
      return {
        name: m.name || "", code: m.code || "", gold: num(m.gold),
        operations: (m.operations || []).map(function (op) {
          return {
            name: op.name || op.process || "未命名工序",
            workshop: operationWorkshop(op.name || op.process, op.workshop || op.team),
            qty: num(op.qty) || qty,
            done: num(op.done),
            finished: num(op.finished),
            stock: num(op.stock),
            spec: op.spec || "通用",
            status: op.status || ""
          };
        })
      };
    }).filter(function (m) { return m.operations.length; });
    var outstanding = cleared ? 0 : raw && raw.outstanding != null ? num(raw.outstanding) : Math.max(0, qty - done);
    return {
      key: productKey, no: it.no, batchNo: batchNo(it), code: code, name: name, spec: spec,
      customer: raw && raw.customer || "",
      qty: qty, done: done, finished: finished, outstanding: Math.max(0, outstanding), cleared: cleared, due: due,
      workshops: uniq(operations.map(function (op) { return op.workshop; })), operations: operations, materials: materials,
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

  function taskOperationGroups(operations) {
    var order = [], groups = {};
    (operations || []).forEach(function (op, index) {
      var key = op.workshop || "未指派车间";
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push({ op: op, index: index });
    });
    return order.map(function (key) { return { key: key, items: groups[key] }; });
  }

  function taskTableHtml(it, p, operations) {
    if (!operations || !operations.length) return "";
    var rows = taskOperationGroups(operations).map(function (group) {
      return group.items.map(function (item, ii) {
        var op = item.op;
        var assigned = !!op.workshop && op.workshop !== "未指派车间";
        var qty = Math.round(num(op.qty));
        var done = Math.round(num(op.done));
        var finished = Math.round(num(op.finished));
        function metricButton(label, value) {
          var attrs = ' data-ws-ship="1" data-ship-label="' + esc(label) + '" data-ship-code="' + esc(p.code) + '" data-ship-name="' + esc(p.name) +
            '" data-ship-spec="' + esc(op.spec || p.spec || "无") + '" data-ship-customer="' + esc(p.customer || "—") +
            '" data-ship-op="' + esc(op.name || "") + '" data-ship-workshop="' + esc(op.workshop || "") +
            '" data-ship-qty="' + value + '" data-ship-no="' + esc(it.no || "") + '" data-ship-date="' + esc(it.date || "") + '"';
          return '<button type="button" class="ws-tr-qty-link"' + attrs +
            ' title="查看' + esc(label) + '" aria-label="查看' + esc(p.name) + esc(op.name || "") + esc(label) + '">' + value + "</button>";
        }
        return "<tr>" +
          (ii === 0 ? '<td class="ws-tr-workshop" rowspan="' + group.items.length + '">' + esc(group.key) + "</td>" : "") +
          '<td><div class="ws-tr-op"><span class="ws-tr-op-index">' + pad(item.index + 1) + "</span><span>" + esc(op.name) + "</span></div></td>" +
          "<td>" + esc(op.spec || p.spec || "无") + "</td>" +
          '<td class="ws-tr-num">' + Math.round(num(op.stock)) + "</td>" +
          '<td class="ws-tr-num">' + metricButton("实际排产", qty) + "</td>" +
          '<td><div class="ws-tr-total"><b>' + qty + '</b><span class="ws-tr-assigned' +
            (assigned ? "" : " pending") + '">' + (assigned ? "已指派" : "待指派") + "</span></div></td>" +
          '<td class="ws-tr-num">' + metricButton("已完成", done) + "</td>" +
          '<td class="ws-tr-num">' + metricButton("成品数", finished) + "</td>" +
          "</tr>";
      }).join("");
    }).join("");
    return '<table class="ws-tr-table"><colgroup><col style="width:8%"><col style="width:16%"><col style="width:10%">' +
      '<col style="width:8%"><col style="width:17%"><col style="width:15%"><col style="width:13%"><col style="width:13%"></colgroup>' +
      "<thead><tr><th>车间</th><th>工序</th><th>规格</th><th>库存数</th><th>实际排产</th><th>总产量</th><th>已完成</th><th>成品数</th></tr></thead>" +
      "<tbody>" + rows + "</tbody></table>";
  }

  function taskStatsResultHtml(products) {
    var names = [], map = {};
    products.forEach(function (p) {
      (p.operations || []).forEach(function (op) {
        var name = op.name || "未命名工序";
        if (!map[name]) { map[name] = { actual: 0, total: 0, assigned: true }; names.push(name); }
        map[name].actual += num(op.qty);
        map[name].total += num(p.qty);
        if (!op.workshop || op.workshop === "未指派车间") map[name].assigned = false;
      });
    });
    return names.map(function (name, index) {
      var item = map[name];
      return '<div class="ws-tr-stat"><span class="ws-tr-stat-index">工序 ' + (index + 1) + "</span>" +
        '<div class="ws-tr-stat-name">' + esc(name) + "</div>" +
        '<div class="ws-tr-stat-progress"><b>' + Math.round(item.actual) + "/" + Math.round(item.total) + "</b>" +
        '<span class="' + (item.assigned ? "" : "pending") + '">' + (item.assigned ? "已指派" : "待指派") + "</span></div></div>";
    }).join("");
  }

  function taskResultHtml(it, products) {
    if (!products || !products.length) return '<div class="ws-ar-empty">暂无排产任务</div>';
    var stats = taskStatsResultHtml(products);
    return (stats ? '<div class="ws-tr-stats">' + stats + "</div>" : "") +
      '<div class="ws-tr-products">' + products.map(function (p) {
        var materials = p.materials || [];
        return '<article class="ws-tr-product">' +
          '<div class="ws-tr-head">' +
            '<div class="ws-tr-title"><h4 title="' + esc(p.name) + '">' + esc(p.name) + "</h4>" +
              '<span class="ws-tr-spec">规格 ' + esc(p.spec) + "</span></div>" +
            '<div class="ws-tr-sub"><span>编码：' + esc(p.code) + "</span><span>难度：中</span>" +
              "<span>" + Math.round(num(p.qty)) + " 件 · " + (p.operations || []).length + " 道工序</span></div>" +
          "</div>" +
          taskTableHtml(it, p, p.operations) +
          materials.map(function (m) {
            return '<div class="ws-tr-material-head"><span class="ws-tr-material-tag">配件</span>' +
              "<strong>" + esc(m.name) + '</strong><span class="ws-tr-material-code">' + esc(m.code) + "</span>" +
              "<span>" + (m.gold ? "预用金 " + m.gold + " 克 · " : "") + m.operations.length + " 道工序</span></div>" +
              taskTableHtml(it, p, m.operations);
          }).join("") +
        "</article>";
      }).join("") + "</div>";
  }

  /* 对内发货记录：按实际排产数量生成该产品/工序的演示发货流水。 */
  function internalShipments(d) {
    var qty = Math.max(0, Math.round(num(d.qty)));
    if (!qty) return [];
    var first = Math.max(1, Math.round(qty * 0.6));
    if (first > qty) first = qty;
    var second = qty - first;
    var parts = [{ qty: first, idx: 0 }];
    if (second > 0) parts.push({ qty: second, idx: 1 });
    var date = d.date || todayDateString();
    var digits = String(date).replace(/[^\d]/g, "") || todayDateString().replace(/[^\d]/g, "");
    var seed = seedOf(String(d.no || "") + String(d.op || ""));
    return parts.map(function (part, i) {
      return {
        flow: "FH" + digits + String(1000 + (seed + i * 173) % 9000),
        creator: i ? "李四" : (d.creator || "张三"),
        time: date + (i ? " 15:26:08" : " 09:48:36"),
        customer: d.customer && d.customer !== "—" ? d.customer : "—",
        receiver: i ? "王五" : "李四",
        qty: part.qty,
        unit: "件",
        receiverDept: i ? "仓储部" : "生产部",
        net: (part.qty * 3.2).toFixed(2),
        tare: (part.qty * 0.06).toFixed(2),
        gross: (part.qty * 3.26).toFixed(2),
        weigh: i ? "手工称重" : "自动称重",
        qualified: i ? "否" : "是",
        unqualifiedNote: i ? "边缘轻微划痕" : "—",
        note: i ? "补发" : "对内交接",
        status: i ? "部分交收" : "已交收",
        voidReason: "—",
        related: d.no || "—",
        prevDoc: d.prevDoc || d.no || "—",
        prevQualified: "是",
        prevUnqualifiedReason: "—",
        customerOrderNo: d.customerOrderNo || ("XS" + digits + String(1000 + (seed + i * 79) % 9000)),
        stamp: /^1/.test(String(d.code || "")) ? "足金999" : "Au750"
      };
    });
  }

  var activeShipModal = null;

  function closeShipmentModal() {
    if (!activeShipModal) return;
    var mask = activeShipModal;
    activeShipModal = null;
    if (mask.__removeKeyHandler) mask.__removeKeyHandler();
    var doc = mask.ownerDocument || document;
    mask.remove();
    if (doc && doc.body && !doc.getElementById("ws-batch-modal") && !doc.getElementById("ws-adjust-modal")) {
      doc.body.classList.remove("pd-modal-open");
    }
  }

  function openShipmentModal(d, trigger) {
    closeBatchModal();
    closeAdjustModal();
    closeShipmentModal();
    var qty = Math.max(0, Math.round(num(d.qty)));
    var title = d.label || "实际排产";
    var recs = internalShipments(d);
    var totalSent = recs.reduce(function (sum, r) { return sum + num(r.qty); }, 0);
    var heads = [
      ["发货流水", 150], ["创建人", 72], ["创建时间", 140], ["客户名称", 160], ["交收人员", 80],
      ["交收部门", 80], ["数量/件", 72], ["单位", 54], ["皮重/克", 80], ["净重/克", 80], ["总重/克", 80],
      ["称重方式", 90], ["是否合格", 72], ["不合格备注", 120], ["备注", 100],
      ["单据状态", 80], ["作废原因", 100], ["关联单号", 140], ["前身单据", 140],
      ["前身是否合格", 86], ["前身不合格原因", 120], ["客户订单号", 140], ["字印内容", 90],
      ["操作", 180]
    ];
    var headHtml = "<tr>" + heads.map(function (h) {
      return '<th style="width:' + h[1] + 'px">' + esc(h[0]) + "</th>";
    }).join("") + "</tr>";
    var rowsHtml = recs.length ? recs.map(function (s, ri) {
      var tone = s.status === "已交收" ? "pass" : "wait";
      return "<tr><td>" + esc(s.flow) + "</td><td>" + esc(s.creator) + "</td><td>" + esc(s.time) +
        "</td><td>" + esc(s.customer) + "</td><td>" + esc(s.receiver) + "</td><td>" + esc(s.receiverDept) +
        "</td><td>" + s.qty + "</td><td>" + esc(s.unit) + "</td><td>" + s.tare + "</td><td>" + s.net + "</td><td>" + s.gross +
        "</td><td>" + esc(s.weigh) + "</td><td>" + esc(s.qualified) + "</td><td>" + esc(s.unqualifiedNote) +
        "</td><td>" + esc(s.note) + '</td><td><span class="ws-ship-status ' + tone + '">' + esc(s.status) +
        "</span></td><td>" + esc(s.voidReason) + "</td><td>" + esc(s.related) + "</td><td>" + esc(s.prevDoc) +
        "</td><td>" + esc(s.prevQualified) + "</td><td>" + esc(s.prevUnqualifiedReason) +
        "</td><td>" + esc(s.customerOrderNo) + "</td><td>" + esc(s.stamp) + '</td><td class="ws-ship-acts">' +
        '<button type="button" class="btn" data-ws-ship-preview="图片" data-ship-row="' + ri + '">图片</button>' +
        '<button type="button" class="btn" data-ws-ship-preview="视频" data-ship-row="' + ri + '">视频</button>' +
        '<button type="button" class="btn" data-ws-ship-preview="详情" data-ship-row="' + ri + '">详情</button>' +
        "</td></tr>";
    }).join("") : '<tr><td colspan="24"><div class="ws-ship-empty">暂无发货记录</div></td></tr>';

    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "ws-ship-modal";
    mask.innerHTML = '<section class="pd-modal ws-ship-modal" role="dialog" aria-modal="true" aria-labelledby="ws-ship-title">' +
      '<header class="pd-modal-head"><h3 id="ws-ship-title">' + esc(title) + "</h3>" +
      '<button type="button" class="pd-modal-close" data-ws-ship-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body">' +
        '<div class="ws-ship-sec"><span class="ws-ship-sec-title">收货明细</span>' +
          '<span class="ws-ship-sub">共 1 个产品 · 总发货 ' + totalSent + " 件</span></div>" +
        '<div class="ws-ship-block">' +
          '<div class="ws-ship-prod">' +
            '<span class="ws-ship-thumb">' + imageHtml(d.code, d.name) + "</span>" +
            '<div class="ws-ship-prod-main">' +
              "<div><i>产品编码</i><b>" + esc(d.code || "—") + "</b></div>" +
              "<div><i>产品名称</i><b>" + esc(d.name || "—") + "</b></div>" +
              "<div><i>产品规格</i><b>" + esc(d.spec || "无") + "</b></div>" +
            "</div>" +
            '<div class="ws-ship-prod-side"><i>累计发货</i><b>' + totalSent + "</b><em>/ " + qty + " 件</em></div>" +
          "</div>" +
          '<div class="ws-ship-table-wrap"><table class="ws-ship-table"><thead>' + headHtml +
            "</thead><tbody>" + rowsHtml + "</tbody></table></div>" +
        "</div>" +
        '<div class="ws-ship-preview" data-ws-ship-preview-panel hidden></div>' +
      "</div>" +
      '<footer class="pd-modal-foot"><button type="button" class="btn" data-ws-ship-close>关闭</button></footer>' +
      "</section>";
    var modalDoc = mountBatchModal(mask);
    activeShipModal = mask;
    var previewPanel = mask.querySelector("[data-ws-ship-preview-panel]");

    function closePreview() { previewPanel.hidden = true; previewPanel.innerHTML = ""; }
    function showPreview(kind, rec) {
      var content = "";
      if (kind === "详情") {
        content = '<div class="ws-ship-preview-fields">' +
          '<div><i>发货流水</i><b>' + esc(rec.flow) + "</b></div>" +
          '<div><i>产品编码</i><b>' + esc(d.code || "—") + "</b></div>" +
          '<div><i>产品名称</i><b>' + esc(d.name || "—") + "</b></div>" +
          '<div><i>数量/件</i><b>' + rec.qty + "</b></div>" +
          '<div><i>客户名称</i><b>' + esc(rec.customer) + "</b></div>" +
          '<div><i>交收人员</i><b>' + esc(rec.receiver) + "</b></div>" +
          '<div><i>创建人</i><b>' + esc(rec.creator) + "</b></div>" +
          '<div><i>创建时间</i><b>' + esc(rec.time) + "</b></div>" +
          '<div><i>单据状态</i><b>' + esc(rec.status) + "</b></div>" +
          '<div><i>关联单号</i><b>' + esc(rec.related) + "</b></div>" +
          "</div>";
      } else if (kind === "图片") {
        content = '<div class="ws-ship-preview-stage">' + imageHtml(d.code, d.name) + "</div>";
      } else {
        content = '<div class="ws-ship-preview-stage"><span>视频预览（原型演示）</span></div>';
      }
      previewPanel.innerHTML = '<div class="ws-ship-preview-card" role="dialog" aria-modal="true" aria-label="' + esc(kind) + '预览">' +
        '<div class="ws-ship-preview-head"><b>' + (kind === "详情" ? "发货详情" : esc(kind) + "预览") + "</b>" +
        '<button type="button" class="pd-modal-close" data-ws-ship-preview-close aria-label="关闭">×</button></div>' +
        '<div class="ws-ship-preview-body">' + content + "</div></div>";
      previewPanel.hidden = false;
    }

    mask.addEventListener("click", function (event) {
      if (event.target === mask || event.target.closest("[data-ws-ship-close]")) { closeShipmentModal(); return; }
      if (event.target.closest("[data-ws-ship-preview-close]") || event.target === previewPanel) { closePreview(); return; }
      var prev = event.target.closest("[data-ws-ship-preview]");
      if (prev) {
        showPreview(prev.getAttribute("data-ws-ship-preview"), recs[Number(prev.getAttribute("data-ship-row"))]);
      }
    });
    function onKeydown(event) {
      if (event.key !== "Escape") return;
      if (!previewPanel.hidden) { closePreview(); return; }
      event.preventDefault();
      closeShipmentModal();
    }
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    modalDoc.addEventListener("keydown", onKeydown);
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  function adjustRecordItems(r) {
    if (r && Array.isArray(r.items) && r.items.length) {
      return r.items.map(function (item) {
        var from = num(item.from);
        var to = num(item.to);
        return {
          workshop: workshopName(item.workshop),
          opName: item.opName || "",
          from: from, to: to, diff: to - from,
          reason: item.reason || item.remark || "排产不准确"
        };
      });
    }
    var from = num(r && r.from);
    var to = num(r && r.to);
    return [{
      workshop: workshopName(r && r.workshop),
      opName: r && r.opName || "",
      from: from, to: to, diff: to - from,
      reason: (r && (r.reason || r.remark)) || "排产不准确"
    }];
  }

  function demoAdjustRecord(it, p) {
    var to = num(p.qty);
    var from = Math.max(0, to - 8);
    var workshops = p.workshops.length ? p.workshops : ["未指派车间"];
    var items = workshops.map(function (w) {
      return { workshop: w, opName: "", from: from, to: to, diff: to - from, reason: "排产不准确" };
    });
    var person = it.person || "张三";
    return {
      time: todayDateString() + " 09:58:34",
      person: person,
      department: "质量组",
      authorizer: person,
      authorizerDept: "质量组",
      productCode: p.code,
      productName: p.name,
      spec: p.spec || "无",
      items: items
    };
  }

  function adjustMetaHtml(label, value) {
    return '<span class="ws-ar-meta-item"><i>' + esc(label) + '</i><b>' + esc(value == null || value === "" ? "—" : value) + "</b></span>";
  }

  function adjustRecordsHtml(it, selectedKey) {
    if (!it) return '<div class="ws-ar-empty">没有符合查询条件的排产单</div>';
    var products = productsOf(it);
    var p = products.filter(function (x) { return x.key === selectedKey; })[0] || products[0];
    if (!p) return '<div class="ws-ar-empty">暂无调产记录</div>';
    var rawRecords = Array.isArray(it.adjustRecords) ? it.adjustRecords : [];
    var records = rawRecords.filter(function (r) {
      if (r.productKey) return r.productKey === p.key;
      if (r.productCode) return r.productCode === p.code;
      return true;
    }).map(function (r) {
      return {
        time: r.time || "—",
        person: r.person || "—",
        department: r.department || "质量组",
        authorizer: r.authorizer || r.person || "—",
        authorizerDept: r.authorizerDept || r.department || "质量组",
        productCode: r.productCode || p.code,
        productName: r.productName || p.name,
        spec: r.spec || p.spec || "无",
        items: adjustRecordItems(r)
      };
    });
    if (!records.length) records = [demoAdjustRecord(it, p)];
    return records.map(function (r) {
      return '<section class="ws-ar-card" data-ar-card>' +
        '<header class="ws-ar-head">' +
          '<div class="ws-ar-meta">' +
            adjustMetaHtml("调产时间", r.time) +
            adjustMetaHtml("调产人", r.person) +
            adjustMetaHtml("调产人部门", r.department) +
            adjustMetaHtml("授权人", r.authorizer) +
            adjustMetaHtml("授权人部门", r.authorizerDept) +
          "</div>" +
          '<button type="button" class="ws-ar-toggle" data-ar-toggle aria-expanded="true" title="收起/展开" aria-label="收起或展开调产记录">' +
            '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 10.2 8 5.4l4.8 4.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          "</button>" +
        "</header>" +
        '<div class="ws-ar-body">' +
          '<div class="ws-ar-product">' +
            '<span class="ws-ar-thumb">' + imageHtml(r.productCode, r.productName) + "</span>" +
            '<div class="ws-ar-prod-info">' +
              '<button type="button" class="ws-ar-code" data-ws-product-code="' + esc(r.productCode) + '" title="' + esc(r.productCode + "-" + r.productName) + '">' + esc(r.productCode + "-" + r.productName) + "</button>" +
              '<span class="ws-ar-spec">' + esc(r.spec || "无") + "</span>" +
            "</div>" +
          "</div>" +
          '<div class="ws-ar-items">' +
            r.items.map(function (item) {
              var diffCls = item.diff > 0 ? " plus" : item.diff < 0 ? " minus" : "";
              var diffText = (item.diff > 0 ? "+" : "") + item.diff;
              return '<div class="ws-ar-ws-card">' +
                '<div class="ws-ar-ws-title">' + esc(item.workshop) + "</div>" +
                '<div class="ws-ar-metrics">' +
                  '<div class="ws-ar-metric"><span>调产前</span><b>' + item.from + "</b></div>" +
                  '<div class="ws-ar-metric"><span>调产后</span><b>' + item.to + "</b></div>" +
                  '<div class="ws-ar-metric"><span>差异</span><b class="ws-ar-diff' + diffCls + '">' + diffText + "</b></div>" +
                  '<div class="ws-ar-metric ws-ar-reason"><span>调产原因</span><b title="' + esc(item.reason) + '">' + esc(item.reason) + "</b></div>" +
                "</div>" +
              "</div>";
            }).join("") +
          "</div>" +
        "</div>" +
      "</section>";
    }).join("");
  }

  function render(it, selectedKey, opts) {
    opts = opts || {};
    var container = document.getElementById("wsBasicPane");
    var recordsBox = document.getElementById("adjustRecordsBody");
    if (recordsBox) recordsBox.innerHTML = adjustRecordsHtml(it, selectedKey);
    if (!container) return;
    if (!it) {
      container.innerHTML = '<div class="empty">没有符合查询条件的排产单</div>';
      return;
    }
    var products = productsOf(it);
    var p = products.filter(function (x) { return x.key === selectedKey; })[0] || products[0];
    if (!p) { container.innerHTML = '<div class="empty">暂无产品数据</div>'; return; }
    var productLink = '<button type="button" class="pd-product-link pd-info-product-link" data-ws-product-code="' + esc(p.code) + '" title="在新页签打开产品档案">' + esc(p.code) + "</button>";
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
      '<div class="sec pd-detail-section ws-detail-sec">排产任务</div>' +
      '<div class="ws-task-result">' + taskResultHtml(it, products) + "</div>";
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
    ["process-product-cards.css?v=20261217-task10", "workshop-product-view.css?v=20261217-task8"].forEach(function (href, index) {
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

  var activeAdjustModal = null;

  function closeAdjustModal() {
    if (!activeAdjustModal) return;
    var mask = activeAdjustModal;
    activeAdjustModal = null;
    if (mask.__removeKeyHandler) mask.__removeKeyHandler();
    var doc = mask.ownerDocument || document;
    mask.remove();
    if (doc && doc.body && !doc.getElementById("ws-batch-modal") && !doc.getElementById("pd-batch-modal")) {
      doc.body.classList.remove("pd-modal-open");
    }
  }

  function openAdjustModal(it, selectedKey) {
    if (!it || !window.WsSchedule) return;
    closeBatchModal();
    closeAdjustModal();
    var products = productsOf(it);
    var rows = [];
    products.forEach(function (p) {
      p.operations.forEach(function (op) {
        rows.push({
          id: p.key + "||" + op.seq, productKey: p.key, code: p.code, name: p.name, spec: p.spec,
          opSeq: op.seq, opName: op.name, workshop: op.workshop, qty: num(op.qty), done: num(op.done)
        });
      });
    });
    if (!rows.length) return;
    var draft = {};
    var checked = {};
    rows.forEach(function (r) { draft[r.id] = r.qty; checked[r.id] = true; });

    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "ws-adjust-modal";
    mask.innerHTML = '<section class="pd-modal ws-adjust-modal" role="dialog" aria-modal="true" aria-labelledby="ws-adjust-title">' +
      '<header class="pd-modal-head"><h3 id="ws-adjust-title">调产</h3>' +
      '<button type="button" class="pd-modal-close" data-ws-adjust-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body ws-adjust-body">' +
        '<div class="ws-adjust-filter"><label for="wsAdjustFilter">产品信息</label>' +
        '<input id="wsAdjustFilter" type="text" placeholder="请输入产品信息" autocomplete="off"></div>' +
        '<div class="ws-adjust-table-wrap"><table class="ws-adjust-table"><thead><tr>' +
          '<th class="ws-adjust-ck-col"><input type="checkbox" class="ws-adjust-all" checked aria-label="全选"></th>' +
          '<th>产品编号</th><th>产品名称</th><th>图片</th><th>规格</th><th>排产车间/工序</th><th>原排产</th><th>已完成</th><th>调产后</th>' +
        "</tr></thead><tbody data-ws-adjust-body></tbody></table></div>" +
      "</div>" +
      '<footer class="pd-modal-foot ws-adjust-foot">' +
        '<span class="ws-adjust-msg" data-ws-adjust-msg></span>' +
        '<button type="button" class="btn" data-ws-adjust-close>取消</button>' +
        '<button type="button" class="btn primary" data-ws-adjust-ok>确定</button></footer></section>';
    var modalDoc = mountBatchModal(mask);
    activeAdjustModal = mask;
    var filterInput = mask.querySelector("#wsAdjustFilter");
    var tbody = mask.querySelector("[data-ws-adjust-body]");
    var allBox = mask.querySelector(".ws-adjust-all");
    var msg = mask.querySelector("[data-ws-adjust-msg]");

    function visibleRows() {
      var q = String(filterInput.value || "").trim().toLowerCase();
      if (!q) return rows;
      return rows.filter(function (r) {
        return [r.code, r.name, r.spec, r.workshop, r.opName].join(" ").toLowerCase().indexOf(q) >= 0;
      });
    }
    function renderBody() {
      var list = visibleRows();
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="9" class="ws-adjust-empty">暂无匹配产品</td></tr>';
        allBox.checked = false;
        return;
      }
      tbody.innerHTML = list.map(function (r) {
        var val = draft[r.id] == null ? r.qty : draft[r.id];
        return '<tr data-adjust-row="' + esc(r.id) + '">' +
          '<td class="ws-adjust-ck-col"><input type="checkbox" class="ws-adjust-ck"' + (checked[r.id] ? " checked" : "") +
            ' aria-label="选择 ' + esc(r.code + " " + r.opName) + '"></td>' +
          '<td class="ws-adjust-code" title="' + esc(r.code) + '">' + esc(r.code) + "</td>" +
          '<td class="ws-adjust-name" title="' + esc(r.name) + '">' + esc(r.name) + "</td>" +
          '<td class="ws-adjust-img">' + imageHtml(r.code, r.name) + "</td>" +
          '<td title="' + esc(r.spec) + '">' + esc(r.spec) + "</td>" +
          '<td title="' + esc(r.workshop + " / " + r.opName) + '">' + esc(r.workshop + " / " + r.opName) + "</td>" +
          '<td class="ws-adjust-num">' + r.qty + "</td>" +
          '<td class="ws-adjust-num">' + r.done + "</td>" +
          '<td><input type="number" class="ws-adjust-input" min="0" step="1" value="' + esc(val) +
            '" aria-label="' + esc(r.opName) + '调产后数量"></td></tr>';
      }).join("");
      allBox.checked = list.every(function (r) { return checked[r.id]; });
    }
    function showMsg(text) {
      msg.textContent = text;
      clearTimeout(msg.__timer);
      msg.__timer = setTimeout(function () { msg.textContent = ""; }, 2200);
    }
    function confirmAdjust() {
      var list = rows.filter(function (r) { return checked[r.id]; });
      var changes = [];
      var invalid = false;
      list.forEach(function (r) {
        var raw = draft[r.id] == null || draft[r.id] === "" ? r.qty : draft[r.id];
        var val = Number(raw);
        if (!isFinite(val) || val < 0 || Math.floor(val) !== val) { invalid = true; return; }
        if (val !== r.qty) {
          changes.push({
            productKey: r.productKey, opSeq: r.opSeq, qty: val, from: r.qty,
            code: r.code, name: r.name, spec: r.spec, workshop: r.workshop, opName: r.opName,
            reason: "排产不准确"
          });
        }
      });
      if (invalid) { showMsg("请填写正确的调产数量"); return; }
      if (!changes.length) { showMsg("未修改排产数量"); return; }
      var res = window.WsSchedule.adjustOperations(it.no, changes);
      if (!res || !res.ok) { showMsg((res && res.message) || "调产失败"); return; }
      closeAdjustModal();
      document.dispatchEvent(new CustomEvent("ws-adjust-saved", { detail: { no: it.no, count: res.count } }));
    }

    renderBody();
    filterInput.addEventListener("input", renderBody);
    allBox.addEventListener("change", function () {
      visibleRows().forEach(function (r) { checked[r.id] = allBox.checked; });
      renderBody();
    });
    mask.addEventListener("input", function (event) {
      var rowEl = event.target.closest("[data-adjust-row]");
      if (rowEl && event.target.classList.contains("ws-adjust-input")) {
        draft[rowEl.getAttribute("data-adjust-row")] = event.target.value;
        msg.textContent = "";
      }
    });
    mask.addEventListener("change", function (event) {
      var rowEl = event.target.closest("[data-adjust-row]");
      if (rowEl && event.target.classList.contains("ws-adjust-ck")) {
        checked[rowEl.getAttribute("data-adjust-row")] = event.target.checked;
      }
    });
    mask.addEventListener("click", function (event) {
      if (event.target === mask || event.target.closest("[data-ws-adjust-close]")) { closeAdjustModal(); return; }
      if (event.target.closest("[data-ws-adjust-ok]")) confirmAdjust();
    });
    function onKeydown(event) {
      if (event.key === "Escape") { event.preventDefault(); closeAdjustModal(); }
    }
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    modalDoc.addEventListener("keydown", onKeydown);
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  document.addEventListener("click", function (event) {
    var toggle = event.target.closest("[data-ar-toggle]");
    if (toggle) {
      var card = toggle.closest(".ws-ar-card");
      if (card) {
        var collapsed = card.classList.toggle("collapsed");
        toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
      }
      return;
    }
    var ship = event.target.closest("[data-ws-ship]");
    if (ship) {
      event.preventDefault();
      event.stopPropagation();
      openShipmentModal({
        label: ship.getAttribute("data-ship-label") || "实际排产",
        code: ship.getAttribute("data-ship-code") || "",
        name: ship.getAttribute("data-ship-name") || "",
        spec: ship.getAttribute("data-ship-spec") || "无",
        customer: ship.getAttribute("data-ship-customer") || "—",
        op: ship.getAttribute("data-ship-op") || "",
        workshop: ship.getAttribute("data-ship-workshop") || "",
        qty: ship.getAttribute("data-ship-qty") || 0,
        no: ship.getAttribute("data-ship-no") || "",
        date: ship.getAttribute("data-ship-date") || "",
        creator: ""
      }, ship);
      return;
    }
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
  window.addEventListener("pagehide", function () { closeBatchModal(); closeAdjustModal(); closeShipmentModal(); });

  window.WorkshopProductView = {
    productsOf: productsOf,
    cardHtml: cardHtml,
    render: render,
    adjustRecordsHtml: adjustRecordsHtml,
    matches: matches,
    matchesStatus: matchesStatus,
    historyStatus: historyStatus,
    matchesHistoryStatus: matchesHistoryStatus,
    firstKey: function (it) { var p = productsOf(it)[0]; return p ? p.key : null; },
    hasKey: function (it, key) { return productsOf(it).some(function (p) { return p.key === key; }); },
    batchNo: batchNo,
    openBatchModal: openBatchModal,
    closeBatchModal: closeBatchModal,
    openAdjustModal: openAdjustModal,
    closeAdjustModal: closeAdjustModal,
    openShipmentModal: openShipmentModal,
    closeShipmentModal: closeShipmentModal,
    openProductArchive: openProductArchive
  };
})();
