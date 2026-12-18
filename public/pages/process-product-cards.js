/* 工序派发：对外派单，不是内部排产。
   卡片按“产品编号 + 加工商 + 派发批次”聚合；一张卡片只对应一个派发批次。 */
(function () {
  "use strict";

  var batches = [
    { dispatchNo: "FH202612040003", scheduleNo: "PC20261204001", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "无", person: "张三", time: "2026-12-04", contractor: "深圳市一佳珠宝有限公司", audit: "已审核", qty: 100, received: 0, returned: 0, replenish: 0, canceled: 0,
      schedules: [
        { scheduleNo: "PC20261204001-A", qty: 60, received: 0, returned: 0, replenish: 0, canceled: 0 },
        { scheduleNo: "PC20261204001-B", qty: 40, received: 0, returned: 0, replenish: 0, canceled: 0 }
      ] },
    { dispatchNo: "FH202612040003", scheduleNo: "PC20261204008", code: "PJ30008", name: "古法金祥云手镯", spec: "圈口:58毫米", person: "张三", time: "2026-12-04", contractor: "深圳市一佳珠宝有限公司", audit: "已审核", qty: 50, received: 10, returned: 1, replenish: 0, canceled: 0 },
    { dispatchNo: "FH202612030009", scheduleNo: "PC20261203006", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "无", person: "张三", time: "2026-12-03", contractor: "深圳市一佳珠宝有限公司", audit: "已审核", qty: 120, received: 40, returned: 3, replenish: 1, canceled: 0 },
    { dispatchNo: "FH202612030009", scheduleNo: "PC20261203007", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", person: "张三", time: "2026-12-03", contractor: "深圳市一佳珠宝有限公司", audit: "已审核", qty: 60, received: 20, returned: 0, replenish: 0, canceled: 0 },

    { dispatchNo: "FH202612040001", scheduleNo: "PC20261204002", code: "PJ30003", name: "120069 CNC车花喷星耳饰", spec: "宽:10.7毫米", person: "李四", time: "2026-12-04", contractor: "深圳市盛世金珠宝有限公司", audit: "已审核", qty: 100, received: 20, returned: 1, replenish: 0, canceled: 0 },
    { dispatchNo: "FH202612030001", scheduleNo: "PC20261203001", code: "PJ30003", name: "120069 CNC车花喷星耳饰", spec: "宽:10.7毫米", person: "李四", time: "2026-12-03", contractor: "深圳市盛世金珠宝有限公司", audit: "已审核", qty: 100, received: 100, returned: 4, replenish: 2, canceled: 0 },

    { dispatchNo: "FH202612020008", scheduleNo: "PC20261202008", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "无", person: "王五", time: "2026-12-02", contractor: "深圳市金宝盈珠宝首饰有限公司", audit: "已审核", qty: 80, received: 30, returned: 0, replenish: 0, canceled: 2 },
    { dispatchNo: "FH202612010006", scheduleNo: "PC20261201006", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", person: "李四", time: "2026-12-01", contractor: "深圳市金壹佳珠宝有限公司", audit: "已审核", qty: 120, received: 120, returned: 2, replenish: 0, canceled: 0 },

    { dispatchNo: "FH202612020001", scheduleNo: "PC20261202001", code: "PJ30004", name: "160128 古法金圆满手镯", spec: "圈口:56毫米", person: "王五", time: "2026-12-02", contractor: "深圳市盛世金珠宝有限公司", audit: "待审核", qty: 100, received: 0, returned: 0, replenish: 0, canceled: 0 },
    { dispatchNo: "FH202611300002", scheduleNo: "PC20261130002", code: "PJ30005", name: "120066 黄金转运珠吊坠", spec: "直径:8毫米", person: "李四", time: "2026-11-30", contractor: "深圳市金壹佳珠宝有限公司", audit: "不通过", qty: 100, received: 100, returned: 8, replenish: 0, canceled: 0 },
    { dispatchNo: "FH202611260012", scheduleNo: "PC20261126012", code: "PJ30006", name: "20261200526 黄金素圈戒指", spec: "圈口:17号", person: "张三", time: "2026-11-26", contractor: "深圳市盛世金珠宝有限公司", audit: "已审核", qty: 150, received: 60, returned: 2, replenish: 1, canceled: 1 },
    { dispatchNo: "FH202611250002", scheduleNo: "PC20261125002", code: "PJ30007", name: "120042 3D硬金生肖吊坠", spec: "高度:18毫米", person: "王五", time: "2026-11-25", contractor: "深圳市金宝盈珠宝首饰有限公司", audit: "已审核", qty: 90, received: 10, returned: 0, replenish: 0, canceled: 0 }
  ];

  var DUE_TIMES = {
    FH202612040003: "2026-12-12 18:00",
    FH202612030009: "2026-12-10 18:00",
    FH202612040001: "2026-12-14 18:00",
    FH202612030001: "2026-12-08 18:00",
    FH202612020008: "2026-12-09 18:00",
    FH202612010006: "2026-12-08 18:00",
    FH202612020001: "2026-12-12 18:00",
    FH202611300002: "2026-12-05 18:00",
    FH202611260012: "2026-12-03 18:00",
    FH202611250002: "2026-12-02 18:00"
  };

  function dispatchTime(batch) {
    return batch.dispatchTime || batch.time + " 09:30";
  }

  function dueTime(batch) {
    return batch.dueDate || DUE_TIMES[batch.dispatchNo] || batch.time + " 18:00";
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  /* 卡片及批次弹窗中的产品名称不显示开头的数字编码 */
  function displayName(name) {
    return String(name || "").replace(/^\d+\s*/, "");
  }

  function canonical(status) {
    return window.UiStandard ? window.UiStandard.canonical(status) : (status === "未通过" ? "不通过" : status);
  }

  function tone(status) {
    return window.UiStandard ? window.UiStandard.tone(status) : ({ "已审核": "green", "不通过": "red", "待审核": "blue" }[status] || "gray");
  }

  function number(value) {
    return Number(value || 0);
  }

  function seedOf(value) {
    var text = String(value || ""), total = 0;
    for (var i = 0; i < text.length; i++) total += text.charCodeAt(i);
    return total;
  }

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

  function productImage(code) {
    return IMAGE_BASE + (PRODUCT_IMAGES[code] || "u814-0.png");
  }

  function imageHtml(code, name, className) {
    return '<span class="pd-product-thumb' + (className ? " " + className : "") + '" title="产品示意图，待替换为对应实拍图">' +
      '<img src="' + productImage(code) + '" alt="' + esc(name) + '示意图" loading="lazy" ' +
      'onerror="this.style.display=\'none\';this.parentNode.classList.add(\'pd-image-missing\');this.parentNode.setAttribute(\'data-image-label\',\'暂无图片\')">' +
      "</span>";
  }

  function groupBatches(list) {
    var map = new Map();
    list.forEach(function (batch) {
      var key = [batch.code, batch.contractor, batch.dispatchNo].join("||");
      if (!map.has(key)) {
        map.set(key, {
          key: key, code: batch.code, name: displayName(batch.name),
          contractor: batch.contractor, person: batch.person, time: batch.time,
          audit: canonical(batch.audit), qty: 0, received: 0, finished: null, specs: [], batches: [], dispatchNo: batch.dispatchNo, dispatchNos: [batch.dispatchNo]
        });
      }
      var group = map.get(key);
      group.qty += number(batch.qty);
      group.received += number(batch.received);
      if (batch.finished != null) group.finished = number(group.finished) + number(batch.finished);
      if (group.specs.indexOf(batch.spec) < 0) group.specs.push(batch.spec);
      if (batch.time > group.time) { group.time = batch.time; group.person = batch.person; }
      group.batches.push(batch);
    });
    var groups = Array.from(map.values());
    var productOrder = new Map();
    var contractorOrder = new Map();
    list.forEach(function (batch) {
      if (!productOrder.has(batch.code)) productOrder.set(batch.code, productOrder.size);
      var contractorKey = batch.code + "||" + batch.contractor;
      if (!contractorOrder.has(contractorKey)) contractorOrder.set(contractorKey, contractorOrder.size);
    });
    groups.sort(function (a, b) {
      var order = productOrder.get(a.code) - productOrder.get(b.code);
      if (order) return order;
      var contractor = contractorOrder.get(a.key.split("||").slice(0, 2).join("||")) - contractorOrder.get(b.key.split("||").slice(0, 2).join("||"));
      return contractor || String(b.time).localeCompare(String(a.time));
    });
    return groups;
  }

  function taskState(group) {
    var qty = number(group.qty), received = number(group.received);
    var outstanding = Math.max(qty - received, 0);
    var finished = group.finished != null ? number(group.finished) : Math.max(0, received - (seedOf(group.dispatchNo) % 6));
    if (qty > 0 && received >= qty) return { label: "已交清", tone: "green", outstanding: 0, finished: finished, rate: 100 };
    if (received > 0) return { label: "部分交货", tone: "blue", outstanding: outstanding, finished: finished, rate: Math.min(100, Math.round(received * 100 / qty)) };
    return { label: "未交货", tone: "orange", outstanding: outstanding, finished: finished, rate: 0 };
  }

  function field(label, value, className) {
    return '<div class="pd-field' + (className ? " " + className : "") + '"><span class="pd-label">' + esc(label) +
      ': </span><b class="pd-value" title="' + esc(value) + '">' + esc(value == null || value === "" ? "—" : value) + "</b></div>";
  }

  function cardHtml(group, index) {
    var task = taskState(group);
    return '<article class="pd-product-card' + (index === 0 ? " on" : "") + '" role="option" aria-selected="' + (index === 0 ? "true" : "false") + '" data-product-key="' + esc(group.key) + '" data-product-index="' + index + '">' +
      '<input type="checkbox" class="ck pd-check" aria-label="选择 ' + esc(group.code) + ' ' + esc(group.contractor) + '">' +
      imageHtml(group.code, group.name) +
      '<div class="pd-card-content">' +
      '<div class="pd-card-head">' +
        '<div class="pd-code-line"><span class="pd-label">产品编号: </span><button type="button" class="pd-product-link pd-code" data-card-product-code="' + esc(group.code) + '" title="在新页签打开产品档案">' + esc(group.code) + "</button></div>" +
        '<span class="pd-status pd-status-' + esc(tone(group.audit)) + '">' + esc(group.audit) + "</span>" +
      "</div>" +
      field("产品名称", group.name, "pd-name-line") +
      '<div class="pd-contractor-line"><span class="pd-label">加工商: </span><b class="pd-value" title="' + esc(group.contractor) + '">' + esc(group.contractor) + "</b></div>" +
      '<div class="pd-task-panel pd-task-' + task.tone + '">' +
        '<div class="pd-task-numbers">' +
          '<div class="pd-task-number"><span>派发数</span><b>' + group.qty + "</b></div>" +
          '<div class="pd-task-number"><span>未交货</span><b>' + task.outstanding + "</b></div>" +
          '<div class="pd-task-number pd-task-received"><span>已交货</span><b>' + group.received + "</b></div>" +
          '<div class="pd-task-number"><span>成品数</span><b>' + task.finished + "</b></div>" +
        "</div>" +
        '<div class="pd-task-progress-row">' +
          '<span class="pd-task-state">' + task.label + "</span>" +
          '<div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + task.rate + '" aria-label="' + esc(task.label) + '，交货率"><i style="width:' + task.rate + '%"></i></div>' +
        "</div>" +
      "</div>" +
      '<div class="pd-info-grid pd-meta-grid">' +
        field("规格数", group.specs.length + " 个", "pd-spec-count") +
        field("派发人", group.person) +
        field("派发时间", group.time) +
      "</div>" +
      '<div class="pd-batch-nos"><span class="pd-batch-label">派发批次: </span>' +
        group.dispatchNos.map(function (dispatchNo) {
          return '<button type="button" class="pd-batch-link" data-dispatch-no="' + esc(dispatchNo) + '" title="查看 ' + esc(dispatchNo) + ' 的全部派发明细">' + esc(dispatchNo) + "</button>";
        }).join('<span class="pd-batch-sep">、</span>') +
      "</div>" +
      "</div>" +
    "</article>";
  }

  function scheduleRows(batch) {
    if (Array.isArray(batch.schedules) && batch.schedules.length) {
      return batch.schedules.map(function (s, index) {
        var count = batch.schedules.length;
        return Object.assign({}, batch, s, {
          dispatchTime: dispatchTime(batch),
          dueDate: s.dueDate || dueTime(batch),
          process: s.process || batch.process || (batch.code === "PJ30002" ? "红蜡3D打印" : "执模"),
          processSeq: s.processSeq || batch.processSeq || 1,
          requirement: s.requirement || batch.requirement || "",
          creator: batch.creator || batch.person,
          createTime: batch.createTime || batch.time + " 09:30:00",
          updater: batch.updater || batch.creator || batch.person,
          updateTime: batch.updateTime || batch.time + " 10:00:00"
        });
      });
    }
    return [Object.assign({}, batch, {
      dispatchTime: dispatchTime(batch),
      dueDate: dueTime(batch),
      process: batch.process || (batch.code === "PJ30002" ? "红蜡3D打印" : "执模"),
      processSeq: batch.processSeq || 1,
      requirement: batch.requirement || "",
      creator: batch.creator || batch.person,
      createTime: batch.createTime || batch.time + " 09:30:00",
      updater: batch.updater || batch.creator || batch.person,
      updateTime: batch.updateTime || batch.time + " 10:00:00"
    })];
  }

  /* 产品编码：在系统外壳中新开浏览器页签，并把编码传给产品档案定位 */
  function productArchiveUrl(code) {
    var slug = "product-archive-proto";
    try {
      if (window.parent && window.parent !== window && window.parent.location) {
        var parentUrl = new URL(window.parent.location.href);
        parentUrl.searchParams.set("p", slug);
        parentUrl.searchParams.set("productCode", code);
        return parentUrl.pathname + parentUrl.search + parentUrl.hash;
      }
    } catch (e) { /* 跨域时退回当前文档路径 */ }
    var base = window.location.pathname.replace(/\/pages\/[^/]*$/, "/");
    return base + "?p=" + encodeURIComponent(slug) + "&productCode=" + encodeURIComponent(code);
  }

  function openProductArchive(code) {
    if (!code) return;
    window.open(productArchiveUrl(code), "_blank", "noopener");
  }

  /* 弹窗挂到顶层窗口，避免 iframe 高度大于可见区域时“居中”被计算到屏幕下方 */
  var ownedModals = [];
  var cleanupBound = false;

  function cleanupOwnedModals() {
    ownedModals.slice().forEach(function (mask) { releaseModal(mask); });
    ownedModals = [];
    activeBatchModal = null;
  }

  function mountModal(mask) {
    var doc = document;
    try {
      if (window.parent && window.parent !== window && window.parent.document) {
        doc = window.parent.document;
        if (!doc.getElementById("pd-parent-modal-style")) {
          var link = doc.createElement("link");
          link.id = "pd-parent-modal-style";
          link.rel = "stylesheet";
          link.href = new URL("process-product-cards.css?v=20261217-task10", document.baseURI).href;
          doc.head.appendChild(link);
        }
      }
    } catch (e) { doc = document; }
    doc.body.appendChild(mask);
    doc.body.classList.add("pd-modal-open");
    if (ownedModals.indexOf(mask) < 0) ownedModals.push(mask);
    if (!cleanupBound) {
      cleanupBound = true;
      window.addEventListener("pagehide", cleanupOwnedModals);
      window.addEventListener("beforeunload", cleanupOwnedModals);
    }
    return doc;
  }

  function releaseModal(mask) {
    if (!mask) return;
    var doc = mask.ownerDocument || document;
    if (mask.__removeKeyHandler) mask.__removeKeyHandler();
    mask.remove();
    var idx = ownedModals.indexOf(mask);
    if (idx >= 0) ownedModals.splice(idx, 1);
    if (!ownedModals.length && doc && doc.body) doc.body.classList.remove("pd-modal-open");
  }

  var activeBatchModal = null;

  function openBatchModal(batchOrNo, trigger) {
    closeBatchModal();
    var dispatchNo = typeof batchOrNo === "string" ? batchOrNo : batchOrNo.dispatchNo;
    /* 一个派发批次可包含多个产品；从任意产品卡片进入都展示整批排产单。 */
    var batchItems = batches.filter(function (b) { return b.dispatchNo === dispatchNo; });
    var rows = [];
    batchItems.forEach(function (batch) {
      scheduleRows(batch).forEach(function (row) { rows.push(row); });
    });
    var productCount = new Set(rows.map(function (r) { return r.code + "||" + r.spec; })).size;
    var scheduleCount = rows.length;
    var heads = ["产品编码", "产品名称", "产品图片", "规格", "派发数", "已交货", "未交货", "退货数", "补货数", "取消数", "加工商", "派发时间", "预交时间"];
    var body = rows.map(function (r) {
      var qty = number(r.qty), received = number(r.received);
      return '<tr data-dispatch-no="' + esc(r.dispatchNo) + '">' +
        '<td><button type="button" class="pd-product-link" data-product-code="' + esc(r.code) + '" title="在新页签打开产品档案">' + esc(r.code) + "</button></td>" +
        "<td>" + esc(displayName(r.name)) + "</td>" +
        '<td class="pd-image-cell">' + imageHtml(r.code, displayName(r.name)) + '</td>' +
        "<td>" + esc(r.spec) + "</td>" +
        '<td class="pd-num pd-qty-cell">' + qty + '</td><td class="pd-num pd-received-cell">' + received + '</td><td class="pd-num pd-outstanding">' + (qty - received) + '</td>' +
        '<td class="pd-num">' + number(r.returned) + '</td><td class="pd-num">' + number(r.replenish) + '</td><td class="pd-num">' + number(r.canceled) + "</td>" +
        "<td>" + esc(r.contractor) + "</td>" +
        "<td>" + esc(r.dispatchTime) + "</td><td>" + esc(r.dueDate) + "</td></tr>";
    }).join("");

    var mask = document.createElement("div");
    mask.className = "pd-modal-mask";
    mask.id = "pd-batch-modal";
    mask.innerHTML = '<section class="pd-modal" role="dialog" aria-modal="true" aria-labelledby="pd-batch-title">' +
      '<header class="pd-modal-head"><div><h3 id="pd-batch-title">派发批次明细</h3><p>' + esc(dispatchNo) + " · " + productCount + " 个产品／规格 · 共 " + scheduleCount + ' 条派发明细</p></div>' +
      '<button type="button" class="pd-modal-close" data-pd-close aria-label="关闭">×</button></header>' +
      '<div class="pd-modal-body"><div class="pd-table-wrap"><table class="pd-batch-table"><thead><tr>' +
      heads.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      (body || '<tr><td colspan="13" class="pd-empty">暂无派发明细</td></tr>') + "</tbody></table></div></div>" +
      '<footer class="pd-modal-foot"><button type="button" class="btn primary" data-pd-close>关闭</button></footer></section>';
    var modalDoc = mountModal(mask);
    activeBatchModal = mask;

    function close() { closeBatchModal(); if (trigger && document.body.contains(trigger)) trigger.focus(); }
    mask.addEventListener("click", function (event) {
      var productLink = event.target.closest("[data-product-code]");
      if (productLink) {
        event.preventDefault();
        event.stopPropagation();
        openProductArchive(productLink.getAttribute("data-product-code"));
        return;
      }
      if (event.target === mask || event.target.closest("[data-pd-close]")) close();
    });
    modalDoc.addEventListener("keydown", onKeydown);
    function onKeydown(event) {
      if (event.key === "Escape") { event.preventDefault(); close(); }
    }
    mask.__removeKeyHandler = function () { modalDoc.removeEventListener("keydown", onKeydown); };
    var closeButton = mask.querySelector(".pd-modal-close");
    if (closeButton) closeButton.focus();
  }

  function closeBatchModal() {
    var parentModal = null;
    try {
      if (window.parent !== window && window.parent.document) parentModal = window.parent.document.getElementById("pd-batch-modal");
    } catch (e) { parentModal = null; }
    var existing = activeBatchModal || document.getElementById("pd-batch-modal") || parentModal;
    if (!existing) return;
    activeBatchModal = null;
    releaseModal(existing);
  }

  /* 取消派发：写回批次/排产行取消数量与取消记录，详情页签同步刷新 */
  function applyCancel(entries) {
    var changed = 0;
    (entries || []).forEach(function (en) {
      var qty = number(en && en.qty);
      if (!(qty > 0)) return;
      batches.forEach(function (batch) {
        if (String(batch.dispatchNo) !== String(en.dispatchNo)) return;
        if (Array.isArray(batch.schedules) && batch.schedules.length) {
          var schedule = batch.schedules.filter(function (s) {
            return String(s.scheduleNo) === String(en.scheduleNo);
          })[0];
          if (!schedule) return;
          schedule.canceled = number(schedule.canceled) + qty;
          schedule.cancelRecords = Array.isArray(schedule.cancelRecords) ? schedule.cancelRecords : [];
          schedule.cancelRecords.unshift({ qty: qty, reason: en.reason || "", remark: en.remark || "" });
          batch.canceled = batch.schedules.reduce(function (sum, s) { return sum + number(s.canceled); }, 0);
          batch.cancelRecords = Array.isArray(batch.cancelRecords) ? batch.cancelRecords : [];
          batch.cancelRecords.push({ scheduleNo: en.scheduleNo, qty: qty, reason: en.reason || "", remark: en.remark || "" });
          changed += qty;
        } else {
          if (en.scheduleNo && batch.scheduleNo && String(en.scheduleNo) !== String(batch.scheduleNo)) return;
          batch.canceled = number(batch.canceled) + qty;
          batch.cancelRecords = Array.isArray(batch.cancelRecords) ? batch.cancelRecords : [];
          batch.cancelRecords.unshift({ qty: qty, reason: en.reason || "", remark: en.remark || "" });
          changed += qty;
        }
      });
    });
    return changed;
  }

  /* 退货处理：与生产订单退货处理口径一致，只更新工序派发自身的批次/排产数据。 */
  function applyReturn(items) {
    var changed = 0;
    (items || []).forEach(function (item) {
      var inputRows = Array.isArray(item && item.rows) ? item.rows : [];
      var returnRecords = inputRows.map(function (row) {
        var need = Math.max(0, number(row.needReplenish));
        var no = Math.max(0, number(row.noReplenish));
        var received = Math.max(0, number(row.receivedReplenish));
        var returned = Math.max(0, Number(row.returnedQty != null ? row.returnedQty : need + no) || 0);
        return {
          reason: String(row.reason || "").trim(),
          needReplenish: need,
          noReplenish: no,
          receivedReplenish: received,
          returnedQty: returned
        };
      }).filter(function (row) {
        return row.reason || row.returnedQty || row.needReplenish || row.noReplenish;
      });
      if (!returnRecords.length) return;
      var totalReturned = returnRecords.reduce(function (sum, row) { return sum + row.returnedQty; }, 0);
      var totalNeed = returnRecords.reduce(function (sum, row) { return sum + row.needReplenish; }, 0);
      var totalNo = returnRecords.reduce(function (sum, row) { return sum + row.noReplenish; }, 0);
      var totalReceived = returnRecords.reduce(function (sum, row) { return sum + row.receivedReplenish; }, 0);
      var totalUnreplenished = Math.max(0, totalNeed - totalReceived);
      var patch = {
        returned: totalReturned,
        returnRequired: totalReturned,
        replenishRequired: totalNeed,
        replenished: totalReceived,
        replenishedQty: totalReceived,
        noReplenish: totalNo,
        noReplenishQty: totalNo,
        unreplenished: totalUnreplenished,
        unreplenishedQty: totalUnreplenished,
        returnRecords: returnRecords
      };
      batches.forEach(function (batch) {
        if (String(batch.dispatchNo) !== String(item.dispatchNo)) return;
        if (Array.isArray(batch.schedules) && batch.schedules.length) {
          var schedule = batch.schedules.filter(function (s) {
            return String(s.scheduleNo) === String(item.scheduleNo);
          })[0];
          if (!schedule) return;
          Object.assign(schedule, patch);
          var sumOf = function (key, fallback) {
            return batch.schedules.reduce(function (sum, s) {
              var value = s[key] != null ? number(s[key]) : (fallback ? fallback(s) : 0);
              return sum + value;
            }, 0);
          };
          batch.returned = sumOf("returned");
          batch.returnRequired = sumOf("returnRequired", function (s) { return number(s.returned); });
          batch.replenishRequired = sumOf("replenishRequired");
          batch.replenished = sumOf("replenishedQty", function (s) { return number(s.replenished); });
          batch.replenishedQty = batch.replenished;
          batch.noReplenish = sumOf("noReplenishQty", function (s) { return number(s.noReplenish); });
          batch.noReplenishQty = batch.noReplenish;
          batch.unreplenished = sumOf("unreplenishedQty", function (s) { return number(s.unreplenished); });
          batch.unreplenishedQty = batch.unreplenished;
          changed += totalReturned;
        } else {
          if (item.scheduleNo && batch.scheduleNo && String(batch.scheduleNo) !== String(item.scheduleNo)) return;
          Object.assign(batch, patch);
          changed += totalReturned;
        }
      });
    });
    return changed;
  }

  function init() {
    var root = document.getElementById("process-product-cards");
    if (!root) return;
    var selectAll = document.querySelector(".pd-select-all");
    var clear = document.getElementById("pd-clear-selection");
    var selectedCount = document.getElementById("selCount");
    var totalCount = document.getElementById("pdTotalCount");
    var groups = groupBatches(batches);
    var selectedIndex = 0;

    root.innerHTML = groups.map(cardHtml).join("");
    if (totalCount) totalCount.textContent = String(groups.length);

    function cards() { return Array.prototype.slice.call(root.querySelectorAll(".pd-product-card")); }

    function updateCount() {
      var checked = root.querySelectorAll(".pd-check:checked").length;
      if (selectedCount) selectedCount.textContent = String(checked);
      if (selectAll) {
        selectAll.checked = groups.length > 0 && checked === groups.length;
        selectAll.indeterminate = checked > 0 && checked < groups.length;
      }
    }

    function selectGroup(index) {
      var group = groups[index];
      if (!group) return;
      selectedIndex = index;
      cards().forEach(function (card) {
        var on = Number(card.getAttribute("data-product-index")) === index;
        card.classList.toggle("on", on);
        card.setAttribute("aria-selected", on ? "true" : "false");
      });
      document.dispatchEvent(new CustomEvent("process-product-select", { detail: group }));
    }

    root.addEventListener("change", function (event) {
      if (event.target.classList.contains("pd-check")) updateCount();
    });

    root.addEventListener("click", function (event) {
      var productLink = event.target.closest("[data-card-product-code]");
      if (productLink) {
        event.preventDefault();
        event.stopPropagation();
        openProductArchive(productLink.getAttribute("data-card-product-code"));
        return;
      }
      var batchLink = event.target.closest("[data-dispatch-no]");
      if (batchLink) {
        event.preventDefault();
        event.stopPropagation();
        var dispatchNo = batchLink.getAttribute("data-dispatch-no");
        if (batches.some(function (b) { return b.dispatchNo === dispatchNo; })) openBatchModal(dispatchNo, batchLink);
        return;
      }
      var card = event.target.closest(".pd-product-card");
      if (!card || event.target.closest(".pd-check")) return;
      selectGroup(Number(card.getAttribute("data-product-index")));
    });

    if (selectAll) selectAll.addEventListener("change", function () {
      cards().forEach(function (card) {
        var ck = card.querySelector(".pd-check");
        if (ck) ck.checked = selectAll.checked;
      });
      updateCount();
    });
    if (clear) clear.addEventListener("click", function () {
      root.querySelectorAll(".pd-check").forEach(function (ck) { ck.checked = false; });
      updateCount();
    });

    var wantedDispatch = "";
    try {
      var query = new URLSearchParams(location.search);
      wantedDispatch = query.get("dispatchNo") || query.get("no") || "";
    } catch (e) { wantedDispatch = ""; }
    if (wantedDispatch) {
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].dispatchNos.indexOf(wantedDispatch) >= 0) {
          selectGroup(i);
          var matchedCard = cards()[i];
          if (matchedCard) matchedCard.scrollIntoView({ block: "nearest" });
          break;
        }
      }
    }

    updateCount();
    window.ProcessProductCards = {
      groups: groups, batches: batches, openBatchModal: openBatchModal, applyCancel: applyCancel, applyReturn: applyReturn,
      expandBatch: scheduleRows, imageHtml: imageHtml, displayName: displayName,
      productArchiveUrl: productArchiveUrl, openProductArchive: openProductArchive,
      mountModal: mountModal, releaseModal: releaseModal,
      selectGroup: selectGroup, getSelectedIndex: function () { return selectedIndex; }
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
