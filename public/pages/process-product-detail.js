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

  function statsHtml(items) {
    return '<div class="stats pd-record-stats">' + items.map(function (it) {
      return '<div class="stat"><b>' + esc(it[1]) + '</b><span>' + esc(it[0]) + "</span></div>";
    }).join("") + "</div>";
  }

  function columnSettings() {
    return '<div class="pd-record-tools"><button type="button" class="pd-custom-cols" data-pd-custom-cols aria-label="自定义列">' +
      '<span aria-hidden="true">⚙</span> 自定义列</button></div>';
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
      required: required,
      replenished: replenished,
      unreplenished: unreplenished,
      pending: r.replenishPending != null ? num(r.replenishPending) : 0,
      noReplenish: noReplenish
    };
  }

  function metricsOf(rows) {
    var total = { qty: 0, received: 0, outstanding: 0, finished: 0, over: 0, canceled: 0, afterCancel: 0,
      returned: 0, required: 0, replenished: 0, unreplenished: 0, pending: 0, noReplenish: 0 };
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

  function renderDelivery() {
    var el = document.getElementById("pd-delivery-pane");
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
        m.received,
        m.finished,
        m.outstanding,
        esc(r.dueDate || "—"),
        esc(orderDueOf(r))
      ];
    });
    el.innerHTML = '<div class="sec">订单状态</div>' +
      statCards([["订单量", total.qty], ["总已交数", total.received], ["总未交数", total.outstanding],
        ["派发成品数", total.finished], ["派发超交", total.over]]) +
      '<div class="sec pd-detail-section">派发明细</div>' +
      dispatchTable(["派发单号", "产品编码", "产品名称", "产品图片", "规格信息", "加工单位",
        "派发已交货", "派发成品数", "待交货数", "加工商预交货时间", "订单预交货时间"], bodyRows, "暂无派发明细");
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
        esc(r.contractor || "—"),
        m.qty,
        m.canceled,
        m.afterCancel,
        esc(r.time || r.dispatchTime || "—")
      ];
    });
    el.innerHTML = '<div class="sec">订单状态</div>' +
      statCards([["已派发", total.qty], ["取消派发", total.canceled], ["取消后派发量", total.afterCancel]]) +
      '<div class="sec pd-detail-section">派发明细</div>' +
      dispatchTable(["派发单号", "产品编码", "产品名称", "产品图片", "规格信息", "加工单位",
        "派发数", "取消派发", "取消后派发量", "派发时间"], bodyRows, "暂无派发明细");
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
        m.returned,
        m.required,
        m.replenished,
        m.unreplenished,
        m.pending
      ];
    });
    el.innerHTML = '<div class="sec">订单状态</div>' +
      statCards([["派发退货", total.returned], ["派发需补货数", total.required], ["派发已补件数", total.replenished],
        ["派发未补件数", total.unreplenished], ["派发不补货", total.noReplenish]]) +
      '<div class="sec pd-detail-section">派发明细</div>' +
      dispatchTable(["派发单号", "产品编码", "产品名称", "产品图片", "规格信息", "加工单位",
        "派发数", "派发已交货", "派发退货", "派发需补货数", "派发已补货数", "派发未补货数", "补货未交数"],
        bodyRows, "暂无派发明细");
  }

  function renderRecordTabs(group) {
    state.group = group;
    state.rows = currentRows(group);
    renderDelivery();
    renderCancelInfo();
    renderReturn();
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
    if (event.target.closest("[data-pd-export]")) {
      recordTip("已导出当前页签（原型演示）");
      return;
    }
    if (event.target.closest("[data-pd-custom-cols]")) {
      recordTip("自定义列配置（原型演示）");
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
    var delivery = outstanding === 0 && qty > 0 ? "已交清" : received > 0 ? "部分交回" : "未交回";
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
      [["派发数", qty], ["已交回", received], ["未交回", outstanding], ["退货数", returned], ["补货数", replenish], ["取消数", canceled]]
        .map(function (x) { return '<div class="stat"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("") +
      "</div>" +
      '<div class="sec pd-detail-section">派发明细<span class="subacts"><button type="button" class="btn primary sm" data-pd-fullscreen>全屏预览</button></span></div>' +
      '<div class="pd-detail-note">按派发批次、规格与派发工序展示当前加工商任务；同一派发批次可包含多个产品，点击批次号可查看整批派发明细。</div>' +
      '<div class="twrap pd-detail-table-wrap"><table class="pd-detail-table"><thead><tr>' +
      ["序号", "产品编码", "产品名称", "产品图片", "派发批次号", "规格", "加工商", "生产要求", "派发工序", "工序号", "派发数", "已交回", "未交回", "退货数", "补货数", "取消数", "预交时间"]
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
      ["产品编码", "产品名称", "产品图片", "派发批次号", "规格", "加工商", "派发数", "已交回", "未交回", "退货数", "补货数", "取消数", "预交时间"]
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
