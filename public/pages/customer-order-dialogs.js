/* 客户订单：导入 / 审核 / 新增 弹窗交互 */
(function () {
  "use strict";
  var masks = Array.prototype.slice.call(document.querySelectorAll(".dlg-mask"));
  var bizAuditIndex = -1;

  function closeAll() {
    masks.forEach(function (m) { m.classList.remove("open"); });
    pauseVideo();
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  var BIZ_TYPES = ["增加单量", "减少单量", "暂停订单", "继续订单", "加急订单", "延期订单", "订单合并", "订单拆分", "催单", "退货补货"];
  var bizTargets = [];

  /* 明细行数量口径：优先取行内字段，缺省按 0 与推导值计算
   * 总未交数 = 未交件数 + 补货未交件数 */
  function rowCounts(x) {
    x = x || {};
    var qty = Number(x.qty) || 0;
    var canceled = Math.max(0, Number(x.canceled || x.cancelled) || 0);
    var shipped = Math.min(qty, Number(x.shipped) || 0);
    var over = Math.max(0, Number(x.overShipped) || 0);
    var returned = Math.max(0, Number(x.returned) || 0);
    var replenish = x.replenishPending != null
      ? Math.max(0, Number(x.replenishPending) || 0)
      : Math.max(0, returned - (Number(x.replenished) || 0));
    var unshipped = Math.max(0, qty - canceled - shipped);
    return {
      qty: qty, canceled: canceled, shipped: shipped, unshipped: unshipped,
      over: over, returned: returned, replenish: replenish,
      totalUnshipped: unshipped + replenish
    };
  }

  function orderRowByCode(order, code) {
    var rows = order && Array.isArray(order.rows) ? order.rows : [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].code === code) return rows[i];
    }
    return null;
  }

  function sumCounts(list) {
    var out = { qty: 0, totalUnshipped: 0, canceled: 0, shipped: 0, unshipped: 0, over: 0, returned: 0, replenish: 0 };
    (list || []).forEach(function (c) {
      Object.keys(out).forEach(function (k) { out[k] += c[k]; });
    });
    return out;
  }

  /* 处理记录内多条产品按订单明细汇总数量口径 */
  function logCounts(order, log) {
    var rows = Array.isArray(log && log.rows) ? log.rows : [];
    return sumCounts(rows.map(function (x) {
      return rowCounts(orderRowByCode(order, x.code) || { qty: x.qty });
    }));
  }

  /* 勾选的卡片优先；未勾选时取当前选中卡片，均无则回退当前详情订单 */
  function bizTargetList() {
    var cards = Array.prototype.slice.call(document.querySelectorAll("#cards .card-item"));
    if (!cards.length) return window.protoCurrentRecord ? [window.protoCurrentRecord] : [];
    var picked = cards.filter(function (c) {
      var ck = c.querySelector(".ck");
      return ck && ck.checked;
    });
    if (!picked.length) {
      picked = cards.filter(function (c) { return c.classList.contains("on"); }).slice(0, 1);
    }
    var out = [];
    picked.forEach(function (c) {
      var rec = window.protoRecordAt ? window.protoRecordAt(cards.indexOf(c)) : null;
      if (rec && out.indexOf(rec) < 0) out.push(rec);
    });
    if (!out.length && window.protoCurrentRecord) out.push(window.protoCurrentRecord);
    return out;
  }

  /* 业务处理弹窗：处理类型 + 按订单块拼接“基础信息 + 产品明细” */
  function renderBiz(dlg) {
    var body = dlg.querySelector("#dlgBizBody");
    if (!body) return;
    bizTargets = bizTargetList();
    body.innerHTML =
      '<div class="dlg-sec">处理信息</div>' +
      '<div class="dlg-form"><label class="f span2"><span><i>*</i>处理类型</span><select data-biz-type>' +
        '<option value="">请选择处理类型</option>' +
        BIZ_TYPES.map(function (t, i) { return '<option value="' + t + '">' + (i + 1) + ". " + t + "</option>"; }).join("") +
      "</select></label>" +
      '<label class="f span4"><span><i>*</i>说明原因</span>' +
        '<div class="biz-reason-box">' +
          '<textarea data-biz-reason rows="2" maxlength="120" placeholder="请输入说明原因（必填，最多120字）"></textarea>' +
          '<button type="button" class="btn sm" data-biz-reason-all>应用到全部</button>' +
        "</div>" +
      "</label></div>" +
      '<div id="bizDetail"></div>';
    renderBizDetail(dlg, "");
  }

  function bizOtherOrders(r) {
    var list = window.ProtoStore ? window.ProtoStore.orders() : [];
    return list.filter(function (o) { return !o.archived && o.no !== r.no; });
  }

  function renderBizDetail(dlg, type) {
    var wrap = dlg.querySelector("#bizDetail");
    if (!wrap) return;
    if (!bizTargets.length) bizTargets = bizTargetList();
    var withDate = type === "加急订单" || type === "延期订单";
    var withAmount = type === "增加单量" || type === "减少单量";
    var isReduce = type === "减少单量";
    var withPause = type === "暂停订单" || type === "继续订单";
    var isSplit = type === "订单拆分";
    var isMerge = type === "订单合并";

    var doneOf = function (x) {
      var qty = Number(x.qty) || 0;
      return x.done == null ? 0 : Math.min(qty, Number(x.done) || 0);
    };

    var heads = ['<th style="width:50px">序号</th>'];
    if (isSplit) heads.push('<th style="width:44px">选择</th>');
    heads.push('<th style="width:110px">产品编码</th>', '<th>产品名称</th>', '<th style="width:64px">产品图片</th>',
      '<th style="width:160px">规格信息</th>', '<th style="width:106px">预计交货日期</th>',
      '<th style="width:70px">订单件数</th>', '<th style="width:74px">总未交数</th>',
      '<th style="width:70px">取消件数</th>', '<th style="width:70px">已交件数</th>', '<th style="width:70px">未交件数</th>',
      '<th style="width:70px">超交件数</th>', '<th style="width:70px">退货件数</th>', '<th style="width:88px">补货未交件数</th>');
    if (type === "退货补货") heads.push('<th style="width:88px">补货数量</th>');
    if (withAmount) {
      if (isReduce) heads.push('<th style="width:90px">可减少量</th>');
      heads.push('<th style="width:110px">' + (isReduce ? "减少单量" : "增加单量") + "</th>");
      heads.push('<th style="width:90px">总单量</th>');
    }
    if (withDate) heads.push('<th style="width:150px">' + (type === "加急订单" ? "加急日期" : "延期日期") + "</th>");
    if (withPause) heads.push('<th style="width:110px">操作</th>');
    heads.push('<th style="width:140px">说明原因</th>');
    var colspan = heads.length;

    var toolbar = "";
    if (withDate) {
      toolbar = '<div class="biz-date-all"><label>整列设置' + (type === "加急订单" ? "加急日期" : "延期日期") +
        '：<input type="date" data-biz-date-all></label>' +
        '<button type="button" class="btn sm" data-biz-apply-all>应用到全部</button></div>';
    }

    /* 切换处理类型会重建明细表，先记住已填写的逐行说明原因 */
    var prevReasons = {};
    Array.prototype.forEach.call(dlg.querySelectorAll("[data-biz-reason-row]"), function (inp) {
      prevReasons[inp.getAttribute("data-block") + ":" + inp.getAttribute("data-index")] = inp.value;
    });

    /* 每张订单一组：基础信息条在列头上方，下面紧跟该订单的产品明细表 */
    var blocks = "";
    bizTargets.forEach(function (r, bi) {
      var rows = Array.isArray(r.rows) ? r.rows : [];
      var rowHtml = !rows.length
        ? '<tr><td colspan="' + colspan + '"><div class="muted" style="padding:20px 0;text-align:center">暂无产品明细</div></td></tr>'
        : rows.map(function (x, i) {
          var qty = Number(x.qty) || 0;
          var done = doneOf(x);
          var c = rowCounts(x);
          var capacity = Math.max(0, qty - done);
          var tds = ["<td>" + (i + 1) + "</td>"];
          if (isSplit) tds.push('<td><input type="checkbox" data-biz-row data-block="' + bi + '" data-index="' + i + '"></td>');
          tds.push("<td>" + (window.protoBizProductCode ? window.protoBizProductCode(x.code) : esc(x.code)) + "</td>");
          tds.push("<td>" + esc(auditName(x.name)) + "</td>");
          tds.push('<td class="order-img">' + (window.protoBizProductImage ? window.protoBizProductImage(x.code, x.name) : "") + "</td>");
          tds.push("<td>" + esc(x.spec || "无") + "</td>");
          tds.push("<td>" + esc(x.due || r.due || "—") + "</td>");
          tds.push("<td>" + c.qty + "</td><td>" + c.totalUnshipped + "</td><td>" + c.canceled + "</td><td>" +
            c.shipped + "</td><td>" + c.unshipped + "</td><td>" + c.over + "</td><td>" + c.returned + "</td><td>" +
            c.replenish + "</td>");
          if (type === "退货补货") {
            tds.push('<td><input type="number" min="0" step="1" data-biz-replenish data-block="' + bi +
              '" data-index="' + i + '" style="width:100%;height:28px;border:1px solid #d9dee6;padding:0 6px;font-size:12px"></td>');
          }
          if (withAmount) {
            if (isReduce) tds.push("<td>" + capacity + "</td>");
            tds.push('<td><input type="number" min="0" step="1"' + (isReduce ? ' max="' + capacity + '"' : "") +
              ' data-biz-qty data-block="' + bi + '" data-index="' + i + '" data-base="' + qty +
              '" value="" style="width:100%;height:28px;border:1px solid #d9dee6;padding:0 6px;font-size:12px"></td>');
            tds.push('<td data-biz-total="' + i + '" data-block="' + bi + '">' + qty + "</td>");
          }
          if (withDate) {
            var dateVal = type === "加急订单" ? x.urgentDate || "" : x.delayDate || "";
            tds.push('<td><input type="date" data-biz-date data-block="' + bi + '" data-index="' + i +
              '" data-init="' + esc(dateVal) + '" value="' + esc(dateVal) +
              '" style="width:100%;height:28px;border:1px solid #d9dee6;padding:0 4px;font-size:12px"></td>');
          }
          if (withPause) {
            var paused = !!x.paused;
            tds.push('<td><button type="button" class="btn sm" data-biz-pause data-block="' + bi + '" data-index="' + i +
              '" data-paused="' + (paused ? "1" : "0") + '">' + (paused ? "继续生产" : "暂停生产") + "</button></td>");
          }
          var prevKey = bi + ":" + i;
          var rowReason = prevReasons[prevKey] != null ? prevReasons[prevKey] : (x.reason || "");
          tds.push('<td><input type="text" class="biz-row-reason" data-biz-reason-row data-block="' + bi +
            '" data-index="' + i + '" maxlength="60" placeholder="有操作内容时必填" value="' + esc(rowReason) + '"></td>');
          return "<tr>" + tds.join("") + "</tr>";
        }).join("");
      blocks += '<div class="biz-order-block">' +
        '<div class="biz-base-bar"><div class="biz-group-info">' +
          "<span><i>客户订单号</i><b>" +
            esc(window.protoCustomerNoOf ? window.protoCustomerNoOf(r) : (r.customerNo || r.no)) + "</b></span>" +
          "<span><i>客户名称</i><b>" + esc(r.customer || "—") + "</b></span>" +
          "<span><i>订单日期</i><b>" + esc(r.date || "—") + "</b></span>" +
          (bizTargets.length > 1 ? '<span class="biz-group-no">第 ' + (bi + 1) + " / " + bizTargets.length + " 张订单</span>" : "") +
        "</div></div>" +
        '<div class="twrap"><table class="biz-merge-table"><thead><tr>' + heads.join("") +
        "</tr></thead><tbody>" + rowHtml + "</tbody></table></div></div>";
    });

    var side = "";
    if (isMerge && bizTargets.length === 1) {
      var others = bizOtherOrders(bizTargets[0]);
      side = '<aside class="biz-side"><h4>选择订单</h4>' + (others.length ? others.map(function (o) {
        return '<label class="biz-order-item"><input type="checkbox" data-biz-order value="' + esc(o.no) + '">' +
          "<span><b>" + esc(o.customerNo || o.no) + "</b><em>" + esc(o.no) + "</em></span></label>";
      }).join("") : '<p class="muted">暂无可合并订单</p>') + "</aside>";
    }

    wrap.innerHTML =
      '<div class="dlg-sec">产品明细' +
        '<span class="subacts"><span class="muted">共 ' + bizTargets.length + " 张订单" +
        (isSplit ? "，勾选要拆出的产品行" : isMerge ? "，勾选要合并到本单的订单" : "") + "</span></span></div>" +
      toolbar +
      '<div class="biz-split"><div class="biz-blocks">' + blocks + "</div>" + side + "</div>";
  }


  function bizPayload(type, bi, dlg) {
    var payload = { type: type };
    if (!dlg) return payload;
    var vals = function (attr, fn) {
      var sel = "[" + attr + '][data-block="' + bi + '"]';
      return Array.prototype.map.call(dlg.querySelectorAll(sel), fn);
    };
    if (type === "增加单量" || type === "减少单量") {
      payload.amounts = vals("data-biz-qty", function (i) { return Number(i.value) || 0; });
    } else if (type === "暂停订单" || type === "继续订单") {
      payload.paused = vals("data-biz-pause", function (b) { return b.getAttribute("data-paused") === "1"; });
    } else if (type === "加急订单" || type === "延期订单") {
      payload.dates = vals("data-biz-date", function (i) { return i.value; });
    } else if (type === "退货补货") {
      payload.replenishes = vals("data-biz-replenish", function (i) { return Number(i.value) || 0; });
    } else if (type === "订单合并") {
      payload.orderNos = Array.prototype.map.call(dlg.querySelectorAll("[data-biz-order]:checked"), function (i) {
        return i.value;
      });
    } else if (type === "订单拆分") {
      payload.rowIndexes = vals("data-biz-row", function (i) { return Number(i.getAttribute("data-index")); });
    }
    payload.rowReasons = vals("data-biz-reason-row", function (i) { return i.value.trim(); });
    return payload;
  }

  /* 业务审核：当前订单的处理明细，逐条选择审核结果并填写审核说明 */
  function auditName(name) {
    if (window.protoProductName) return window.protoProductName(name);
    var text = String(name == null ? "—" : name).replace(/^\s*\d{4,}[\s\-—]*/, "").trim();
    return text || String(name == null ? "—" : name);
  }

  function renderBizAuditList(dlg) {
    var body = dlg.querySelector("#bizAuditListBody");
    if (!body) return;
    var r = window.protoCurrentRecord || {};
    var logs = Array.isArray(r.bizLogs) ? r.bizLogs : [];
    var heads = '<th style="width:40px">序号</th><th style="width:100px">产品编码</th><th style="width:140px">产品名称</th><th style="width:56px">产品图片</th>' +
      '<th style="width:100px">规格信息</th><th style="width:58px">订单件数</th>' +
      '<th style="width:62px">总未交数</th><th style="width:58px">取消件数</th><th style="width:58px">已交件数</th>' +
      '<th style="width:58px">未交件数</th><th style="width:58px">超交件数</th><th style="width:58px">退货件数</th>' +
      '<th style="width:76px">补货未交件数</th><th style="width:66px">处理类型</th>' +
      '<th style="width:120px">处理内容</th><th style="width:90px">说明原因</th><th style="width:64px">审核状态</th>' +
      '<th style="width:104px">审核结果</th><th style="width:100px">审核说明</th>';
    var rows = logs.map(function (log, i) {
      var info = window.protoBizLogInfo ? window.protoBizLogInfo(log) : { type: log.type, codes: [], names: [], specs: [], qty: 0, content: "—", audit: "待审核" };
      var c = logCounts(r, log);
      var tone = info.audit === "已审核" ? "pass" : info.audit === "不通过" ? "reject" : "wait";
      var pending = info.audit === "待审核";
      var rowReasons = (info.reasons || []).filter(function (v) { return v; });
      var reasonText = rowReasons.length ? rowReasons.join("；") : (log.reason || "—");
      var resultCell = pending
        ? '<label class="biz-audit-radio"><input type="radio" name="bizAuditRow' + i + '" value="pass" checked>通过' +
          '<input type="radio" name="bizAuditRow' + i + '" value="fail">不通过</label>'
        : '<span class="muted">—</span>';
      var noteCell = pending
        ? '<input type="text" class="biz-audit-note" data-biz-audit-note placeholder="请输入审核说明（选填）">'
        : '<span class="muted">—</span>';
      return '<tr' + (pending ? ' data-biz-audit-row="' + i + '"' : "") + "><td>" + (i + 1) + "</td>" +
        "<td>" + esc(info.codes.join("、")) + "</td><td>" + esc(info.names.map(auditName).join("、")) + "</td>" +
        '<td class="order-img">' + (window.protoBizProductImage ? window.protoBizProductImage(info.codes[0], info.names[0]) : "") + "</td>" +
        "<td>" + esc(info.specs.join("、")) + "</td><td>" + info.qty + "</td>" +
        "<td>" + c.totalUnshipped + "</td><td>" + c.canceled + "</td><td>" + c.shipped + "</td>" +
        "<td>" + c.unshipped + "</td><td>" + c.over + "</td><td>" + c.returned + "</td><td>" + c.replenish + "</td>" +
        "<td>" + esc(info.type) + "</td>" +
        "<td>" + esc(info.content) + "</td><td>" + esc(reasonText) +
        '</td><td><span class="biz-audit ' + tone + '">' + esc(info.audit) + "</span></td>" +
        "<td>" + resultCell + "</td><td>" + noteCell + "</td></tr>";
    }).join("");
    var baseBar = '<div class="biz-base-bar"><div class="biz-group-info">' +
      "<span><i>客户订单号</i><b>" +
        esc(window.protoCustomerNoOf ? window.protoCustomerNoOf(r) : (r.customerNo || r.no || "—")) + "</b></span>" +
      "<span><i>客户名称</i><b>" + esc(r.customer || "—") + "</b></span>" +
      "<span><i>订单日期</i><b>" + esc(r.date || "—") + "</b></span>" +
      "</div></div>";
    var pendingCount = logs.filter(function (log) { return (log.audit || "待审核") === "待审核"; }).length;
    body.innerHTML =
      '<div class="dlg-sec">处理明细<span class="subacts" style="display:none"><span class="muted">待审核 ' + pendingCount + " 条，已审核记录不可重复审核</span></span></div>" +
      baseBar +
      '<div class="twrap biz-audit-wrap"><table class="biz-audit-table"><thead><tr>' + heads + "</tr></thead><tbody>" +
      (rows || '<tr><td colspan="19"><div class="muted" style="padding:30px 0;text-align:center">暂无处理信息</div></td></tr>') +
      "</tbody></table></div>";
  }

  /* 催单信息：与业务审核完全独立的弹窗，按订单产品逐行填写反馈时间/反馈说明 */
  function orderByNo(no) {
    var list = window.ProtoStore ? window.ProtoStore.orders() : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].no === no) return list[i];
    }
    return window.protoCurrentRecord || list[0] || null;
  }

  function renderUrge(dlg, payload) {
    var body = dlg.querySelector("#dlgUrgeBody");
    if (!body) return;
    payload = payload || {};
    var readonly = !!payload.readonly;
    var r = orderByNo(payload.no) || {};
    var rows = Array.isArray(r.rows) ? r.rows : [];
    var feedback = Array.isArray(payload.feedback) ? payload.feedback : [];
    var heads = '<th style="width:44px">序号</th><th style="width:96px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th>' +
      '<th style="width:110px">规格信息</th><th style="width:64px">订单件数</th>' +
      '<th style="width:70px">总未交数</th><th style="width:66px">取消件数</th><th style="width:66px">已交件数</th>' +
      '<th style="width:66px">未交件数</th><th style="width:66px">超交件数</th><th style="width:66px">退货件数</th>' +
      '<th style="width:86px">补货未交件数</th><th style="width:66px">处理类型</th>' +
      '<th style="width:100px">说明原因</th><th style="width:150px">反馈完成时间</th><th style="width:180px">反馈说明</th>';
    var bodyRows = rows.length ? rows.map(function (x, i) {
      var fb = feedback[i] || {};
      var c = rowCounts(x);
      var timeCell = readonly
        ? "<span>" + esc(fb.time ? String(fb.time).replace("T", " ") : "—") + "</span>"
        : '<input type="datetime-local" step="60" data-urge-time data-index="' + i + '" value="' + esc(fb.time || "") +
          '" style="width:100%;height:26px;border:1px solid #d9dee6;padding:0 4px;font-size:12px">';
      var noteCell = readonly
        ? "<span>" + esc(fb.note || "—") + "</span>"
        : '<input type="text" maxlength="50" data-urge-note data-index="' + i + '" value="' + esc(fb.note || "") +
          '" placeholder="填写反馈完成时间后必填（最多50字）" style="width:100%;height:26px;border:1px solid #d9dee6;padding:0 6px;font-size:12px">';
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(x.code) + "</td><td>" + esc(auditName(x.name)) + "</td>" +
        '<td class="order-img">' + (window.protoBizProductImage ? window.protoBizProductImage(x.code, x.name) : "") + "</td>" +
        "<td>" + esc(x.spec || "无") + "</td><td>" + c.qty + "</td>" +
        "<td>" + c.totalUnshipped + "</td><td>" + c.canceled + "</td><td>" + c.shipped + "</td>" +
        "<td>" + c.unshipped + "</td><td>" + c.over + "</td><td>" + c.returned + "</td><td>" + c.replenish + "</td>" +
        "<td>催单</td>" +
        "<td>" + esc(x.reason || payload.reason || "客户催单") + "</td><td>" + timeCell + "</td><td>" + noteCell + "</td></tr>";
    }).join("") : '<tr><td colspan="17"><div class="muted" style="padding:26px 0;text-align:center">暂无催单明细</div></td></tr>';
    var baseBar = '<div class="biz-base-bar"><div class="biz-group-info">' +
      "<span><i>客户订单号</i><b>" +
        esc(window.protoCustomerNoOf ? window.protoCustomerNoOf(r) : (r.customerNo || r.no || "—")) + "</b></span>" +
      "<span><i>客户名称</i><b>" + esc(r.customer || "—") + "</b></span>" +
      "<span><i>订单日期</i><b>" + esc(r.date || "—") + "</b></span>" +
      "</div></div>";
    body.innerHTML =
      '<div class="dlg-sec">催单明细<span class="subacts"><span class="muted">' +
      (readonly ? "催单反馈信息（仅查看）" : "请填写反馈完成时间与反馈说明") + "</span></span></div>" +
      baseBar +
      '<div class="twrap biz-audit-wrap"><table class="biz-audit-table"><thead><tr>' + heads +
      "</tr></thead><tbody>" + bodyRows + "</tbody></table></div>";
    var submitBtn = dlg.querySelector("[data-urge-submit]");
    if (submitBtn) submitBtn.style.display = readonly ? "none" : "";
  }

  function openUrge(payload) {
    var dlg = document.getElementById("dlg-urge");
    if (!dlg) return;
    closeAll();
    dlg.__payload = payload || {};
    renderUrge(dlg, dlg.__payload);
    dlg.classList.add("open");
  }
  window.protoOpenUrge = openUrge;

  function submitUrge() {
    var dlg = document.getElementById("dlg-urge");
    if (!dlg) return false;
    var payload = dlg.__payload || {};
    if (payload.readonly) {
      if (window.protoToast) window.protoToast("催单反馈信息仅可查看");
      return false;
    }
    var r = orderByNo(payload.no) || {};
    var rows = Array.isArray(r.rows) ? r.rows : [];
    if (!rows.length) {
      if (window.protoToast) window.protoToast("暂无催单明细");
      return false;
    }
    var times = dlg.querySelectorAll("[data-urge-time]");
    var notes = dlg.querySelectorAll("[data-urge-note]");
    var feedback = [];
    var missing = 0;
    var missingNote = null;
    for (var i = 0; i < rows.length; i++) {
      var t = times[i] ? times[i].value : "";
      var n = notes[i] ? notes[i].value.trim() : "";
      if (!t) { missing += 1; continue; }
      /* 填写了反馈完成时间，反馈说明即必填 */
      if (!n && !missingNote) missingNote = notes[i];
      feedback.push({ time: t, note: n });
    }
    if (missing) {
      if (window.protoToast) window.protoToast("请填写每一行的反馈完成时间");
      return false;
    }
    if (missingNote) {
      if (window.protoToast) window.protoToast("已填写反馈完成时间，请补充反馈说明");
      missingNote.focus();
      return false;
    }
    /* 催单回复同步写入该订单的处理信息，详情【处理信息】页签可查看 */
    var stored = window.ProtoStore ? window.ProtoStore.orders() : [];
    var target = null;
    var key = payload.no || r.no || "";
    for (var k = 0; k < stored.length; k++) {
      var o = stored[k];
      var custNo = window.protoCustomerNoOf ? window.protoCustomerNoOf(o) : (o.customerNo || o.no);
      if (o.no === key || o.customerNo === key || custNo === key) { target = o; break; }
    }
    if (target) {
      var now = new Date();
      var pad = function (v) { return v < 10 ? "0" + v : "" + v; };
      var stamp = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + " " +
        pad(now.getHours()) + ":" + pad(now.getMinutes());
      target.bizLogs = Array.isArray(target.bizLogs) ? target.bizLogs : [];
      /* 已有未反馈的催单记录时，把反馈补到同一条记录，避免出现两条重复催单 */
      var urgeLog = null;
      for (var u = target.bizLogs.length - 1; u >= 0; u--) {
        var lg = target.bizLogs[u];
        if (lg && lg.type === "催单" && !(Array.isArray(lg.urges) && lg.urges.length)) { urgeLog = lg; break; }
      }
      var fbRows = (target.rows && target.rows.length ? target.rows : rows).map(function (x, i) {
        return {
          code: x.code, name: x.name, spec: x.spec || "无", qty: Number(x.qty) || 0,
          reason: feedback[i].note || "客户催单"
        };
      });
      if (urgeLog) {
        urgeLog.urges = feedback;
        urgeLog.rows = fbRows;
        urgeLog.audit = "已审核";
        urgeLog.auditor = "王五";
        urgeLog.auditTime = stamp;
        urgeLog.auditOpinion = "催单反馈已记录";
      } else {
        target.bizLogs.push({
          type: "催单",
          time: stamp,
          operator: "张三",
          audit: "已审核",
          auditor: "王五",
          auditTime: stamp,
          auditOpinion: "催单反馈已记录",
          urges: feedback,
          rows: fbRows
        });
      }
      if (typeof window.ProtoStore.saveOrders === "function") window.ProtoStore.saveOrders(stored);
      /* 立即刷新当前订单详情并切到处理信息，避免需手动刷新才看到反馈 */
      if (window.protoRefreshOrder) window.protoRefreshOrder(target.no, "process");
    }
    var api = window.parent && window.parent.__todoApi;
    if (api && typeof api.add === "function") {
      api.add({
        id: "urge_" + Date.now(),
        type: "催单",
        tone: "orange",
        title: "催单信息已反馈",
        desc: rows.length + " 个产品 · 反馈完成时间 " + String(feedback[0].time).replace("T", " "),
        no: r.no || payload.no || "—",
        time: "刚刚",
        status: "unread",
        readonly: true,
        slug: "customer-order-proto",
        feedback: feedback
      });
      if (payload.todoId && typeof api.complete === "function") api.complete(payload.todoId);
    }
    return true;
  }

  /* 待办中心跳转后自动打开催单信息弹窗 */
  function autoOpenUrge() {
    var raw = "";
    try {
      raw = sessionStorage.getItem("proto_urge_payload") || "";
      if (raw) sessionStorage.removeItem("proto_urge_payload");
    } catch (e) { return; }
    if (!raw) return;
    try { openUrge(JSON.parse(raw)); } catch (e) { /* 忽略非法缓存 */ }
  }
  if (document.readyState === "complete") setTimeout(autoOpenUrge, 90);
  else window.addEventListener("load", function () { setTimeout(autoOpenUrge, 90); });

  /* 真实收货流水样例：按产品编码给出演示发货记录，人名按脱敏规则使用占位名 */
  var DELIVERY_DEMO = {
    "160128": [
      { flow: "FH202612080009", creator: "张三", time: "2026-12-08 09:37:21", from: "客户", company: "安盛华集团", receiver: "李四", qty: 56, net: "56.00", gross: "56.00", weigh: "授权手输", note: "首批单", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040072", creator: "李四", time: "2026-12-04 13:37:59", from: "客户", company: "安盛华集团", receiver: "王五", qty: 40, net: "197.62", gross: "437.29", weigh: "自动称重", note: "首批单", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040029", creator: "王五", time: "2026-12-04 08:43:02", from: "客户", company: "安盛华集团", receiver: "王五", qty: 36, net: "117.24", gross: "319.52", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040024", creator: "赵六", time: "2026-12-04 08:42:21", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 25, net: "64.25", gross: "299.18", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040021", creator: "赵六", time: "2026-12-04 08:41:58", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 23, net: "46.86", gross: "281.51", weigh: "自动称重", note: "补发", status: "已交收", stamp: "足金999" }
    ],
    "160129": [
      { flow: "FH202612080012", creator: "张三", time: "2026-12-08 10:12:36", from: "客户", company: "安盛华集团", receiver: "李四", qty: 40, net: "103.20", gross: "258.40", weigh: "自动称重", note: "首批单", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040070", creator: "李四", time: "2026-12-04 15:26:08", from: "客户", company: "安盛华集团", receiver: "王五", qty: 24, net: "59.04", gross: "246.18", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040028", creator: "王五", time: "2026-12-04 08:43:02", from: "客户", company: "安盛华集团", receiver: "王五", qty: 23, net: "46.86", gross: "281.51", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040023", creator: "赵六", time: "2026-12-04 08:42:21", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 18, net: "44.28", gross: "240.66", weigh: "自动称重", note: "客户自提", status: "部分交收", stamp: "足金999" },
      { flow: "FH202612040019", creator: "周八", time: "2026-12-04 08:40:55", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 15, net: "36.90", gross: "232.40", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" }
    ],
    "120066": [
      { flow: "FH202612050018", creator: "张三", time: "2026-12-05 09:12:40", from: "客户", company: "安盛华集团", receiver: "李四", qty: 25, net: "61.25", gross: "218.60", weigh: "自动称重", note: "首批单", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040031", creator: "李四", time: "2026-12-04 16:08:12", from: "客户", company: "安盛华集团", receiver: "王五", qty: 20, net: "49.00", gross: "203.45", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040026", creator: "赵六", time: "2026-12-04 08:42:45", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 15, net: "36.75", gross: "192.30", weigh: "自动称重", note: "客户自提", status: "部分交收", stamp: "足金999" }
    ],
    "120042": [
      { flow: "FH202612040045", creator: "张三", time: "2026-12-04 11:20:36", from: "客户", company: "安盛华集团", receiver: "李四", qty: 40, net: "88.40", gross: "296.50", weigh: "自动称重", note: "首批单", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040038", creator: "王五", time: "2026-12-04 09:05:18", from: "客户", company: "安盛华集团", receiver: "王五", qty: 30, net: "66.30", gross: "274.80", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040030", creator: "赵六", time: "2026-12-04 08:43:20", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 18, net: "39.78", gross: "251.40", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" },
      { flow: "FH202612040022", creator: "周八", time: "2026-12-04 08:41:10", from: "客户", company: "安盛华集团", receiver: "陈七", qty: 12, net: "26.52", gross: "238.75", weigh: "自动称重", note: "—", status: "已交收", stamp: "足金999" }
    ]
  };

  /* 总交货数量：每个产品先展示基础信息，再列该产品的对外发货记录 */
  function deliveryShipments(order, row, shipped, bi) {
    if (shipped <= 0) return [];
    var demo = DELIVERY_DEMO[String(row.code || "")];
    if (demo) {
      return demo.map(function (s) {
        var o = {};
        for (var k in s) o[k] = s[k];
        o.related = order.no || "—";
        return o;
      });
    }
    var first = Math.max(1, Math.round(shipped * 0.6));
    var second = shipped - first;
    var parts = [{ qty: first, idx: 0 }];
    if (second > 0) parts.push({ qty: second, idx: 1 });
    return parts.map(function (p) {
      var tail = String(order.no || "").slice(-4) || "0000";
      return {
        flow: "SH" + String(order.date || "2026-12-04").replace(/-/g, "") + tail + (bi + 1) + (p.idx + 1),
        creator: p.idx ? "李四" : "张三",
        time: (order.date || "2026-12-04") + " " + (p.idx ? "15:26" : "09:48"),
        from: order.customer || "安盛华集团",
        company: "深圳市安盛华首饰制造有限公司",
        receiver: p.idx ? "王五" : "李四",
        qty: p.qty,
        net: (p.qty * 3.2).toFixed(2),
        gross: (p.qty * 3.26).toFixed(2),
        weigh: p.idx ? "手工称重" : "自动称重",
        note: p.idx ? "客户自提" : "—",
        status: p.idx ? "部分交收" : "已交收",
        related: order.no || "—",
        stamp: /^1/.test(String(row.code || "")) ? "足金999" : "Au750"
      };
    });
  }

  function renderDeliveryTotal(dlg) {
    var body = dlg.querySelector("#dlgDeliveryBody");
    if (!body) return;
    var r = window.protoCurrentRecord || {};
    var rows = Array.isArray(r.rows) ? r.rows : [];
    var shippedList = window.protoShippedByRow ? window.protoShippedByRow(r) : [];
    var totalSent = 0;
    var blocks = rows.map(function (x, bi) {
      var qty = Number(x.qty) || 0;
      var shipped = shippedList[bi] != null ? shippedList[bi] : Math.min(qty, Number(x.shipped) || 0);
      totalSent += shipped;
      var recs = deliveryShipments(r, x, shipped, bi);
      var recRows = recs.length ? recs.map(function (s, si) {
        var tone = s.status === "已交收" ? "pass" : "wait";
        return "<tr><td>" + esc(s.flow) + "</td><td>" + esc(s.creator) + "</td><td>" + esc(s.time) +
          "</td><td>" + esc(s.from) + "</td><td>" + esc(s.company) + "</td><td>" + esc(s.receiver) +
          "</td><td>" + s.qty + "</td><td>" + s.net + "</td><td>" + s.gross + "</td><td>" + esc(s.weigh) +
          "</td><td>" + esc(s.note) + '</td><td><span class="biz-audit ' + tone + '">' + esc(s.status) +
          "</span></td><td>" + esc(s.related) + "</td><td>" + esc(s.stamp) +
          '</td><td class="dt-acts">' +
          '<button type="button" class="btn sm" data-pv-pic="1" data-pv-code="' + esc(x.code) + '" data-pv-flow="' + esc(s.flow) + '">图片</button>' +
          '<button type="button" class="btn sm" data-pv-video="1" data-pv-code="' + esc(x.code) + '" data-pv-flow="' + esc(s.flow) + '">视频</button>' +
          '<button type="button" class="btn sm" data-toast="查看发货详情">详情</button>' +
          "</td></tr>";
      }).join("") : '<tr><td colspan="15"><div class="muted" style="padding:18px 0;text-align:center">暂无发货记录</div></td></tr>';

      return '<div class="dt-block">' +
        '<div class="dt-prod">' +
          '<span class="dt-thumb">' + (window.protoBizProductImage ? window.protoBizProductImage(x.code, x.name) : "") + "</span>" +
          '<div class="dt-prod-main">' +
            "<div><i>产品编码</i><b>" + (window.protoBizProductCode ? window.protoBizProductCode(x.code) : esc(x.code)) + "</b></div>" +
            "<div><i>产品名称</i><b>" + esc(auditName(x.name)) + "</b></div>" +
            "<div><i>产品规格</i><b>" + esc(x.spec || "无") + "</b></div>" +
          "</div>" +
          '<div class="dt-prod-side"><i>累计交货</i><b>' + shipped + '</b><em>/ ' + qty + " 件</em></div>" +
        "</div>" +
        '<div class="twrap"><table class="dt-table"><thead><tr>' +
          '<th style="width:150px">收货流水</th><th style="width:72px">创建人</th><th style="width:140px">创建时间</th>' +
          '<th style="width:120px">来货对象</th><th style="width:190px">公司名称</th><th style="width:80px">交收人员</th>' +
          '<th style="width:72px">数量/件</th><th style="width:80px">净重/克</th><th style="width:80px">总重/克</th>' +
          '<th style="width:90px">称重方式</th><th style="width:100px">备注</th><th style="width:80px">单据状态</th>' +
          '<th style="width:150px">关联单号</th><th style="width:90px">字印内容</th><th style="width:180px">操作</th>' +
        "</tr></thead><tbody>" + recRows + "</tbody></table></div></div>";
    }).join("");

    body.innerHTML =
      '<div class="dlg-sec">交货明细<span class="subacts"><span class="muted">共 ' + rows.length +
        " 个产品 · 总交货 " + totalSent + " 件</span></span></div>" +
      (blocks || '<div class="empty" style="padding:40px 0;text-align:center">暂无产品明细</div>');
  }

  /* ===== 发货记录：图片预览 / 视频 ===== */
  var PV_IMAGES = [];
  var PV_INDEX = 0;
  var VD = { timer: null, sec: 0, total: 31, playing: false };

  function pvSrc(code) {
    return window.protoProductImageSrc ? window.protoProductImageSrc(code) : "";
  }

  function fmtTime(s) {
    return ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);
  }

  function renderPvStage() {
    var stage = document.getElementById("pvStage");
    var strip = document.getElementById("pvStrip");
    if (!stage || !strip) return;
    var total = PV_IMAGES.length;
    stage.innerHTML = total
      ? '<img src="' + PV_IMAGES[PV_INDEX] + '" alt="摆盘图片预览">'
      : '<span class="pv-empty">暂无图片</span>';
    strip.innerHTML = total ? PV_IMAGES.map(function (src, i) {
      return '<button type="button" class="pv-thumb' + (i === PV_INDEX ? " on" : "") +
        '" data-pv-index="' + i + '"><img src="' + src + '" alt="摆盘图片缩略图 ' + (i + 1) + '"></button>';
    }).join("") : "";
  }

  function openPicPreview(code) {
    var m = document.getElementById("dlg-pic-preview");
    if (!m) return;
    closeAll();
    var src = pvSrc(code);
    PV_IMAGES = src ? [src] : [];
    PV_INDEX = 0;
    renderPvStage();
    m.classList.add("open");
  }

  function renderVideoBar() {
    var fill = document.getElementById("vdFill");
    var time = document.getElementById("vdTime");
    if (fill) fill.style.width = (VD.sec / VD.total * 100) + "%";
    if (time) time.textContent = fmtTime(VD.sec) + " / " + fmtTime(VD.total);
  }

  function pauseVideo() {
    if (!VD) return;
    if (VD.timer) { clearInterval(VD.timer); VD.timer = null; }
    VD.playing = false;
    var btn = document.getElementById("vdPlay");
    if (btn) btn.textContent = "▶";
  }

  function playVideo() {
    if (VD.sec >= VD.total) VD.sec = 0;
    VD.playing = true;
    var btn = document.getElementById("vdPlay");
    if (btn) btn.textContent = "❚❚";
    if (VD.timer) clearInterval(VD.timer);
    VD.timer = setInterval(function () {
      VD.sec += 1;
      if (VD.sec >= VD.total) {
        VD.sec = VD.total;
        renderVideoBar();
        pauseVideo();
        return;
      }
      renderVideoBar();
    }, 1000);
    renderVideoBar();
  }

  function openVideo(code) {
    var m = document.getElementById("dlg-video");
    if (!m) return;
    closeAll();
    var stage = document.getElementById("vdStage");
    var src = pvSrc(code);
    if (stage) {
      stage.innerHTML = src
        ? '<img src="' + src + '" alt="录屏视频画面">'
        : '<span class="vd-empty">暂无视频</span>';
    }
    VD.sec = 0;
    renderVideoBar();
    m.classList.add("open");
    playVideo();
  }

  function open(id) {
    closeAll();
    var m = document.getElementById(id);
    if (!m) return;
    if (id === "dlg-audit") {
      var pass = m.querySelector('input[name="auditResult"][value="pass"]');
      if (pass) pass.checked = true;
      var opinion = m.querySelector("textarea");
      if (opinion) opinion.value = "";
    }
    if (id === "dlg-cancel-audit") {
      var cpass = m.querySelector('input[name="cancelAuditResult"][value="pass"]');
      if (cpass) cpass.checked = true;
      var reason = m.querySelector("textarea");
      if (reason) reason.value = "";
    }
    if (id === "dlg-biz-audit") {
      var bpass = m.querySelector('input[name="bizAuditResult"][value="pass"]');
      if (bpass) bpass.checked = true;
      var bnote = m.querySelector("textarea");
      if (bnote) bnote.value = "";
    }
    if (id === "dlg-biz") renderBiz(m);
    if (id === "dlg-biz-audit-list") renderBizAuditList(m);
    if (id === "dlg-delivery-total") renderDeliveryTotal(m);
    m.classList.add("open");
  }
  window.protoOpenDialog = open;

  /* 待办中心「处理」直达：消费一次性标记并打开业务审核 */
  function autoOpenBizAudit() {
    var target = "";
    try {
      target = sessionStorage.getItem("proto_biz_audit_target") || "";
      if (target) sessionStorage.removeItem("proto_biz_audit_target");
    } catch (e) { return; }
    if (!target) return;
    if (window.protoOpenBizAuditFor) window.protoOpenBizAuditFor(target);
  }
  if (document.readyState === "complete") setTimeout(autoOpenBizAudit, 80);
  else window.addEventListener("load", function () { setTimeout(autoOpenBizAudit, 80); });

  var CELL = 'style="width:100%;height:26px;border:1px solid #d9dee6;padding:0 6px;font-size:12px"';
  function cell(field, placeholder) {
    return '<input data-field="' + field + '" placeholder="' + placeholder + '" ' + CELL + ">";
  }

  function addProductRow(btn) {
    var tbody = btn.closest(".dlg").querySelector("tbody");
    if (!tbody) return;
    var empty = tbody.querySelector("td[colspan]");
    if (empty) empty.parentNode.remove();
    var no = tbody.querySelectorAll("tr").length + 1;
    var tr = document.createElement("tr");
    tr.innerHTML = "<td>" + no + "</td>" +
      "<td>" + cell("code", "产品编码") + "</td>" +
      "<td>" + cell("name", "产品名称") + "</td>" +
      "<td>" + cell("custCode", "客户产品编码") + "</td>" +
      "<td>" + cell("spec", "规格信息") + "</td>" +
      "<td>" + cell("mark", "字印内容") + "</td>" +
      "<td>" + cell("qty", "数量") + "</td>" +
      "<td>" + cell("due", "交货日期") + "</td>" +
      "<td>" + cell("price", "工价") + "</td>" +
      "<td>" + cell("mode", "合作方式") + "</td>" +
      "<td>" + cell("weight", "预计重量") + "</td>" +
      '<td><a class="link" data-row-del>删除</a></td>';
    tbody.appendChild(tr);
  }

  function resetNew(dlg) {
    dlg.querySelectorAll(".dlg-form input").forEach(function (i) { i.value = ""; });
    dlg.querySelector(".dlg-form select").selectedIndex = 0;
    var date = dlg.querySelectorAll(".dlg-form input")[1];
    if (date) date.value = "2026-12-07";
    dlg.querySelector("tbody").innerHTML =
      '<tr><td colspan="12"><div class="muted" style="padding:36px 0;text-align:center">暂无数据</div></td></tr>';
  }

  function submitNew() {
    var dlg = document.getElementById("dlg-new");
    var customer = dlg.querySelector(".dlg-form select").value;
    var ins = dlg.querySelectorAll(".dlg-form input");
    var contact = ins[0].value.trim();
    var date = ins[1].value.trim();
    var no = ins[2].value.trim();
    var note = ins[3] ? ins[3].value.trim() : "";
    var toast = window.protoToast || function () {};

    if (customer.indexOf("请选择") === 0) { toast("请选择客户名称"); return false; }
    if (!date) { toast("请填写发单日期"); return false; }
    if (!no) { toast("请填写客户订单号"); return false; }

    var rows = Array.prototype.slice.call(dlg.querySelectorAll("tbody tr")).map(function (tr) {
      var o = {};
      tr.querySelectorAll("[data-field]").forEach(function (i) {
        o[i.getAttribute("data-field")] = i.value.trim();
      });
      return o;
    }).filter(function (o) {
      return o.code || o.name || o.qty;
    }).map(function (o) {
      return {
        custCode: o.custCode || "/", code: o.code || "-", name: o.name || "-",
        spec: o.spec || "无", qty: Number(o.qty || 0), due: o.due || date
      };
    });

    var qty = rows.reduce(function (a, b) { return a + b.qty; }, 0);
    var due = rows[0] ? rows[0].due : date;
    if (window.protoAddOrder) {
      var created = window.protoAddOrder({ no: no, customer: customer, contact: contact, date: date, due: due, note: note, qty: qty, rows: rows });
      if (!created) return false;
    }
    resetNew(dlg);
    return true;
  }

  function selectedOrderNos() {
    var cards = Array.prototype.slice.call(document.querySelectorAll("#cards .card-item"));
    var nos = [];
    cards.forEach(function (card) {
      var ck = card.querySelector(".ck");
      if (!ck || !ck.checked) return;
      var index = cards.indexOf(card);
      var data = window.__customerOrderVue
        ? window.__customerOrderVue.getOrders()
        : (window.ProtoStore && window.ProtoStore.orders());
      if (data && data[index]) nos.push(data[index].no);
    });
    return nos;
  }

  function openBatchAudit() {
    var nos = selectedOrderNos();
    if (!nos.length) {
      if (window.protoToast) window.protoToast("请先勾选需要审核的订单；单条审核请使用详情中的“审核”按钮");
      return;
    }
    var orders = window.ProtoStore.orders();
    var eligible = [], skipped = [];
    nos.forEach(function (no) {
      var order = orders.filter(function (o) { return o.no === no; })[0];
      if (!order) return;
      var status = window.UiStandard ? window.UiStandard.canonical(order.audit) : order.audit;
      if (status === "待审核" || status === "不通过") eligible.push(order);
      else skipped.push({ label: order.no, reason: status === "已审核" ? "已审核；如需修改请先取消审核" : "当前状态不可审核" });
    });
    if (!eligible.length) {
      if (window.protoToast) window.protoToast("所选订单均不可审核" + (skipped.length ? "：" + skipped.map(function (x) { return x.label; }).join("、") : ""));
      return;
    }
    if (!window.ProtoUI) {
      if (window.protoToast) window.protoToast("审核组件未加载");
      return;
    }
    window.ProtoUI.audit({
      count: nos.length, skip: skipped.length, skipDetails: skipped,
      onSubmit: function (pass, opinion) {
        var ok = 0, failures = [];
        eligible.forEach(function (order) {
          var result = window.ProtoStore.transition("audit", order.no, { pass: pass, opinion: opinion });
          if (result.ok) ok++; else failures.push(order.no + "：" + result.message);
        });
        if (window.protoRenderCards) window.protoRenderCards();
        if (window.protoRefreshCurrent) window.protoRefreshCurrent();
        if (window.protoToast) window.protoToast("已处理 " + ok + " 条订单" + (skipped.length ? "，跳过 " + skipped.length + " 条" : "") + (failures.length ? "，失败 " + failures.length + " 条" : ""));
      }
    });
  }

  document.addEventListener("click", function (e) {
    var reasonAll = e.target.closest("[data-biz-reason-all]");
    if (reasonAll) {
      var bizDlg = document.getElementById("dlg-biz");
      var src = bizDlg && bizDlg.querySelector("[data-biz-reason]");
      var val = src ? src.value.trim() : "";
      if (bizDlg) {
        Array.prototype.forEach.call(bizDlg.querySelectorAll("[data-biz-reason-row]"), function (inp) {
          inp.value = val;
        });
      }
      if (window.protoToast) window.protoToast(val ? "已应用到全部产品" : "已清空全部说明原因");
      return;
    }
    var trigger = e.target.closest("[data-dialog]");
    if (trigger) {
      e.preventDefault();
      if (trigger.getAttribute("data-dialog") === "audit" && trigger.id === "btnBatchAuditOrders") {
        openBatchAudit();
        return;
      }
      open("dlg-" + trigger.getAttribute("data-dialog"));
      return;
    }
    if (e.target.closest("[data-close]") || e.target.classList.contains("dlg-mask")) {
      closeAll();
      return;
    }
    var picBtn = e.target.closest("[data-pv-pic]");
    if (picBtn) {
      openPicPreview(picBtn.getAttribute("data-pv-code"));
      return;
    }
    var vidBtn = e.target.closest("[data-pv-video]");
    if (vidBtn) {
      openVideo(vidBtn.getAttribute("data-pv-code"));
      return;
    }
    var pvNav = e.target.closest("[data-pv-nav]");
    if (pvNav) {
      if (PV_IMAGES.length <= 1) {
        if (window.protoToast) window.protoToast("当前记录仅 1 张图片");
        return;
      }
      PV_INDEX = (PV_INDEX + Number(pvNav.getAttribute("data-pv-nav")) + PV_IMAGES.length) % PV_IMAGES.length;
      renderPvStage();
      return;
    }
    var pvThumb = e.target.closest("[data-pv-index]");
    if (pvThumb) {
      PV_INDEX = Number(pvThumb.getAttribute("data-pv-index")) || 0;
      renderPvStage();
      return;
    }
    if (e.target.closest("#vdPlay")) {
      if (VD.playing) pauseVideo(); else playVideo();
      return;
    }
    if (e.target.closest("[data-row-add]")) {
      addProductRow(e.target.closest("[data-row-add]"));
      return;
    }
    if (e.target.closest("[data-row-del]")) {
      var tr = e.target.closest("tr");
      if (tr) tr.remove();
      return;
    }
    var bizAuditBtn = e.target.closest("[data-biz-audit]");
    if (bizAuditBtn) {
      bizAuditIndex = Number(bizAuditBtn.getAttribute("data-biz-audit"));
      open("dlg-biz-audit");
      return;
    }
    var submit = e.target.closest("[data-submit]");
    var bizResult = null;
    if (submit) {
      var kind = submit.getAttribute("data-submit");
      if (kind === "audit" && window.protoAuditResult) {
        var checked = document.querySelector('input[name="auditResult"]:checked');
        var pass = !checked || checked.value === "pass";
        var opinion = document.querySelector("#dlg-audit textarea");
        if (!window.protoAuditResult(pass, opinion ? opinion.value : "")) return;
      }
      if (kind === "cancelAudit" && window.protoCancelAudit && !window.protoCancelAudit()) return;
      if (kind === "new" && !submitNew()) return;
      if (kind === "biz") {
        var bizDlg = document.getElementById("dlg-biz");
        var bizType = bizDlg && bizDlg.querySelector("[data-biz-type]");
        if (!bizType || !bizType.value) {
          if (window.protoToast) window.protoToast("请选择处理类型");
          return;
        }
        var type = bizType.value;
        if ((type === "订单合并" || type === "订单拆分") && bizTargets.length > 1) {
          if (window.protoToast) window.protoToast("合并/拆分仅支持单张订单，请只勾选一张卡片");
          return;
        }
        if (!window.protoApplyBiz) {
          if (window.protoToast) window.protoToast("业务处理组件未加载");
          return;
        }
        var reasonEl = bizDlg.querySelector("[data-biz-reason]");
        var bizReason = reasonEl ? reasonEl.value.trim() : "";
        if (!bizReason) {
          if (window.protoToast) window.protoToast("请填写说明原因");
          if (reasonEl) {
            reasonEl.focus();
            reasonEl.scrollIntoView({ block: "center" });
          }
          return;
        }
        /* 同一行填写了数量、日期或补货数量时，说明原因变为必填 */
        var missRow = "";
        Array.prototype.some.call(bizDlg.querySelectorAll("tr"), function (tr) {
          if (!tr.querySelector("[data-biz-reason-row]")) return false;
          var inputs = tr.querySelectorAll("[data-biz-qty],[data-biz-date],[data-biz-replenish]");
          var filled = false;
          Array.prototype.forEach.call(inputs, function (inp) {
            if (filled) return;
            var val = String(inp.value || "").trim();
            if (!val) return;
            var init = inp.getAttribute("data-init");
            if (init != null && val === init.trim()) return;
            filled = true;
          });
          if (!filled) return false;
          var reasonInput = tr.querySelector("[data-biz-reason-row]");
          if (reasonInput && reasonInput.value.trim() === "") {
            missRow = reasonInput;
            return true;
          }
          return false;
        });
        if (missRow) {
          if (window.protoToast) window.protoToast("该行已填写数量/日期，请补充说明原因");
          missRow.focus();
          missRow.scrollIntoView({ block: "center" });
          return;
        }
        var payloads = bizTargets.map(function (r, bi) { return bizPayload(type, bi, bizDlg); });
        if (!payloads.length) payloads.push({ type: type });
        payloads.forEach(function (p) { p.reason = bizReason; });
        var failure = "";
        for (var ti = 0; ti < payloads.length; ti++) {
          var target = bizTargets[ti] || bizTargets[0];
          var res = window.protoApplyBiz(type, payloads[ti], target && target.no);
          if (!res || !res.ok) {
            var reason = (res && res.message) || "业务处理失败";
            failure = payloads.length > 1 && target
              ? "第 " + (ti + 1) + " 张订单（" + (target.customerNo || target.no) + "）：" + reason
              : reason;
            break;
          }
          bizResult = res;
        }
        if (failure) {
          if (window.protoToast) window.protoToast(failure);
          return;
        }
        if (payloads.length > 1) {
          bizResult = { ok: true, message: "已提交 " + payloads.length + " 张订单的业务处理" };
        }
      }
      if (kind === "bizAuditList") {
        var listDlg = document.getElementById("dlg-biz-audit-list");
        var auditRows = listDlg ? listDlg.querySelectorAll("[data-biz-audit-row]") : [];
        var pendingRows = Array.prototype.map.call(auditRows, function (row) {
          var picked = row.querySelector('input[type="radio"]:checked');
          var note = row.querySelector("[data-biz-audit-note]");
          return {
            index: Number(row.getAttribute("data-biz-audit-row")),
            pass: !picked || picked.value === "pass",
            note: note ? note.value : ""
          };
        });
        if (!pendingRows.length) {
          if (window.protoToast) window.protoToast("暂无可审核的处理记录");
          return;
        }
        if (!window.protoAuditBiz) {
          if (window.protoToast) window.protoToast("审核组件未加载");
          return;
        }
        var audited = 0;
        pendingRows.forEach(function (item) {
          if (window.protoAuditBiz(item.index, item.pass, item.note)) audited += 1;
        });
        closeAll();
        if (window.protoToast) window.protoToast("已提交 " + audited + " 条处理审核");
        return;
      }
      if (kind === "bizAudit") {
        var checkedBiz = document.querySelector('input[name="bizAuditResult"]:checked');
        var bizPass = !checkedBiz || checkedBiz.value === "pass";
        var bizOpinion = document.querySelector("#dlg-biz-audit textarea");
        if (!window.protoAuditBiz ||
          !window.protoAuditBiz(bizAuditIndex, bizPass, bizOpinion ? bizOpinion.value : "")) {
          if (window.protoToast) window.protoToast("审核失败，请重试");
          return;
        }
      }
      if (kind === "urge" && !submitUrge()) return;
      var msg = {
        audit: "审核已提交",
        cancelAudit: "已取消审核，订单变为不通过",
        "new": "订单已创建",
        biz: bizResult ? bizResult.message : "业务处理已提交",
        bizAudit: "处理信息审核已提交",
        urge: "催单信息已提交",
        import: "导入任务已提交（原型演示）"
      }[kind] || "操作成功";
      closeAll();
      if (window.protoToast) window.protoToast(msg);
    }
  });

  document.addEventListener("change", function (e) {
    var typeSel = e.target.closest("#dlg-biz [data-biz-type]");
    if (typeSel) renderBizDetail(typeSel.closest(".dlg"), typeSel.value);
  });

  document.addEventListener("input", function (e) {
    var input = e.target.closest("#dlg-biz [data-biz-qty]");
    if (!input) return;
    var dlg = input.closest(".dlg");
    var typeSel = dlg.querySelector("[data-biz-type]");
    var type = typeSel ? typeSel.value : "";
    var index = input.getAttribute("data-index");
    var block = input.getAttribute("data-block");
    var base = Number(input.getAttribute("data-base")) || 0;
    var val = Math.max(0, Math.floor(Number(input.value) || 0));
    var total = type === "增加单量" ? base + val : Math.max(0, base - val);
    var cell = dlg.querySelector('[data-biz-total="' + index + '"][data-block="' + block + '"]');
    if (cell) cell.textContent = total;
  });

  document.addEventListener("click", function (e) {
    var pause = e.target.closest("#dlg-biz [data-biz-pause]");
    if (pause) {
      var paused = pause.getAttribute("data-paused") === "1";
      pause.setAttribute("data-paused", paused ? "0" : "1");
      pause.textContent = paused ? "暂停生产" : "继续生产";
      return;
    }
    var applyAll = e.target.closest("#dlg-biz [data-biz-apply-all]");
    if (applyAll) {
      var dlg = applyAll.closest(".dlg");
      var all = dlg.querySelector("[data-biz-date-all]");
      if (!all || !all.value) {
        if (window.protoToast) window.protoToast("请先选择日期");
        return;
      }
      Array.prototype.forEach.call(dlg.querySelectorAll("[data-biz-date]"), function (input) {
        input.value = all.value;
      });
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll();
  });
})();
