/* 工序派发：产品卡片联动的基本信息与派发明细 */
(function () {
  "use strict";

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function num(v) { return Number(v || 0); }
  function sum(rows, key) { return rows.reduce(function (s, r) { return s + num(r[key]); }, 0); }
  function text(v) { return v === "" || v == null ? "—" : v; }
  function seedOf(value) {
    var str = String(value || ""), total = 0;
    for (var i = 0; i < str.length; i++) total += str.charCodeAt(i);
    return total;
  }

  /* 发货 / 收货 / 取消记录：沿用当前选中产品卡的派发数据。
     未提供的物流单号、取消原因等字段保持空态，不虚构业务记录。 */
  var state = { group: null, rows: [] };

  function currentRows(group) {
    var P = window.ProcessProductCards;
    var rows = [];
    if (!P || !group) return rows;
    group.batches.forEach(function (batch) { P.expandBatch(batch).forEach(function (r) { rows.push(r); }); });
    return rows;
  }

  function lockTitle(label) {
    return label + '<svg class="pd-col-lock" viewBox="0 0 16 16" aria-label="系统固定列" role="img">' +
      '<rect x="3.5" y="7" width="9" height="7" rx="1.5"></rect><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"></path></svg>';
  }

  function tableHtml(headers, rows, widths, emptyText) {
    var head = "<tr>" + headers.map(function (h, i) {
      return '<th' + (widths && widths[i] ? ' style="width:' + widths[i] + '"' : "") + ">" + lockTitle(h) + "</th>";
    }).join("") + "</tr>";
    var body = rows.length ? rows.map(function (cells) {
      return "<tr>" + cells.map(function (cell, ci) {
        var cls = ci > 0 && typeof cell === "number" ? ' class="pd-record-num"' : "";
        return "<td" + cls + ">" + (cell == null || cell === "" ? "—" : cell) + "</td>";
      }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="' + headers.length + '"><div class="empty pd-record-empty">' + esc(emptyText || "暂无数据") + "</div></td></tr>";
    return '<div class="twrap pd-record-table-wrap"><table class="pd-record-table"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>";
  }

  function productCode(r) {
    return '<button type="button" class="pd-product-link" data-detail-product-code="' + esc(r.code) + '" title="在新页签打开产品档案">' + esc(r.code) + "</button>";
  }

  function productName(r) {
    return esc(window.ProcessProductCards.displayName(r.name));
  }

  function rowMetrics(r) {
    var qty = num(r.qty), received = num(r.received), returned = num(r.returned), canceled = num(r.canceled);
    var returnRequired = r.returnRequired != null ? num(r.returnRequired)
      : (r.shouldReturn != null ? num(r.shouldReturn) : returned);
    var required = r.replenishRequired != null ? num(r.replenishRequired)
      : (r.needReplenish != null ? num(r.needReplenish) : returned);
    var replenished = r.replenishedQty != null ? num(r.replenishedQty)
      : (r.replenished != null ? num(r.replenished) : num(r.replenish));
    var noReplenish = r.noReplenishQty != null ? num(r.noReplenishQty)
      : (r.noReplenish != null ? num(r.noReplenish) : 0);
    var unreplenished = r.unreplenishedQty != null ? num(r.unreplenishedQty)
      : (r.unreplenished != null ? num(r.unreplenished) : Math.max(0, required - replenished - noReplenish));
    return {
      qty: qty,
      received: received,
      outstanding: Math.max(0, qty - received),
      finished: r.finished != null ? num(r.finished) : received,
      over: Math.max(0, received - qty),
      canceled: canceled,
      afterCancel: Math.max(0, qty - canceled),
      returned: returned,
      returnRequired: returnRequired,
      required: required,
      replenished: replenished,
      unreplenished: unreplenished,
      pending: r.replenishPending != null ? num(r.replenishPending) : 0,
      noReplenish: noReplenish
    };
  }

  function metricsOf(rows) {
    var total = { qty: 0, received: 0, outstanding: 0, finished: 0, over: 0, canceled: 0, afterCancel: 0,
      returned: 0, returnRequired: 0, required: 0, replenished: 0, unreplenished: 0, pending: 0, noReplenish: 0 };
    rows.forEach(function (r) {
      var m = rowMetrics(r);
      Object.keys(total).forEach(function (key) { total[key] += m[key]; });
    });
    return total;
  }

  function orderDueOf(r) {
    return String(r.name || "").indexOf("古法金圆满手镯") >= 0 ? "2026-12-30" : "2026-12-25";
  }

  function statCards(items) {
    return '<div class="stats pd-dispatch-stats pd-sync-stats">' + items.map(function (it) {
      return '<div class="stat"><b>' + esc(it[1]) + '</b><span>' + esc(it[0]) + "</span></div>";
    }).join("") + "</div>";
  }

  function dispatchTable(headers, rows, emptyText) {
    var dispatchNo = (state.rows[0] && state.rows[0].dispatchNo) || (state.group && state.group.dispatchNo) || "—";
    var head = "<tr>" + headers.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr>";
    var body = rows.length ? rows.map(function (cells, index) {
      return "<tr>" + (index === 0 ? '<td rowspan="' + rows.length + '">' + esc(dispatchNo) + "</td>" : "") +
        cells.map(function (cell) { return "<td>" + cell + "</td>"; }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="' + headers.length + '"><div class="empty pd-record-empty">' + esc(emptyText || "暂无数据") + "</div></td></tr>";
    return '<div class="twrap pd-detail-table-wrap pd-sync-table-wrap"><table class="pd-record-table pd-sync-table"><thead>' +
      head + "</thead><tbody>" + body + "</tbody></table></div>";
  }

  function receiptLink(label, value, index) {
    return '<button type="button" class="pd-qty-link" data-pd-receipt="' + esc(label) +
      '" data-pd-receipt-index="' + index + '" title="查看' + esc(label) + '">' + value + "</button>";
  }

  function renderDelivery() {
    var el = document.getElementById("pd-delivery-pane");
    if (!el) return;
    var rows = state.rows;
    var total = metricsOf(rows);
    var bodyRows = rows.map(function (r, index) {
      var m = rowMetrics(r);
      return [
        productCode(r),
        productName(r),
        window.ProcessProductCards.imageHtml(r.code, r.name),
        esc(r.spec || "无"),
        esc(r.contractor || "—"),
        m.qty,
        receiptLink("已交货", m.received, index),
        m.outstanding,
        m.over,
        esc(r.dueDate || "—"),
        esc(orderDueOf(r))
      ];
    });
    el.innerHTML = '<div class="sec">订单状态</div>' +
      statCards([["总派发数", total.qty], ["总已交货", total.received], ["总未交货", total.outstanding],
        ["总成品数", total.finished], ["总超交数", total.over]]) +
      '<div class="sec pd-detail-section">派发明细</div>' +
      dispatchTable(["派发单号", "产品编码", "产品名称", "产品图片", "规格信息", "加工商",
        "派发数", "已交货", "未交货", "超交数", "加工商预交货时间", "订单预交货时间"], bodyRows, "暂无派发明细");
  }

  function renderCancelInfo() {
    var el = document.getElementById("pd-cancel-pane");
    if (!el) return;
    var rows = state.rows;
    var total = metricsOf(rows);
    var bodyRows = rows.map(function (r) {
      var m = rowMetrics(r);
      return [
        productCode(r),
        productName(r),
        window.ProcessProductCards.imageHtml(r.code, r.name),
        esc(r.spec || "无"),
        m.qty,
        m.canceled,
        m.afterCancel,
        esc(r.contractor || "—"),
        esc(r.time || r.dispatchTime || "—")
      ];
    });
    el.innerHTML = '<div class="sec">订单状态</div>' +
      statCards([["已派发", total.qty], ["取消派发", total.canceled], ["取消后派发量", total.afterCancel]]) +
      '<div class="sec pd-detail-section">派发明细</div>' +
      dispatchTable(["派发单号", "产品编码", "产品名称", "产品图片", "规格信息",
        "派发数", "取消派发", "取消后派发量", "加工商", "派发时间"], bodyRows, "暂无派发明细");
  }

  function renderReturn() {
    var el = document.getElementById("pd-return-pane");
    if (!el) return;
    var rows = state.rows;
    var total = metricsOf(rows);
    var bodyRows = rows.map(function (r) {
      var m = rowMetrics(r);
      return [
        productCode(r),
        productName(r),
        window.ProcessProductCards.imageHtml(r.code, r.name),
        esc(r.spec || "无"),
        esc(r.contractor || "—"),
        m.qty,
        m.received,
        m.returnRequired,
        m.returned,
        m.required,
        m.replenished,
        m.unreplenished,
        m.pending
      ];
    });
    el.innerHTML = '<div class="sec">订单状态</div>' +
      statCards([["退货数", total.returned], ["总需补货数", total.required], ["总已补件数", total.replenished],
        ["总未补件数", total.unreplenished], ["总不补货", total.noReplenish]]) +
      '<div class="sec pd-detail-section">派发明细</div>' +
      dispatchTable(["派发单号", "产品编码", "产品名称", "产品图片", "规格信息", "加工商",
        "派发数", "已交货", "应退货", "退货数", "需补货数", "已补货数", "未补货数", "补货未交数"],
        bodyRows, "暂无派发明细");
  }

  /* 收货明细：按已交货 / 派发成品数生成该产品/派发批次的演示收货流水。 */
  function internalReceipts(row, qty) {
    var total = Math.max(0, Math.round(num(qty)));
    if (!total) return [];
    var first = Math.max(1, Math.round(total * 0.6));
    if (first > total) first = total;
    var second = total - first;
    var parts = [{ qty: first, idx: 0 }];
    if (second > 0) parts.push({ qty: second, idx: 1 });
    var rawDate = String(row.dispatchTime || row.createTime || row.time || "").slice(0, 10) || "2026-12-04";
    var digits = rawDate.replace(/[^\d]/g, "") || "20261204";
    var seed = seedOf(String(row.dispatchNo || "") + String(row.process || ""));
    return parts.map(function (part, i) {
      return {
        batchNo: row.dispatchNo || "—",
        time: rawDate + (i ? " 15:26:08" : " 09:48:36"),
        flow: "FH" + digits + String(1000 + (seed + i * 173) % 9000),
        creator: i ? "李四" : "张三",
        from: "加工商",
        inboundType: "加工入库",
        company: row.contractor || "—",
        receiver: i ? "王五" : "李四",
        qty: part.qty,
        net: (part.qty * 3.2).toFixed(2),
        gross: (part.qty * 3.26).toFixed(2),
        qualified: i ? "否" : "是",
        unqualifiedReason: i ? "边缘轻微划痕" : "—",
        weigh: i ? "手工称重" : "自动称重",
        note: i ? "补交" : "委外交货",
        status: i ? "部分交收" : "已交收",
        related: row.dispatchNo || "—",
        stamp: /^1/.test(String(row.code || "")) ? "足金999" : "Au750"
      };
    });
  }

  var activeReceiptModal = null;

  function closeReceiptModal() {
    if (!activeReceiptModal) return;
    var mask = activeReceiptModal;
    activeReceiptModal = null;
    window.ProcessProductCards.releaseModal(mask);
  }

  function openReceiptModal(row, label) {
    var P = window.ProcessProductCards;
    if (!P || !row) return;
    closeReceiptModal();
    var old = document.getElementById("pd-receipt-modal");
    if (old) P.releaseModal(old);
    var metrics = rowMetrics(row);
    var totalQty = label === "派发成品数" ? metrics.finished : metrics.received;
    var recs = internalReceipts(row, totalQty);
    var name = P.displayName(row.name);
    var heads = [
      ["批次号", 140], ["创建时间", 140], ["收货流水", 150], ["创建人", 72], ["来货对象", 90],
      ["入库类型", 90], ["公司名称", 190], ["交收人员", 80], ["数量/件", 76], ["净重/克", 80],
      ["总重/克", 80], ["是否合格", 76], ["不合格原因", 120], ["称重方式", 90], ["备注", 100],
      ["单据状态", 86], ["关联单号", 140], ["字印内容", 90], ["操作", 180]
    ];
    var headHtml = "<tr>" + heads.map(function (h) {
      return '<th style="width:' + h[1] + 'px">' + esc(h[0]) + "</th>";
    }).join("") + "</tr>";
    var rowsHtml = recs.length ? recs.map(function (s, ri) {
      var tone = s.status === "已交收" ? "pd-status-green" : "pd-status-blue";
      return "<tr><td>" + esc(s.batchNo) + "</td><td>" + esc(s.time) + "</td><td>" + esc(s.flow) +
        "</td><td>" + esc(s.creator) + "</td><td>" + esc(s.from) + "</td><td>" + esc(s.inboundType) +
        "</td><td>" + esc(s.company) + "</td><td>" + esc(s.receiver) + "</td><td>" + s.qty +
        "</td><td>" + s.net + "</td><td>" + s.gross + "</td><td>" + esc(s.qualified) +
        "</td><td>" + esc(s.unqualifiedReason) + "</td><td>" + esc(s.weigh) + "</td><td>" + esc(s.note) +
        '</td><td><span class="pd-status ' + tone + '">' + esc(s.status) + "</span></td><td>" + esc(s.related) +
        "</td><td>" + esc(s.stamp) + '</td><td class="pd-receipt-acts">' +
        '<button type="button" class="btn" data-pd-rcpt-preview="图片" data-pd-rcpt-row="' + ri + '">图片</button>' +
        '<button type="button" class="btn" data-pd-rcpt-preview="视频" data-pd-rcpt-row="' + ri + '">视频</button>' +
        '<button type="button" class="btn" data-pd-rcpt-preview="详情" data-pd-rcpt-row="' + ri + '">详情</button>' +
        "</td></tr>";
    }).join("") : '<tr><td colspan="19"><div class="pd-receipt-empty">暂无收货记录</div></td></tr>';

    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "pd-receipt-modal";
    mask.innerHTML = '<section class="pd-modal pd-receipt-modal" role="dialog" aria-modal="true" aria-labelledby="pd-receipt-title">' +
      '<header class="pd-modal-head"><h3 id="pd-receipt-title">' + esc(label || "已交货") + "</h3>" +
      '<button type="button" class="pd-modal-close" data-pd-receipt-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body">' +
        '<div class="pd-receipt-sec"><span class="pd-receipt-sec-title">收货明细</span>' +
          '<span class="pd-receipt-sub">共 1 个产品 · 累计收货 ' + totalQty + " 件</span></div>" +
        '<div class="pd-receipt-block">' +
          '<div class="pd-receipt-prod">' +
            '<span class="pd-receipt-thumb">' + P.imageHtml(row.code, name) + "</span>" +
            '<div class="pd-receipt-prod-main">' +
              "<div><i>产品编码</i><b>" + esc(row.code || "—") + "</b></div>" +
              "<div><i>产品名称</i><b>" + esc(name || "—") + "</b></div>" +
              "<div><i>产品规格</i><b>" + esc(row.spec || "无") + "</b></div>" +
            "</div>" +
            '<div class="pd-receipt-prod-side"><i>累计收货</i><b>' + totalQty + "</b><em>/ " + Math.max(0, Math.round(num(row.qty))) + " 件</em></div>" +
          "</div>" +
          '<div class="pd-receipt-table-wrap"><table class="pd-receipt-table"><thead>' + headHtml +
            "</thead><tbody>" + rowsHtml + "</tbody></table></div>" +
        "</div>" +
        '<div class="pd-receipt-preview" data-pd-rcpt-preview-panel hidden></div>' +
      "</div>" +
      '<footer class="pd-modal-foot"><button type="button" class="btn" data-pd-receipt-close>关闭</button></footer>' +
      "</section>";
    var modalDoc = P.mountModal(mask);
    activeReceiptModal = mask;
    var previewPanel = mask.querySelector("[data-pd-rcpt-preview-panel]");

    function closePreview() { previewPanel.hidden = true; previewPanel.innerHTML = ""; }
    function showPreview(kind, rec) {
      var content = "";
      if (kind === "详情") {
        content = '<div class="pd-receipt-preview-fields">' +
          '<div><i>批次号</i><b>' + esc(rec.batchNo) + "</b></div>" +
          '<div><i>收货流水</i><b>' + esc(rec.flow) + "</b></div>" +
          '<div><i>产品编码</i><b>' + esc(row.code || "—") + "</b></div>" +
          '<div><i>产品名称</i><b>' + esc(name || "—") + "</b></div>" +
          '<div><i>产品规格</i><b>' + esc(row.spec || "无") + "</b></div>" +
          '<div><i>数量/件</i><b>' + rec.qty + "</b></div>" +
          '<div><i>来货对象</i><b>' + esc(rec.from) + "</b></div>" +
          '<div><i>公司名称</i><b>' + esc(rec.company) + "</b></div>" +
          '<div><i>交收人员</i><b>' + esc(rec.receiver) + "</b></div>" +
          '<div><i>创建人</i><b>' + esc(rec.creator) + "</b></div>" +
          '<div><i>创建时间</i><b>' + esc(rec.time) + "</b></div>" +
          '<div><i>单据状态</i><b>' + esc(rec.status) + "</b></div>" +
          '<div><i>关联单号</i><b>' + esc(rec.related) + "</b></div>" +
          '<div><i>字印内容</i><b>' + esc(rec.stamp) + "</b></div>" +
          "</div>";
      } else if (kind === "图片") {
        content = '<div class="pd-receipt-preview-stage">' + P.imageHtml(row.code, name) + "</div>";
      } else {
        content = '<div class="pd-receipt-preview-stage"><span>视频预览（原型演示）</span></div>';
      }
      previewPanel.innerHTML = '<div class="pd-receipt-preview-card" role="dialog" aria-modal="true" aria-label="' + esc(kind) + '预览">' +
        '<div class="pd-receipt-preview-head"><b>' + (kind === "详情" ? "收货详情" : esc(kind) + "预览") + "</b>" +
        '<button type="button" class="pd-modal-close" data-pd-rcpt-preview-close aria-label="关闭">×</button></div>' +
        '<div class="pd-receipt-preview-body">' + content + "</div></div>";
      previewPanel.hidden = false;
    }

    function close() {
      closeReceiptModal();
      modalDoc.removeEventListener("keydown", onKeydown);
    }
    function onKeydown(event) {
      if (event.key !== "Escape") return;
      if (!previewPanel.hidden) { closePreview(); return; }
      event.preventDefault();
      close();
    }
    mask.addEventListener("click", function (event) {
      if (event.target === mask || event.target.closest("[data-pd-receipt-close]")) { close(); return; }
      if (event.target.closest("[data-pd-rcpt-preview-close]") || event.target === previewPanel) { closePreview(); return; }
      var prev = event.target.closest("[data-pd-rcpt-preview]");
      if (prev) showPreview(prev.getAttribute("data-pd-rcpt-preview"), recs[Number(prev.getAttribute("data-pd-rcpt-row"))]);
    });
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    modalDoc.addEventListener("keydown", onKeydown);
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  function renderRecordTabs(group) {
    state.group = group;
    state.rows = currentRows(group);
    renderDelivery();
    renderCancelInfo();
    renderReturn();
  }

  function openCancelDispatchModal() {
    var P = window.ProcessProductCards;
    if (!P || !state.group || !state.rows.length) {
      recordTip("请先在左侧选择产品卡片");
      return;
    }
    if (!P.mountModal || !P.applyCancel) return;
    var old = document.getElementById("pd-cancel-dispatch-modal");
    if (old) old.remove();
    var rows = state.rows.map(function (r, index) {
      var metrics = rowMetrics(r);
      var cancelable = Math.max(0, metrics.qty - metrics.received - metrics.canceled);
      return { index: index, row: r, qty: metrics.qty, received: metrics.received, cancelable: cancelable };
    });
    var productCount = new Set(rows.map(function (x) { return x.row.code + "||" + P.displayName(x.row.name); })).size;
    var specCount = new Set(rows.map(function (x) { return String(x.row.spec || "无"); })).size;
    var totalQty = rows.reduce(function (s, x) { return s + x.qty; }, 0);
    var totalReceived = rows.reduce(function (s, x) { return s + x.received; }, 0);
    var totalCancelable = rows.reduce(function (s, x) { return s + x.cancelable; }, 0);
    var reasons = ["客户取消", "订单变更", "交期延误", "加工异常", "其他"];
    var reasonOptions = '<option value="">请选择</option>' + reasons.map(function (r) {
      return '<option value="' + esc(r) + '">' + esc(r) + "</option>";
    }).join("");
    var bodyRows = rows.map(function (item) {
      var r = item.row;
      var productName = (r.code || "") + P.displayName(r.name);
      return '<tr data-cancel-index="' + item.index + '">' +
        '<td class="pd-cancel-seq">' + (item.index + 1) + "</td>" +
        '<td><div class="pd-cancel-process"><b>' + esc(r.process || "—") + '</b><span>派发数: ' + item.qty + "</span></div></td>" +
        '<td><span class="pd-cancel-product" title="' + esc(productName) + '"><span class="pd-cancel-product-name">' + esc(productName) + "</span>" +
          P.imageHtml(r.code, P.displayName(r.name), "pd-cancel-thumb") + "</span></td>" +
        '<td><span class="pd-cancel-spec">' + esc(r.spec || "无") + "</span></td>" +
        '<td class="pd-cancel-num">' + item.qty + "</td>" +
        '<td class="pd-cancel-num pd-cancel-received">' + item.received + "</td>" +
        '<td class="pd-cancel-num">' + item.cancelable + "</td>" +
        '<td><input type="number" class="pd-cancel-qty" min="0" max="' + item.cancelable + '" step="1" placeholder="请输入"' +
          (item.cancelable > 0 ? "" : " disabled") + "></td>" +
        '<td><select class="pd-cancel-reason" aria-label="取消原因">' + reasonOptions + "</select></td>" +
        '<td><input type="text" class="pd-cancel-remark" placeholder="" aria-label="备注"></td>' +
        "</tr>";
    }).join("");
    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "pd-cancel-dispatch-modal";
    mask.innerHTML = '<section class="pd-modal pd-cancel-modal" role="dialog" aria-modal="true" aria-labelledby="pd-cancel-title">' +
      '<header class="pd-modal-head"><h3 id="pd-cancel-title">派发取消</h3>' +
      '<button type="button" class="pd-modal-close" data-pd-cancel-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body">' +
        '<div class="pd-cancel-toolbar"><button type="button" class="btn" data-pd-cancel-all>全部取消</button></div>' +
        '<div class="pd-cancel-table-wrap"><table class="pd-cancel-table"><thead><tr>' +
          "<th>序号</th><th>工序</th><th>产品名称</th><th>规格信息</th><th>已派发数</th><th>已交货</th>" +
          "<th>可取消数量</th><th>取消数量</th><th>取消原因</th><th>备注</th>" +
        "</tr></thead><tbody>" + bodyRows +
          '<tr class="pd-cancel-total"><td colspan="2">合计</td>' +
            '<td data-total-product>' + productCount + '</td>' +
            '<td data-total-spec>' + specCount + '</td>' +
            '<td data-total-qty>' + totalQty + '</td>' +
            '<td data-total-received>' + totalReceived + '</td>' +
            '<td data-total-cancelable>' + totalCancelable + '</td>' +
            '<td data-total-cancel>0</td>' +
            '<td colspan="2"></td>' +
          "</tr>" +
        "</tbody></table></div>" +
        '<div class="pd-cancel-tip" data-pd-cancel-tip></div>' +
      "</div>" +
      '<footer class="pd-modal-foot pd-cancel-foot">' +
        '<button type="button" class="btn" data-pd-cancel-close>取消</button>' +
        '<button type="button" class="btn primary" data-pd-cancel-confirm>确认</button>' +
      "</footer></section>";
    var modalDoc = P.mountModal(mask);
    var tbody = mask.querySelector(".pd-cancel-table tbody");
    var tip = mask.querySelector("[data-pd-cancel-tip]");
    function setTip(text) { tip.textContent = text || ""; }
    function updateTotals() {
      var total = 0;
      rows.forEach(function (item) {
        var tr = tbody.querySelector('[data-cancel-index="' + item.index + '"]');
        var input = tr && tr.querySelector(".pd-cancel-qty");
        var value = input ? Math.floor(Number(input.value || 0)) : 0;
        if (!isFinite(value) || value < 0) value = 0;
        total += value;
      });
      var totalEl = mask.querySelector("[data-total-cancel]");
      if (totalEl) totalEl.textContent = String(total);
    }
    function close() {
      modalDoc.removeEventListener("keydown", onKeydown);
      P.releaseModal(mask);
    }
    function onKeydown(event) {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    }
    mask.addEventListener("click", function (event) {
      if (event.target === mask || event.target.closest("[data-pd-cancel-close]")) { close(); return; }
      if (event.target.closest("[data-pd-cancel-all]")) {
        rows.forEach(function (item) {
          if (!(item.cancelable > 0)) return;
          var tr = tbody.querySelector('[data-cancel-index="' + item.index + '"]');
          var input = tr && tr.querySelector(".pd-cancel-qty");
          if (input) input.value = String(item.cancelable);
        });
        updateTotals();
        setTip("");
        return;
      }
      if (event.target.closest("[data-pd-cancel-confirm]")) {
        var entries = [];
        var missingReason = false;
        var total = 0;
        rows.forEach(function (item) {
          var tr = tbody.querySelector('[data-cancel-index="' + item.index + '"]');
          if (!tr) return;
          var input = tr.querySelector(".pd-cancel-qty");
          var value = Math.floor(Number((input && input.value) || 0));
          if (!isFinite(value) || value <= 0) return;
          value = Math.min(value, item.cancelable);
          var reasonEl = tr.querySelector(".pd-cancel-reason");
          var remarkEl = tr.querySelector(".pd-cancel-remark");
          var reason = reasonEl ? reasonEl.value : "";
          if (!reason) { missingReason = true; return; }
          entries.push({
            dispatchNo: item.row.dispatchNo, scheduleNo: item.row.scheduleNo,
            qty: value, reason: reason, remark: remarkEl ? String(remarkEl.value || "").trim() : ""
          });
          total += value;
        });
        if (missingReason) { setTip("请输入取消数量后选择取消原因"); return; }
        if (!entries.length) { setTip("请输入取消数量"); return; }
        var changed = P.applyCancel(entries);
        if (!changed) { setTip("未找到可取消的派发任务"); return; }
        close();
        render(state.group);
        recordTip("已取消派发 " + total + " 件");
      }
    });
    mask.addEventListener("input", function (event) {
      if (event.target.classList.contains("pd-cancel-qty")) {
        var tr = event.target.closest("[data-cancel-index]");
        var item = tr ? rows[Number(tr.getAttribute("data-cancel-index"))] : null;
        var raw = event.target.value;
        if (item && raw !== "") {
          var value = Math.floor(Number(raw));
          if (!isFinite(value) || value < 0) value = 0;
          if (value > item.cancelable) value = item.cancelable;
          if (String(value) !== String(raw)) event.target.value = String(value);
        }
        updateTotals();
        setTip("");
      }
    });
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    modalDoc.addEventListener("keydown", onKeydown);
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  /* 退货处理：与生产订单 ReturnHandleModal.vue 保持相同交互与字段口径，数据取自当前工序派发分组。 */
  var RETURN_REASONS = ["扣不灵", "已交完", "其他"];

  function returnRecordDraft() {
    return {
      reason: "",
      returnQty: "",
      needReplenish: "",
      noReplenish: "",
      receivedReplenish: 0,
      returnedQty: 0
    };
  }

  function returnRowCount(record) {
    return (Number(record.needReplenish) || 0) + (Number(record.noReplenish) || 0);
  }

  function openReturnModal() {
    var P = window.ProcessProductCards;
    if (!P || !state.group || !state.rows.length) {
      recordTip("请先在左侧选择产品卡片");
      return;
    }
    if (!P.mountModal || !P.applyReturn) return;
    var old = document.getElementById("pd-return-modal");
    if (old) old.remove();
    var rows = state.rows;
    var products = rows.map(function (r, index) {
      var source = Array.isArray(r.returnRecords) ? r.returnRecords : [];
      var records = source.map(returnRecordDraft);
      if (!records.length) records.push(returnRecordDraft(null));
      return { index: index, row: r, records: records };
    });
    var dispatchNos = state.group.dispatchNos && state.group.dispatchNos.length
      ? state.group.dispatchNos.join("、")
      : ((rows[0] && rows[0].dispatchNo) || "—");
    var dueList = [];
    rows.forEach(function (r) {
      if (r.dueDate && dueList.indexOf(r.dueDate) < 0) dueList.push(r.dueDate);
    });
    var dueText = dueList.length ? dueList.join("、") : "—";

    function tableHtml() {
      var heads = ["派发单号", "产品编码", "产品名称", "产品图片", "规格信息", "加工商", "已交货",
        "退货原因", "应退数量", "需补货", "不补货", "已收补货", "已退数量", "操作"];
      var head = "<tr>" + heads.map(function (h, index) {
        return "<th" + (index >= 7 ? ' class="pd-return-cell"' : "") + ">" + esc(h) + "</th>";
      }).join("") + "</tr>";
      var base = '<tr class="pd-return-base-row"><td colspan="14">' +
        '<span class="pd-return-base-title">基础信息</span>' +
        '<span><i>派发单号</i><b>' + esc(dispatchNos) + "</b></span>" +
        '<span><i>加工商</i><b>' + esc(state.group.contractor || "—") + "</b></span>" +
        '<span><i>预交货时间</i><b>' + esc(dueText) + "</b></span>" +
        "</td></tr>";
      var bodies = products.map(function (product, pi) {
        var r = product.row;
        var m = rowMetrics(r);
        var productCells = '<td rowspan="' + product.records.length + '" title="' + esc(r.dispatchNo || "") + '">' + esc(r.dispatchNo || "—") + "</td>" +
          '<td rowspan="' + product.records.length + '">' + productCode(r) + "</td>" +
          '<td rowspan="' + product.records.length + '" title="' + esc(P.displayName(r.name)) + '">' + productName(r) + "</td>" +
          '<td class="order-img" rowspan="' + product.records.length + '">' + P.imageHtml(r.code, P.displayName(r.name)) + "</td>" +
          '<td rowspan="' + product.records.length + '">' + esc(r.spec || "无") + "</td>" +
          '<td rowspan="' + product.records.length + '" title="' + esc(r.contractor || "") + '">' + esc(r.contractor || "—") + "</td>" +
          '<td class="pd-return-cell" rowspan="' + product.records.length + '">' + m.received + "</td>";
        var recordRows = product.records.map(function (record, ri) {
          var options = '<option value="">请选择</option>' + RETURN_REASONS.map(function (reason) {
            return '<option value="' + esc(reason) + '"' + (record.reason === reason ? " selected" : "") + ">" + esc(reason) + "</option>";
          }).join("");
          return '<tr data-pd-return-record="1" data-pd-product-index="' + pi + '" data-pd-record-index="' + ri + '">' +
            (ri === 0 ? productCells : "") +
            '<td class="pd-return-cell"><span class="pd-return-required-field"><span class="pd-return-star">*</span>' +
              '<select class="pd-return-reason" data-pd-return-field="reason" aria-label="退货原因">' + options + "</select></span></td>" +
            '<td class="pd-return-cell"><span class="pd-return-required-field"><span class="pd-return-star">*</span>' +
              '<input type="text" class="pd-return-input" inputmode="numeric" placeholder="请输入" data-pd-return-field="returnQty" aria-label="应退数量" value="' + esc(record.returnQty) + '"></span></td>' +
            '<td class="pd-return-cell"><input type="text" class="pd-return-input" inputmode="numeric" placeholder="请输入" data-pd-return-field="needReplenish" aria-label="需补货" value="' + esc(record.needReplenish) + '"></td>' +
            '<td class="pd-return-cell"><input type="text" class="pd-return-input" inputmode="numeric" placeholder="请输入" data-pd-return-field="noReplenish" aria-label="不补货" value="' + esc(record.noReplenish) + '"></td>' +
            '<td class="pd-return-cell pd-return-count">' + (Number(record.receivedReplenish) || 0) + "</td>" +
            '<td class="pd-return-cell pd-return-count" data-pd-return-count>' + returnRowCount(record) + "</td>" +
            '<td class="pd-return-cell"><button type="button" class="pd-return-del" data-pd-return-del="' + pi + ":" + ri + '" aria-label="删除退货行" title="删除">' +
              '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 4.4h9.6M6.2 4.4V2.9h3.6v1.5M4.4 4.4l.5 8.2h6.2l.5-8.2M6.6 6.8v3.5M9.4 6.8v3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            "</button></td></tr>";
        }).join("");
        var addRow = '<tr class="pd-return-add-row"><td colspan="14"><button type="button" class="pd-return-add" data-pd-return-add="' + pi + '"><span>＋</span>添加</button></td></tr>';
        return "<tbody>" + recordRows + addRow + "</tbody>";
      }).join("");
      return '<table class="pd-return-table"><thead>' + base + head + "</thead>" + bodies + "</table>";
    }

    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "pd-return-modal";
    mask.innerHTML = '<section class="pd-modal pd-return-modal" role="dialog" aria-modal="true" aria-labelledby="pd-return-title">' +
      '<header class="pd-modal-head"><h3 id="pd-return-title">退货处理</h3>' +
      '<button type="button" class="pd-modal-close" data-pd-return-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body"><div class="pd-return-wrap">' + tableHtml() + "</div></div>" +
      '<footer class="pd-modal-foot"><button type="button" class="btn" data-pd-return-close>取消</button>' +
      '<button type="button" class="btn primary" data-pd-return-confirm>确定</button></footer></section>';
    var modalDoc = P.mountModal(mask);
    var wrap = mask.querySelector(".pd-return-wrap");

    function rerender() { wrap.innerHTML = tableHtml(); }
    function close() {
      modalDoc.removeEventListener("keydown", onKeydown);
      P.releaseModal(mask);
    }
    function onKeydown(event) {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    }
    function syncField(event) {
      var field = event.target.getAttribute && event.target.getAttribute("data-pd-return-field");
      if (!field) return;
      var tr = event.target.closest("[data-pd-return-record]");
      if (!tr) return;
      var product = products[Number(tr.getAttribute("data-pd-product-index"))];
      var record = product && product.records[Number(tr.getAttribute("data-pd-record-index"))];
      if (!record) return;
      var value = String(event.target.value || "");
      if (field !== "reason") {
        value = value.replace(/[^\d]/g, "");
        if (event.target.value !== value) event.target.value = value;
      }
      record[field] = value;
      var counter = tr.querySelector("[data-pd-return-count]");
      if (counter) counter.textContent = String(returnRowCount(record));
    }
    function submitReturn() {
      var items = [];
      for (var pi = 0; pi < products.length; pi++) {
        var product = products[pi];
        var outRows = [];
        for (var ri = 0; ri < product.records.length; ri++) {
          var rec = product.records[ri];
          var reason = String(rec.reason || "").trim();
          var returnQty = Number(rec.returnQty) || 0;
          var need = Number(rec.needReplenish) || 0;
          var no = Number(rec.noReplenish) || 0;
          if (!reason && !returnQty && !need && !no) continue;
          if (!reason) { recordTip("请选择 " + product.row.code + " 的退货原因"); return; }
          if (returnQty <= 0) { recordTip(product.row.code + " 的应退数量必须大于 0"); return; }
          if (need + no > returnQty) { recordTip(product.row.code + " 的需补货与不补货数量之和不能超过应退数量"); return; }
          outRows.push({
            reason: reason,
            needReplenish: need,
            noReplenish: no,
            receivedReplenish: Number(rec.receivedReplenish) || 0,
            returnedQty: returnQty
          });
        }
        if (outRows.length) {
          items.push({
            dispatchNo: product.row.dispatchNo,
            scheduleNo: product.row.scheduleNo,
            code: product.row.code,
            spec: product.row.spec,
            rows: outRows
          });
        }
      }
      if (!items.length) { recordTip("请填写退货数量"); return; }
      var changed = P.applyReturn(items);
      if (!changed) { recordTip("未找到可退货的派发任务"); return; }
      close();
      render(state.group);
      recordTip("退货处理已提交");
    }
    mask.addEventListener("click", function (event) {
      var codeLink = event.target.closest("[data-detail-product-code]");
      if (codeLink) {
        P.openProductArchive(codeLink.getAttribute("data-detail-product-code"));
        return;
      }
      if (event.target === mask || event.target.closest("[data-pd-return-close]")) { close(); return; }
      var addBtn = event.target.closest("[data-pd-return-add]");
      if (addBtn) {
        var addIndex = Number(addBtn.getAttribute("data-pd-return-add"));
        if (products[addIndex]) {
          products[addIndex].records.push(returnRecordDraft(null));
          rerender();
        }
        return;
      }
      var delBtn = event.target.closest("[data-pd-return-del]");
      if (delBtn) {
        var parts = String(delBtn.getAttribute("data-pd-return-del")).split(":");
        var pIndex = Number(parts[0]);
        var rIndex = Number(parts[1]);
        var prod = products[pIndex];
        if (prod) {
          if (prod.records.length <= 1) prod.records.splice(0, 1, returnRecordDraft(null));
          else prod.records.splice(rIndex, 1);
          rerender();
        }
        return;
      }
      if (event.target.closest("[data-pd-return-confirm]")) submitReturn();
    });
    mask.addEventListener("input", syncField);
    mask.addEventListener("change", syncField);
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    modalDoc.addEventListener("keydown", onKeydown);
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  function recordTip(message) {
    var tip = document.getElementById("pd-record-toast");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "pd-record-toast";
      tip.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:9999;padding:8px 16px;border-radius:4px;background:rgba(17,24,39,.86);color:#fff;font-size:13px;pointer-events:none;opacity:0;transition:opacity .18s";
      document.body.appendChild(tip);
    }
    tip.textContent = message;
    tip.style.opacity = "1";
    clearTimeout(tip._timer);
    tip._timer = setTimeout(function () { tip.style.opacity = "0"; }, 1800);
  }

  function recordClick(event) {
    var productLink = event.target.closest("[data-detail-product-code]");
    if (productLink) {
      window.ProcessProductCards.openProductArchive(productLink.getAttribute("data-detail-product-code"));
      return;
    }
    var receiptBtn = event.target.closest("[data-pd-receipt]");
    if (receiptBtn) {
      var row = state.rows[Number(receiptBtn.getAttribute("data-pd-receipt-index"))];
      if (row) openReceiptModal(row, receiptBtn.getAttribute("data-pd-receipt"));
      return;
    }
    if (event.target.closest("[data-pd-export]")) {
      recordTip("已导出当前页签（原型演示）");
      return;
    }
  }

  function infoItem(label, value, tone, raw) {
    return '<div><label>' + esc(label) + '</label><b' + (tone ? ' class="pd-info-' + tone + '"' : "") + '>' + (raw ? value : esc(text(value))) + "</b></div>";
  }

  function render(group) {
    var P = window.ProcessProductCards;
    var container = document.getElementById("pd-basic-pane");
    if (!P || !container || !group) return;
    var rows = [];
    group.batches.forEach(function (batch) { P.expandBatch(batch).forEach(function (r) { rows.push(r); }); });
    var qty = sum(rows, "qty"), received = sum(rows, "received");
    var outstanding = qty - received, returned = sum(rows, "returned");
    var replenish = sum(rows, "replenish"), canceled = sum(rows, "canceled");
    var dispatchNos = group.dispatchNos;
    var status = group.audit;
    var delivery = outstanding === 0 && qty > 0 ? "已交清" : received > 0 ? "部分交货" : "未交货";
    var dueDates = [];
    rows.forEach(function (r) {
      if (r.dueDate && dueDates.indexOf(r.dueDate) < 0) dueDates.push(r.dueDate);
    });
    dueDates.sort();
    var dueSummary = dueDates.length > 1 ? dueDates[0] + " 至 " + dueDates[dueDates.length - 1] : dueDates[0];
    var productLink = '<button type="button" class="pd-product-link pd-info-product-link" data-detail-product-code="' + esc(group.code) + '" title="在新页签打开产品档案">' + esc(group.code) + "</button>";
    var html = '<div class="sec">派发信息</div><div class="info pd-dispatch-info">' +
      infoItem("产品编码", productLink, "", true) +
      infoItem("产品名称", group.name) +
      infoItem("加工商", group.contractor) +
      infoItem("审核状态", status, status === "已审核" ? "green" : status === "不通过" ? "red" : "blue") +
      infoItem("交货状态", delivery, "black") +
      infoItem("派发人", group.person) +
      infoItem("派发日期", group.time) +
      infoItem("预交时间", dueSummary) +
      infoItem("规格数", group.specs.length + " 个") +
      infoItem("派发批次号", dispatchNos.map(function (no) {
        return '<button type="button" class="pd-batch-link" data-detail-dispatch="' + esc(no) + '" title="查看 ' + esc(no) + ' 的全部派发明细">' + esc(no) + "</button>";
      }).join("、"), "", true) +
      infoItem("创建人", rows[0] && rows[0].creator) +
      infoItem("创建时间", rows[0] && rows[0].createTime) +
      infoItem("更新人", rows[0] && rows[0].updater) +
      infoItem("更新时间", rows[0] && rows[0].updateTime) +
      "</div>" +
      '<div class="stats pd-dispatch-stats">' +
      [["派发数", qty], ["已交货", received], ["未交货", outstanding], ["退货数", returned], ["补货数", replenish], ["取消数", canceled]]
        .map(function (x) { return '<div class="stat"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("") +
      "</div>" +
      '<div class="sec pd-detail-section">派发明细<span class="subacts"><button type="button" class="btn primary sm" data-pd-fullscreen>全屏预览</button></span></div>' +
      '<div class="pd-detail-note">按派发批次、规格与派发工序展示当前加工商任务；同一派发批次可包含多个产品，点击批次号可查看整批派发明细。</div>' +
      '<div class="twrap pd-detail-table-wrap"><table class="pd-detail-table"><thead><tr>' +
      ["序号", "产品编码", "产品名称", "产品图片", "派发批次号", "规格", "加工商", "生产要求", "派发工序", "工序号", "派发数", "已交货", "未交货", "退货数", "补货数", "取消数", "预交时间"]
        .map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + rows.map(function (r, i) {
        var left = num(r.qty) - num(r.received);
        return "<tr>" +
          "<td>" + (i + 1) + "</td>" +
          '<td><button type="button" class="pd-product-link" data-detail-product-code="' + esc(r.code) + '" title="在新页签打开产品档案">' + esc(r.code) + "</button></td>" +
          "<td>" + esc(P.displayName(r.name)) + "</td>" +
          '<td class="pd-detail-image-cell">' + P.imageHtml(r.code, P.displayName(r.name)) + "</td>" +
          "<td>" + esc(r.dispatchNo) + "</td><td>" + esc(r.spec) + "</td><td>" + esc(r.contractor) + "</td>" +
          "<td>" + esc(text(r.requirement)) + "</td><td>" + esc(r.process) + "</td><td>" + esc(r.processSeq) + "</td>" +
          '<td class="pd-num pd-qty-cell">' + num(r.qty) + '</td><td class="pd-num pd-received-cell">' + num(r.received) + '</td><td class="pd-num pd-outstanding">' + left + "</td>" +
          '<td class="pd-num">' + num(r.returned) + '</td><td class="pd-num">' + num(r.replenish) + '</td><td class="pd-num">' + num(r.canceled) + "</td>" +
          "<td>" + esc(r.dueDate) + "</td></tr>";
      }).join("") + "</tbody></table></div>";

    container.innerHTML = html;
    renderRecordTabs(group);
    var returnBtn = document.querySelector("[data-open-return-handle]");
    if (returnBtn) returnBtn.style.display = group.audit === "已审核" ? "" : "none";
    var scrollBody = container.closest(".pd-detail-body");
    if (scrollBody) { scrollBody.scrollTop = 0; scrollBody.scrollLeft = 0; }
    var full = container.querySelector("[data-pd-fullscreen]");
    if (full) full.onclick = function () { preview(rows, group); };
  }

  function preview(rows, group) {
    var old = document.getElementById("pd-detail-preview");
    if (old) old.remove();
    var mask = document.createElement("div");
    mask.id = "pd-detail-preview";
    mask.className = "pd-modal-mask";
    mask.innerHTML = '<section class="pd-modal pd-preview-modal" role="dialog" aria-modal="true" aria-labelledby="pd-preview-title">' +
      '<header class="pd-modal-head"><div><h3 id="pd-preview-title">派发明细 · 全屏预览</h3><p>' + esc(group.code + " " + group.name) + "</p></div>" +
      '<button type="button" class="pd-modal-close" data-pd-preview-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body"><div class="pd-table-wrap"><table class="pd-batch-table pd-preview-table"><thead><tr>' +
      ["产品编码", "产品名称", "产品图片", "派发批次号", "规格", "加工商", "派发数", "已交货", "未交货", "退货数", "补货数", "取消数", "预交时间"]
        .map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return '<tr><td><button type="button" class="pd-product-link" data-preview-product-code="' + esc(r.code) + '">' + esc(r.code) + "</button></td>" +
          "<td>" + esc(window.ProcessProductCards.displayName(r.name)) + "</td>" +
          "<td>" + window.ProcessProductCards.imageHtml(r.code, r.name) + "</td><td>" + esc(r.dispatchNo) +
          "</td><td>" + esc(r.spec) + "</td><td>" + esc(r.contractor) +
          '</td><td class="pd-num pd-qty-cell">' + num(r.qty) + '</td><td class="pd-num pd-received-cell">' + num(r.received) + '</td><td class="pd-num">' + (num(r.qty) - num(r.received)) +
          '</td><td class="pd-num">' + num(r.returned) + '</td><td class="pd-num">' + num(r.replenish) + '</td><td class="pd-num">' + num(r.canceled) + "</td><td>" + esc(r.dueDate) + "</td></tr>";
      }).join("") + "</tbody></table></div></div>" +
      '<footer class="pd-modal-foot"><button type="button" class="btn primary" data-pd-preview-close>关闭</button></footer></section>';
    var modalDoc = window.ProcessProductCards.mountModal(mask);
    function close() {
      window.ProcessProductCards.releaseModal(mask);
      modalDoc.removeEventListener("keydown", key);
    }
    function key(e) { if (e.key === "Escape") close(); }
    mask.addEventListener("click", function (e) {
      var productLink = e.target.closest("[data-preview-product-code]");
      if (productLink) {
        window.ProcessProductCards.openProductArchive(productLink.getAttribute("data-preview-product-code"));
        return;
      }
      if (e.target === mask || e.target.closest("[data-pd-preview-close]")) close();
    });
    modalDoc.addEventListener("keydown", key);
    mask.querySelector(".pd-modal-close").focus();
  }

  document.addEventListener("process-product-select", function (e) { render(e.detail); });
  function init() {
    if (!window.ProcessProductCards) return;
    var cancelBtn = document.querySelector("[data-open-cancel-dispatch]");
    if (cancelBtn) cancelBtn.addEventListener("click", openCancelDispatchModal);
    var returnBtn = document.querySelector("[data-open-return-handle]");
    if (returnBtn) returnBtn.addEventListener("click", openReturnModal);
    var container = document.getElementById("pd-basic-pane");
    if (container) {
      container.addEventListener("click", function (event) {
        var productLink = event.target.closest("[data-detail-product-code]");
        if (productLink) {
          window.ProcessProductCards.openProductArchive(productLink.getAttribute("data-detail-product-code"));
          return;
        }
        var link = event.target.closest("[data-detail-dispatch]");
        if (!link) return;
        window.ProcessProductCards.openBatchModal(link.getAttribute("data-detail-dispatch"), link);
      });
    }
    ["pd-delivery-pane", "pd-cancel-pane", "pd-return-pane"].forEach(function (id) {
      var pane = document.getElementById(id);
      if (pane) pane.addEventListener("click", recordClick);
    });
    var P = window.ProcessProductCards;
    var index = P.getSelectedIndex ? P.getSelectedIndex() : 0;
    var group = P.groups[index] || P.groups[0];
    if (group) render(group);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
