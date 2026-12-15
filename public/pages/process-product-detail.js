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

  function renderShip() {
    var el = document.getElementById("pd-delivery-pane");
    if (!el) return;
    var rows = state.rows;
    var qty = sum(rows, "qty");
    var shipped = rows.reduce(function (s, r) {
      return s + num(r.shipped == null ? r.received : r.shipped);
    }, 0);
    var bodyRows = rows.map(function (r, i) {
      var sent = num(r.shipped == null ? r.received : r.shipped);
      return [i + 1, esc(r.shipmentNo || "—"), productName(r), esc(r.spec || "无"),
        esc(r.process || "—"), num(r.qty) - sent, sent];
    });
    el.innerHTML = '<div class="pd-record-head"><button type="button" class="btn sm" data-pd-export>↑ 导出</button></div>' +
      statsHtml([["应发数", qty], ["已发数", shipped], ["未发数", qty - shipped]]) +
      columnSettings() +
      tableHtml(["序号", "应发货物编号", "应发产品名称", "应发产品规格", "工序", "未发数量", "已发数量"],
        bodyRows, ["56px", "150px", "210px", "180px", "120px", "110px", "110px"], "暂无发货记录");
  }

  function renderReceive() {
    var el = document.getElementById("pd-receipt-pane");
    if (!el) return;
    var rows = state.rows;
    var qty = sum(rows, "qty"), received = sum(rows, "received");
    var today = new Date();
    function remainingDays(dateText) {
      if (!dateText) return "—";
      var due = new Date(String(dateText).slice(0, 10) + "T23:59:59");
      if (isNaN(due.getTime())) return "—";
      return Math.ceil((due.getTime() - today.getTime()) / 86400000);
    }
    var bodyRows = rows.map(function (r, i) {
      return [i + 1, productCode(r), productName(r), esc(r.spec || "无"), num(r.qty), num(r.received),
        num(r.qty) - num(r.received), esc(r.dueDate ? String(r.dueDate).slice(0, 10) : "—"), remainingDays(r.dueDate)];
    });
    el.innerHTML = statsHtml([["应收数量", qty], ["已收数量", received], ["待收数量", qty - received]]) +
      columnSettings() +
      tableHtml(["序号", "产品编码", "产品名称", "规格信息", "应收数量", "已收数量", "待收数量", "预计到货日期", "剩余到货日期"],
        bodyRows, ["56px", "120px", "200px", "160px", "100px", "100px", "100px", "140px", "130px"], "暂无收货记录");
  }

  function renderCancel() {
    var el = document.getElementById("pd-cancel-pane");
    if (!el) return;
    var rows = state.rows;
    var qty = sum(rows, "qty"), canceled = sum(rows, "canceled");
    var cancelRows = rows.filter(function (r) { return num(r.canceled) > 0; }).map(function (r, i) {
      return [i + 1, productCode(r), productName(r), esc(r.spec || "无"), esc(r.cancelTime || "—"),
        esc(r.cancelReason || "—"), esc(r.cancelOperator || "—"), esc(r.process || "—"), num(r.qty)];
    });
    el.innerHTML = statsHtml([["派发数量", qty], ["取消数量", canceled], ["取消后数量", qty - canceled]]) +
      columnSettings() +
      tableHtml(["序号", "产品编码", "产品名称", "规格信息", "取消时间", "取消原因", "操作人", "工序", "派发总数"],
        cancelRows, ["56px", "120px", "190px", "150px", "140px", "160px", "100px", "120px", "110px"], "暂无数据");
  }

  function renderRecordTabs(group) {
    state.group = group;
    state.rows = currentRows(group);
    renderShip();
    renderReceive();
    renderCancel();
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
    ["pd-delivery-pane", "pd-receipt-pane", "pd-cancel-pane"].forEach(function (id) {
      var pane = document.getElementById(id);
      if (pane) pane.addEventListener("click", recordClick);
    });
    var first = window.ProcessProductCards.groups[0];
    if (first) render(first);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
