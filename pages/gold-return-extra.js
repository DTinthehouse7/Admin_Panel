/* 黄金锁价 / 退货重编：复用 ProtoRecordPage、ProtoUI 与 ProtoStore。
 * 仅做浏览器内的单据、审核和明细原型登记；不接入金价、成交、库存或生产。 */
(function () {
  "use strict";

  var UI = window.ProtoUI;
  var store = window.ProtoStore;
  var DOC_NAME = "gold-return-extra";
  var GOLD_KEY = "gold-lock-orders";
  var RETURN_PREFIX = "return-rebuild-";
  var instances = { gold: null, returnPage: null };

  var GOLD_SEED = [
    {
      id: "gold-seed-1",
      systemNo: "120028R0526110067",
      customer: "安盛华集团",
      contact: "",
      orderDate: "2026-11-30",
      deliveryDate: "2026-11-30",
      customerOrderNo: "120028R",
      lockType: "特价锁",
      lockStatus: "待锁价",
      lockCount: "1",
      lockDate: "",
      lockPrice: "",
      lockRemark: "",
      remark: "",
      creator: "张三",
      createTime: "2026-11-30 14:23:01",
      updater: "张三",
      updateTime: "2026-11-30 14:23:02",
      attachment: "",
      products: [
        {
          productCode: "120028R",
          productName: "车花丝镶模…",
          spec: "无",
          orderQty: "100",
          deliveryDate: "2026-11-30",
          expectedWeight: "213",
          lockAmount: "0"
        }
      ]
    }
  ];

  var RETURN_SEEDS = {
    客户: [
      {
        id: "return-seed-1",
        code: "RE202510200001",
        audit: "已审核",
        completionStatus: "已完成",
        company: "晏盛华集团",
        billDate: "2025-10-20 16:22:26",
        creator: "王五",
        remark: "",
        createdBy: "王五",
        createdAt: "2025-10-20 16:22:26",
        updater: "周八",
        updateTime: "2025-10-20 16:23:18",
        attachment: "",
        items: [
          {
            productCode: "120028R",
            productName: "车花花丝铸模...",
            spec: "长度:0毫米 * 宽度:0毫...",
            reason: "焊接不良",
            shouldQty: "1",
            returnedQty: "1",
            remark: ""
          }
        ]
      },
      {
        id: "return-seed-2",
        code: "RE202510080001",
        audit: "已审核",
        completionStatus: "",
        company: "晏盛华集团",
        billDate: "",
        creator: "",
        remark: "",
        createdBy: "",
        createdAt: "2025-10-08 11:12:58",
        updater: "",
        updateTime: "",
        attachment: "",
        cardShouldQty: "25",
        cardReturnedQty: "25"
      },
      {
        id: "return-seed-3",
        code: "RE202507190001",
        audit: "待审核",
        completionStatus: "",
        company: "晏盛华集团",
        billDate: "",
        creator: "",
        remark: "",
        createdBy: "",
        createdAt: "2025-07-19 16:48:39",
        updater: "",
        updateTime: "",
        attachment: "",
        cardShouldQty: "2",
        cardReturnedQty: "1"
      }
    ],
    加工商: []
  };

  function hasValue(v) { return v !== "" && v != null; }
  function num(v) {
    var n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }
  function sum(rows, key) {
    var total = (rows || []).reduce(function (acc, row) { return acc + num(row[key]); }, 0);
    return String(Number(total.toFixed(6)));
  }
  function withUnit(key, unit) {
    return function (r) { return hasValue(r[key]) ? r[key] + unit : ""; };
  }
  function nowText() {
    var d = new Date();
    function pad(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function addLog(rec, action, from, to, opinion) {
    /* ProtoStore.saveRecord 保留统一审核 logs，但不会用表单数据覆盖它。
     * 业务附加日志放在 extraLogs（属于可保存字段），展示时与 logs 合并。 */
    if (!Array.isArray(rec.extraLogs)) rec.extraLogs = [];
    rec.extraLogs.unshift({
      time: nowText(), action: action, from: from || "—", to: to || "—",
      opinion: opinion || "", operator: "演示用户"
    });
  }
  function syncLogView(el, rec) {
    if (!rec || !el.querySelector('.pc-detail-tab.on[data-tab="log"]')) return;
    var list = el.querySelector(".pc-log-list");
    if (!list) return;
    var logs = (Array.isArray(rec.logs) ? rec.logs : [])
      .concat(Array.isArray(rec.extraLogs) ? rec.extraLogs : [])
      .sort(function (a, b) { return String(b.time || "").localeCompare(String(a.time || "")); });
    var head = '<div class="pc-log-row head"><span>时间</span><span>操作</span><span>原状态</span>' +
      "<span>新状态</span><span>意见 / 操作人</span></div>";
    var rows = logs.length ? logs.map(function (l) {
      return '<div class="pc-log-row"><span>' + UI.esc(l.time) + "</span><span>" + UI.esc(l.action) +
        "</span><span>" + UI.esc(l.from || "—") + "</span><span>" + UI.esc(l.to || "—") +
        "</span><span>" + UI.esc(l.opinion || "—") + " / " + UI.esc(l.operator) + "</span></div>";
    }).join("") : '<div class="pc-empty-detail">暂无操作日志</div>';
    list.innerHTML = head + rows;
  }
  function field(name, label, extra) {
    return Object.assign({ name: name, label: label }, extra || {});
  }
  function numberField(name, label, extra) {
    return field(name, label, Object.assign({ type: "number", min: "0", step: "any" }, extra || {}));
  }
  function dateField(name, label, extra) {
    return field(name, label, Object.assign({ type: "date" }, extra || {}));
  }
  function areaField(name, label, extra) {
    return field(name, label, Object.assign({ type: "textarea", full: true }, extra || {}));
  }
  function attachmentField() {
    return field("attachment", "附件", {
      type: "file", full: true, accept: "*/*",
      hint: "仅记录文件名，不上传；编辑时不重选则保留原文件名。"
    });
  }

  function ensureStyle() {
    if (document.getElementById("gre-extra-style")) return;
    var style = document.createElement("style");
    style.id = "gre-extra-style";
    style.textContent =
      ".gre-page .pc-info-grid{grid-template-columns:repeat(3,minmax(0,1fr))}" +
      ".gre-page .pc-avatar{display:none}" +
      ".gre-page .pc-record-check{padding-top:22px}" +
      ".gre-page .pc-record-main{padding-right:68px}" +
      ".gre-page .pc-detail-body{background:#fff}" +
      ".gre-page .pc-sec .subacts{margin-left:auto;display:flex;align-items:center;gap:8px;font-weight:400}" +
      ".gre-page .twrap{margin-bottom:8px}" +
      ".gre-page .stats{max-width:520px}" +
      ".gre-page .stat{flex:1 0 118px}" +
      ".gre-page tfoot td{background:#f7f9fc;font-weight:600}" +
      ".gre-row-btn{padding:0;border:0;background:transparent;color:#2f76cc;font:inherit;cursor:pointer}" +
      ".gre-row-btn.danger{color:#d9363e;margin-left:10px}" +
      ".gre-snapshot-note{margin:-2px 0 10px;color:#9a6a16;font-size:12px;line-height:1.7}" +
      ".gre-local-note{margin:10px 0 0;padding:8px 10px;border:1px dashed #d6dee8;background:#f8fafc;color:#748196;line-height:1.7}" +
      ".gre-party-tabs{padding-bottom:0}" +
      "#gre-return-host{padding-top:0}" +
      "@media(max-width:1440px){.gre-page .pc-info-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}";
    document.head.appendChild(style);
  }

  /* record-page 的日期筛选默认是文本包含匹配；在公共组件之外把起止输入转为区间。 */
  function bindDateRange(root, keys, dayValue) {
    var range = {};
    keys.forEach(function (key) { range[key] = ""; });
    function sync() {
      keys.forEach(function (key) {
        var el = root.querySelector('[data-query="' + key + '"]');
        if (el) range[key] = el.value;
      });
    }
    root.addEventListener("click", function (e) {
      var target = e.target.closest && e.target.closest("[data-action]");
      if (!target) return;
      var action = target.getAttribute("data-action");
      if (action === "search") sync();
      else if (action === "reset") keys.forEach(function (key) { range[key] = ""; });
    }, true);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches && e.target.matches("[data-query]")) sync();
    }, true);

    return {
      range: range,
      match: function (key) {
        return function (r) {
          var q = range[key];
          if (!q) return "";
          var day = dayValue(r);
          day = day ? String(day).slice(0, 10) : "";
          if (!day) return "__gre_date_out__";
          if (key === "startDate" && day < q) return "__gre_date_out__";
          if (key === "endDate" && day > q) return "__gre_date_out__";
          return q;
        };
      }
    };
  }

  function validateNumbers(data, labels) {
    var keys = Object.keys(labels);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (hasValue(data[key]) && (!Number.isFinite(Number(data[key])) || Number(data[key]) < 0)) {
        return labels[key] + "须为不小于 0 的数字";
      }
    }
    return "";
  }

  function saveWithLog(storageKey, rec, action, from, to, opinion) {
    rec.updateTime = nowText();
    addLog(rec, action, from, to, opinion);
    var res = store.saveRecord(storageKey, rec);
    if (!res.ok) UI.toast(res.message || "保存失败", true);
    return res;
  }

  function handleSaved(storageKey, rerender) {
    return function (rec, isEdit) {
      if (isEdit) addLog(rec, "编辑主单", rec.audit, rec.audit, "");
      if (!rec.createTime && rec.createdAt) rec.createTime = rec.createdAt;
      rec.updateTime = rec.updatedAt || nowText();
      store.saveRecord(storageKey, rec);
      if (rerender) rerender();
    };
  }

  /* ------------------------------ 黄金锁价 ------------------------------ */

  function goldDay(r) {
    return r.createTime || r.createdAt || r.orderDate || "";
  }
  function goldTotals(r) {
    var rows = Array.isArray(r.products) ? r.products : [];
    return {
      orderQty: sum(rows, "orderQty"),
      expectedWeight: sum(rows, "expectedWeight"),
      lockAmount: sum(rows, "lockAmount")
    };
  }
  function productSummary(r) {
    return (Array.isArray(r.products) ? r.products : []).map(function (p) {
      return [p.productCode, p.productName, p.spec].filter(hasValue).join("/");
    }).join(" | ");
  }

  function goldInfoFields() {
    return [
      { label: "系统单号", key: "systemNo" },
      { label: "客户名称", key: "customer" },
      { label: "发单对接人", key: "contact" },
      { label: "订单日期", key: "orderDate" },
      { label: "预计交货日期", key: "deliveryDate" },
      { label: "客户订单号", key: "customerOrderNo" },
      { label: "锁价类型", key: "lockType" },
      { label: "锁定状态", key: "lockStatus" },
      { label: "锁价件数（卡片快照）", key: "lockCount" },
      { label: "锁价日期", key: "lockDate" },
      { label: "订单锁价", value: withUnit("lockPrice", " 元/克") },
      { label: "备注", key: "remark" },
      { label: "创建人", key: "creator" },
      { label: "创建时间", value: function (r) { return r.createTime || r.createdAt; } },
      { label: "更新人", key: "updater" },
      { label: "更新时间", value: function (r) { return r.updatedAt || r.updateTime; } },
      { label: "附件", key: "attachment" }
    ];
  }

  function goldFormFields() {
    return [
      field("systemNo", "系统单号", { required: true }),
      field("customer", "客户名称"),
      field("contact", "发单对接人"),
      dateField("orderDate", "订单日期"),
      dateField("deliveryDate", "预计交货日期"),
      field("customerOrderNo", "客户订单号"),
      field("lockType", "锁价类型", { placeholder: "如：特价锁；完整字典待确认" }),
      field("lockStatus", "锁定状态", { type: "select", options: ["待锁价", "已锁价"] }),
      numberField("lockCount", "锁价件数（卡片）", { step: "1" }),
      dateField("lockDate", "锁价日期"),
      numberField("lockPrice", "订单锁价(元/克)"),
      field("creator", "创建人"),
      field("createTime", "创建时间", { readonly: true, placeholder: "保存后生成" }),
      field("updater", "更新人"),
      field("updatedAt", "更新时间", { readonly: true, placeholder: "保存后更新" }),
      areaField("remark", "备注"),
      attachmentField()
    ];
  }

  function goldDetailFields() {
    return [
      field("productCode", "产品编码", { required: true }),
      field("productName", "产品名称"),
      field("spec", "规格信息"),
      numberField("orderQty", "订单件数", { step: "1" }),
      dateField("deliveryDate", "预计交货日期"),
      numberField("expectedWeight", "预计金重/克"),
      numberField("lockAmount", "锁价金额/元")
    ];
  }

  function goldTableHtml(r) {
    var rows = Array.isArray(r.products) ? r.products : [];
    var totals = goldTotals(r);
    var fields = goldDetailFields();
    var head = "<tr><th>序号</th><th>产品编码</th><th>产品名称</th><th>规格信息</th>" +
      "<th>订单件数</th><th>预计交货日期</th><th>预计金重/克</th><th>锁价金额/元</th><th>操作</th></tr>";
    var body = rows.length ? rows.map(function (p, i) {
      return "<tr><td>" + (i + 1) + "</td><td class=\"blue\">" + UI.esc(p.productCode) + "</td><td>" +
        UI.esc(p.productName) + "</td><td>" + UI.esc(p.spec) + "</td><td>" + UI.esc(p.orderQty) +
        "</td><td>" + UI.esc(p.deliveryDate) + "</td><td>" + UI.esc(p.expectedWeight) + "</td><td>" +
        UI.esc(p.lockAmount) + "</td><td><button type=\"button\" class=\"gre-row-btn\" data-gre-edit-product=\"" + i +
        "\">编辑</button><button type=\"button\" class=\"gre-row-btn danger\" data-gre-del-product=\"" + i +
        "\">删除</button></td></tr>";
    }).join("") : '<tr><td colspan="9"><div class="empty">暂无产品明细，可点击“新增产品明细”本地登记</div></td></tr>';
    return '<div class="twrap"><table><thead>' + head + "</thead><tbody>" + body + "</tbody>" +
      "<tfoot><tr><td>合计</td><td></td><td></td><td></td><td>" + UI.esc(totals.orderQty) +
      "</td><td></td><td>" + UI.esc(totals.expectedWeight) + "</td><td>" + UI.esc(totals.lockAmount) +
      "</td><td></td></tr></tfoot></table></div>";
  }

  function goldAfterInfo(r) {
    return '<h3 class="pc-sec" style="margin-top:18px">产品明细<span class="subacts">' +
      '<button type="button" class="btn primary sm" data-gre-add-product>+ 新增产品明细</button></span></h3>' +
      goldTableHtml(r) +
      '<div class="gre-local-note">原型说明：产品行与合计仅用于本地展示；锁价金额、预计金重不自动计算，锁价动作不生成真实成交、金价、库存或生产记录。</div>';
  }

  function openProductForm(record, index, render) {
    var editing = typeof index === "number";
    var rows = Array.isArray(record.products) ? record.products : [];
    var values = editing ? rows[index] : {};
    var fields = goldDetailFields();
    UI.formModal({
      title: editing ? "编辑锁价产品明细" : "新增锁价产品明细",
      wide: true, columns: 3, fields: fields, values: values || {}, mode: editing ? "edit" : "add",
      submitText: "保存明细",
      onSubmit: function (data) {
        var msg = validateNumbers(data, {
          orderQty: "订单件数", expectedWeight: "预计金重", lockAmount: "锁价金额"
        });
        if (msg) { UI.toast(msg, true); return false; }
        if (hasValue(data.orderQty) && !/^\d+$/.test(data.orderQty)) {
          UI.toast("订单件数须为不小于 0 的整数", true);
          return false;
        }
        var latest = store.records(GOLD_KEY).filter(function (x) { return x.id === record.id; })[0];
        if (!latest) return false;
        if (!Array.isArray(latest.products)) latest.products = [];
        if (editing) latest.products[index] = data;
        else latest.products.push(data);
        var res = saveWithLog(GOLD_KEY, latest, editing ? "编辑产品明细" : "新增产品明细",
          latest.lockStatus || "待锁价", latest.lockStatus || "待锁价", data.productCode || "");
        if (!res.ok) return false;
        UI.toast("产品明细已保存到本地");
        render();
      }
    });
  }

  function deleteProduct(record, index, render) {
    UI.confirm({
      title: "删除产品明细", danger: true, okText: "删除",
      content: "确定删除第 " + (index + 1) + " 行产品明细吗？仅删除当前浏览器中的原型数据。",
      onConfirm: function () {
        var latest = store.records(GOLD_KEY).filter(function (x) { return x.id === record.id; })[0];
        if (!latest || !Array.isArray(latest.products)) return false;
        var removed = latest.products.splice(index, 1)[0] || {};
        var res = saveWithLog(GOLD_KEY, latest, "删除产品明细", latest.lockStatus || "待锁价",
          latest.lockStatus || "待锁价", removed.productCode || "");
        if (!res.ok) return false;
        UI.toast("产品明细已删除");
        render();
      }
    });
  }

  function openLockForm(records, render, viaToolbar) {
    var single = records.length === 1 ? records[0] : null;
    UI.formModal({
      title: viaToolbar || records.length > 1 ? "批量锁价（本地登记）" : "锁价（本地登记）",
      wide: true, columns: 2,
      fields: [
        field("target", "锁价单据", { readonly: true }),
        dateField("lockDate", "锁价日期", { required: true }),
        numberField("lockPrice", "订单锁价(元/克)", { required: true }),
        areaField("lockRemark", "锁价备注")
      ],
      values: {
        target: records.length > 1 ? "已选择 " + records.length + " 张单据" : (single.systemNo || ""),
        lockDate: "",
        lockPrice: "",
        lockRemark: ""
      },
      mode: "edit",
      submitText: "确认锁价",
      onSubmit: function (data) {
        var msg = validateNumbers(data, { lockPrice: "订单锁价" });
        if (msg) { UI.toast(msg, true); return false; }
        records.forEach(function (r) {
          var latest = store.records(GOLD_KEY).filter(function (x) { return x.id === r.id; })[0];
          if (!latest) return;
          var from = latest.lockStatus || "待锁价";
          latest.lockStatus = "已锁价";
          latest.lockDate = data.lockDate;
          latest.lockPrice = data.lockPrice;
          latest.lockRemark = data.lockRemark;
          saveWithLog(GOLD_KEY, latest, "锁价（本地登记）", from, "已锁价",
            "日期：" + data.lockDate + "；订单锁价：" + data.lockPrice + " 元/克" +
            (data.lockRemark ? "；" + data.lockRemark : ""));
        });
        UI.toast("已完成本地锁价登记，非真实锁价成交");
        render();
      }
    });
  }

  function unlock(record, render) {
    UI.confirm({
      title: "取消锁价", okText: "确认取消",
      content: "仅将本地锁定状态改回“待锁价”，不会撤销真实交易或回写金额、库存。是否继续？",
      onConfirm: function () {
        var latest = store.records(GOLD_KEY).filter(function (x) { return x.id === record.id; })[0];
        if (!latest) return false;
        var from = latest.lockStatus || "已锁价";
        latest.lockStatus = "待锁价";
        var res = saveWithLog(GOLD_KEY, latest, "取消锁价（本地登记）", from, "待锁价", "");
        if (!res.ok) return false;
        UI.toast("已取消本地锁价状态");
        render();
      }
    });
  }

  function initGold() {
    if (instances.gold) return instances.gold;
    if (!UI || !store || !window.ProtoRecordPage) return null;
    var root = document.getElementById("pc-app");
    if (!root) return null;
    ensureStyle();
    store.ensureRecords(GOLD_KEY, GOLD_SEED);
    var date = bindDateRange(root, ["startDate", "endDate"], goldDay);
    var infoFields = goldInfoFields();
    var pageApi = null;

    var config = {
      title: "黄金锁价",
      storageKey: GOLD_KEY,
      seed: GOLD_SEED,
      idPrefix: "gold-",
      newId: function () { return "gold-" + Date.now() + "-" + Math.floor(Math.random() * 1000); },
      doc: DOC_NAME,
      audit: false,
      showExport: true,
      exportName: "黄金锁价",
      exportColumns: infoFields.concat([
        { label: "产品明细汇总", value: productSummary },
        { label: "订单件数合计", value: function (r) { return goldTotals(r).orderQty; } },
        { label: "预计金重合计/克", value: function (r) { return goldTotals(r).expectedWeight; } },
        { label: "锁价金额合计/元", value: function (r) { return goldTotals(r).lockAmount; } }
      ]),
      filters: [
        { name: "systemNo", label: "系统单号", placeholder: "请输入系统单号" },
        { name: "customer", label: "客户名称", placeholder: "请输入客户名称" },
        { name: "lockStatus", label: "锁定状态", type: "select", options: ["待锁价", "已锁价"], match: function (r) {
          return r.lockStatus || "待锁价";
        } },
        { name: "startDate", label: "创建时间起", type: "date", match: date.match("startDate") },
        { name: "endDate", label: "创建时间止", type: "date", match: date.match("endDate") }
      ],
      toolbarActions: [{ id: "batch-lock", label: "批量锁价" }],
      cardTitle: function (r) { return r.systemNo || "未填写系统单号"; },
      statusValue: function (r) { return r.lockStatus || "未设置"; },
      cardLines: [
        { value: function (r) { return "订单日期：" + (r.orderDate || "—") + "　交货日期：" + (r.deliveryDate || "—"); } },
        { value: function (r) { return "客户名称：" + (r.customer || "—"); } },
        { value: function (r) {
          return "锁价件数：" + (hasValue(r.lockCount) ? r.lockCount : "—") +
            (r.lockType ? "　类型：" + r.lockType : "");
        } }
      ],
      infoTitle: "订单信息",
      infoFields: infoFields,
      afterInfo: goldAfterInfo,
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      formWide: true,
      formColumns: 3,
      addTitle: "新增锁价订单",
      editTitle: "编辑锁价订单",
      formFields: goldFormFields(),
      validateSave: function (data, old, list) {
        if (!data.systemNo) return "请输入系统单号";
        var duplicate = list.some(function (r) {
          return r.systemNo === data.systemNo && (!old || r.id !== old.id);
        });
        if (duplicate) return "系统单号已存在，请更换";
        var msg = validateNumbers(data, {
          lockCount: "锁价件数", lockPrice: "订单锁价"
        });
        if (msg) return msg;
        if (hasValue(data.lockCount) && !/^\d+$/.test(data.lockCount)) return "锁价件数须为不小于 0 的整数";
        if (old && !data.attachment) data.attachment = old.attachment || "";
        return "";
      },
      onSaved: function (rec, isEdit) { handleSaved(GOLD_KEY, function () { if (pageApi) pageApi.render(); })(rec, isEdit); },
      extraActions: [
        { id: "lock", label: "锁价", show: function (r) { return r.lockStatus !== "已锁价"; } },
        { id: "unlock", label: "取消锁价", show: function (r) { return r.lockStatus === "已锁价"; } }
      ],
      onAction: function (action, r, api) {
        if (action === "lock") openLockForm([r], api.render);
        else if (action === "unlock") unlock(r, api.render);
      },
      onToolbarAction: function (action, api) {
        if (action !== "batch-lock") return;
        var ids = Array.prototype.map.call(root.querySelectorAll("[data-check]:checked"), function (el) {
          return el.getAttribute("data-check");
        });
        if (!ids.length) { UI.toast("请先勾选需要锁价的订单", true); return; }
        var records = store.records(GOLD_KEY).filter(function (r) { return ids.indexOf(r.id) >= 0; });
        var eligible = records.filter(function (r) { return r.lockStatus !== "已锁价"; });
        if (!eligible.length) { UI.toast("所选订单均已锁价，无需重复登记", true); return; }
        if (eligible.length < records.length) UI.toast("已跳过 " + (records.length - eligible.length) + " 张已锁价订单");
        openLockForm(eligible, api.render, true);
      },
      onRender: function (el, current, render) {
        el.querySelectorAll(".pc-record > .pc-chip").forEach(function (chip) {
          if (chip.textContent === "已锁价") {
            chip.classList.remove("pc-chip-gray");
            chip.classList.add("pc-chip-green");
          } else if (chip.textContent === "待锁价") {
            chip.classList.remove("pc-chip-gray");
            chip.classList.add("pc-chip-orange");
          }
        });
        if (!current) return;
        syncLogView(el, current);
        el.querySelectorAll("[data-gre-add-product]").forEach(function (btn) {
          btn.addEventListener("click", function () { openProductForm(current, null, render); });
        });
        el.querySelectorAll("[data-gre-edit-product]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            openProductForm(current, Number(btn.getAttribute("data-gre-edit-product")), render);
          });
        });
        el.querySelectorAll("[data-gre-del-product]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            deleteProduct(current, Number(btn.getAttribute("data-gre-del-product")), render);
          });
        });
      }
    };

    pageApi = window.ProtoRecordPage.init(config);
    instances.gold = pageApi;
    return pageApi;
  }

  /* ------------------------------ 退货重编 ------------------------------ */

  function returnDay(r) {
    return r.billDate || r.createdAt || r.createTime || "";
  }
  function hasItemArray(r) { return Array.isArray(r.items); }
  function returnTotals(r) {
    var hasCardSnapshot = hasValue(r.cardShouldQty) || hasValue(r.cardReturnedQty);
    if (hasItemArray(r) || r.detailManaged || !hasCardSnapshot) {
      var rows = Array.isArray(r.items) ? r.items : [];
      return {
        shouldQty: sum(rows, "shouldQty"),
        returnedQty: sum(rows, "returnedQty"),
        outstandingQty: String(Number((num(sum(rows, "shouldQty")) - num(sum(rows, "returnedQty"))).toFixed(6)))
      };
    }
    var should = hasValue(r.cardShouldQty) ? r.cardShouldQty : "0";
    var returned = hasValue(r.cardReturnedQty) ? r.cardReturnedQty : "0";
    return {
      shouldQty: should,
      returnedQty: returned,
      outstandingQty: String(Number((num(should) - num(returned)).toFixed(6))),
      snapshot: true
    };
  }
  function returnSummary(r) {
    return (Array.isArray(r.items) ? r.items : []).map(function (p) {
      return [p.productCode, p.productName, p.spec, p.reason].filter(hasValue).join("/");
    }).join(" | ");
  }

  function returnInfoFields() {
    return [
      { label: "单据编号", key: "code" },
      { label: "审核状态", key: "audit" },
      { label: "完成状态", key: "completionStatus" },
      { label: "公司名称", key: "company" },
      { label: "制单日期", key: "billDate" },
      { label: "制单人", key: "creator" },
      { label: "备注", key: "remark" },
      { label: "创建人", key: "createdBy" },
      { label: "创建时间", value: function (r) { return r.createdAt || r.createTime; } },
      { label: "更新人", key: "updater" },
      { label: "更新时间", value: function (r) { return r.updatedAt || r.updateTime; } },
      { label: "附件", key: "attachment" }
    ];
  }

  function returnFormFields() {
    return [
      field("code", "单据编号", { required: true }),
      field("completionStatus", "完成状态", { type: "select", options: ["未完成", "已完成"] }),
      field("company", "公司名称"),
      field("billDate", "制单日期", { placeholder: "YYYY-MM-DD HH:mm:ss" }),
      field("creator", "制单人"),
      field("createdBy", "创建人"),
      field("createdAt", "创建时间", { readonly: true, placeholder: "保存后生成" }),
      field("updater", "更新人"),
      field("updatedAt", "更新时间", { readonly: true, placeholder: "保存后更新" }),
      areaField("remark", "备注"),
      attachmentField()
    ];
  }

  function returnDetailFields() {
    return [
      field("productCode", "产品编码", { required: true }),
      field("productName", "产品名称"),
      field("spec", "规格信息"),
      field("reason", "退货原因", { placeholder: "请输入退货原因；完整字典待确认" }),
      numberField("shouldQty", "应退数量", { step: "1", required: true }),
      numberField("returnedQty", "已退数量", { step: "1" }),
      areaField("remark", "备注")
    ];
  }

  function returnStatsHtml(totals) {
    return '<div class="stats"><div class="stat"><b>' + UI.esc(totals.shouldQty) + '</b><span>应退数量</span></div>' +
      '<div class="stat"><b>' + UI.esc(totals.returnedQty) + '</b><span>已退数量</span></div>' +
      '<div class="stat"><b>' + UI.esc(totals.outstandingQty) + '</b><span>未退数量</span></div></div>';
  }

  function returnTableHtml(r, preview) {
    var rows = Array.isArray(r.items) ? r.items : [];
    var head = "<tr><th>序号</th><th>产品编码</th><th>产品名称</th><th>规格信息</th><th>退货原因</th>" +
      "<th>应退数量</th><th>已退数量</th><th>备注</th>" + (preview ? "" : "<th>操作</th>") + "</tr>";
    var body = rows.length ? rows.map(function (p, i) {
      var actions = preview ? "" : '<td><button type="button" class="gre-row-btn" data-gre-edit-return="' + i +
        '">编辑</button><button type="button" class="gre-row-btn danger" data-gre-del-return="' + i +
        '">删除</button></td>';
      return "<tr><td>" + (i + 1) + '</td><td><span class="link">' + UI.esc(p.productCode) + "</span></td><td>" +
        UI.esc(p.productName) + "</td><td>" + UI.esc(p.spec) + "</td><td>" + UI.esc(p.reason) + "</td><td>" +
        UI.esc(p.shouldQty) + "</td><td>" + UI.esc(p.returnedQty) + "</td><td>" + UI.esc(p.remark) +
        "</td>" + actions + "</tr>";
    }).join("") : '<tr><td colspan="' + (preview ? 8 : 9) + '"><div class="empty">暂无产品明细，可点击“新增明细”本地登记</div></td></tr>';
    return '<div class="twrap"><table><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>";
  }

  function returnAfterInfo(r) {
    var totals = returnTotals(r);
    var snapshotNote = totals.snapshot ? '<div class="gre-snapshot-note">原页只提供卡片数量快照，未提供第二、三张单的产品明细；当前统计沿用快照。新增或删除明细后，将改按明细汇总。</div>' : "";
    return '<h3 class="pc-sec" style="margin-top:18px">产品明细<span class="subacts">' +
      '<button type="button" class="btn sm" data-gre-preview-return>全屏预览</button>' +
      '<button type="button" class="btn primary sm" data-gre-add-return>+ 新增明细</button></span></h3>' +
      snapshotNote + returnStatsHtml(totals) + returnTableHtml(r) +
      '<div class="gre-local-note">原型说明：应退、已退和未退数量均为手工登记与简单加减；不生成退货入库、重编单或生产任务，不回写库存，也不自动改变完成状态。</div>';
  }

  function openReturnPreview(record) {
    UI.modal({
      title: "退货产品明细预览（" + (record.code || "") + "）",
      wide: true,
      body: returnStatsHtml(returnTotals(record)) + returnTableHtml(record, true)
    });
  }

  function openReturnForm(storageKey, record, index, render) {
    var editing = typeof index === "number";
    var rows = Array.isArray(record.items) ? record.items : [];
    var fields = returnDetailFields();
    UI.formModal({
      title: editing ? "编辑退货明细" : "新增退货明细",
      wide: true, columns: 3, fields: fields, values: editing ? rows[index] : {},
      mode: editing ? "edit" : "add", submitText: "保存明细",
      onSubmit: function (data) {
        var msg = validateNumbers(data, { shouldQty: "应退数量", returnedQty: "已退数量" });
        if (msg) { UI.toast(msg, true); return false; }
        if (!/^\d+$/.test(data.shouldQty) || num(data.shouldQty) <= 0) {
          UI.toast("应退数量须为大于 0 的整数", true); return false;
        }
        if (hasValue(data.returnedQty) && !/^\d+$/.test(data.returnedQty)) {
          UI.toast("已退数量须为不小于 0 的整数", true); return false;
        }
        var latest = store.records(storageKey).filter(function (x) { return x.id === record.id; })[0];
        if (!latest) return false;
        if (!Array.isArray(latest.items)) latest.items = [];
        latest.detailManaged = true;
        if (editing) latest.items[index] = data;
        else latest.items.push(data);
        var res = saveWithLog(storageKey, latest, editing ? "编辑退货明细" : "新增退货明细",
          latest.audit, latest.audit, data.productCode || "");
        if (!res.ok) return false;
        UI.toast("退货明细已保存到本地");
        render();
      }
    });
  }

  function deleteReturnItem(storageKey, record, index, render) {
    UI.confirm({
      title: "删除退货明细", danger: true, okText: "删除",
      content: "确定删除第 " + (index + 1) + " 行退货明细吗？仅删除当前浏览器中的原型数据。",
      onConfirm: function () {
        var latest = store.records(storageKey).filter(function (x) { return x.id === record.id; })[0];
        if (!latest || !Array.isArray(latest.items)) return false;
        var removed = latest.items.splice(index, 1)[0] || {};
        latest.detailManaged = true;
        var res = saveWithLog(storageKey, latest, "删除退货明细", latest.audit, latest.audit,
          removed.productCode || "");
        if (!res.ok) return false;
        UI.toast("退货明细已删除");
        render();
      }
    });
  }

  function initReturnParty(party, pane) {
    var storageKey = RETURN_PREFIX + party;
    store.ensureRecords(storageKey, RETURN_SEEDS[party] || []);
    var date = bindDateRange(pane, ["startDate", "endDate"], returnDay);
    var infoFields = returnInfoFields();
    var pageApi = null;
    var companyLabel = party === "客户" ? "客户名称" : "加工商名称";

    var config = {
      title: "退货重编（" + party + "）",
      storageKey: storageKey,
      seed: RETURN_SEEDS[party] || [],
      idPrefix: "return-" + party + "-",
      newId: function () { return "return-" + party + "-" + Date.now() + "-" + Math.floor(Math.random() * 1000); },
      doc: DOC_NAME,
      showExport: true,
      exportName: "退货重编-" + party,
      exportColumns: infoFields.concat([
        { label: "应退数量", value: function (r) { return returnTotals(r).shouldQty; } },
        { label: "已退数量", value: function (r) { return returnTotals(r).returnedQty; } },
        { label: "未退数量", value: function (r) { return returnTotals(r).outstandingQty; } },
        { label: "退货明细汇总", value: returnSummary }
      ]),
      filters: [
        { name: "productInfo", label: "产品信息", placeholder: "产品编码 / 名称 / 原因", match: function (r) { return returnSummary(r); } },
        { name: "company", label: companyLabel, placeholder: "请输入公司名称" },
        { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"] },
        { name: "startDate", label: "制单日期起", type: "date", match: date.match("startDate") },
        { name: "endDate", label: "制单日期止", type: "date", match: date.match("endDate") }
      ],
      cardTitle: function (r) { return r.code || "未填写单据编号"; },
      cardLines: [
        { value: function (r) { return (party === "客户" ? "客户名称：" : "加工商名称：") + (r.company || "—"); } },
        { value: function (r) { return "创建日期：" + (r.createdAt || r.billDate || "—"); } },
        { value: function (r) {
          var t = returnTotals(r);
          return "应退数量：" + t.shouldQty + "　已退数量：" + t.returnedQty;
        } }
      ],
      infoTitle: "订单信息",
      infoFields: infoFields,
      afterInfo: returnAfterInfo,
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      formWide: true,
      formColumns: 3,
      addTitle: "新增退货单（" + party + "）",
      editTitle: "编辑退货单（" + party + "）",
      formFields: returnFormFields(),
      validateSave: function (data, old, list) {
        if (!data.code) return "请输入单据编号";
        var duplicate = list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); });
        if (duplicate) return "单据编号已存在，请更换";
        if (old && !data.attachment) data.attachment = old.attachment || "";
        return "";
      },
      onSaved: function (rec, isEdit) {
        handleSaved(storageKey, function () { if (pageApi) pageApi.render(); })(rec, isEdit);
      },
      onRender: function (el, current, render) {
        if (!current) return;
        syncLogView(el, current);
        el.querySelectorAll("[data-gre-add-return]").forEach(function (btn) {
          btn.addEventListener("click", function () { openReturnForm(storageKey, current, null, render); });
        });
        el.querySelectorAll("[data-gre-preview-return]").forEach(function (btn) {
          btn.addEventListener("click", function () { openReturnPreview(current); });
        });
        el.querySelectorAll("[data-gre-edit-return]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            openReturnForm(storageKey, current, Number(btn.getAttribute("data-gre-edit-return")), render);
          });
        });
        el.querySelectorAll("[data-gre-del-return]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            deleteReturnItem(storageKey, current, Number(btn.getAttribute("data-gre-del-return")), render);
          });
        });
      }
    };
    /* ProtoRecordPage 通过 #pc-app 取挂载节点；初始化加工商前临时切换 id，
     * 初始化完成后移除，后续渲染使用组件闭包内的 root。 */
    document.querySelectorAll("#pc-app").forEach(function (el) {
      if (el !== pane) el.removeAttribute("id");
    });
    pane.id = "pc-app";
    pageApi = window.ProtoRecordPage.init(config);
    pane.removeAttribute("id");
    return pageApi;
  }

  function initReturn() {
    if (instances.returnPage) return instances.returnPage;
    if (!UI || !store || !window.ProtoRecordPage) return null;
    var host = document.getElementById("pc-app");
    if (!host) return null;
    ensureStyle();
    host.id = "gre-return-host";
    host.innerHTML = '<div data-gre-party-pane="客户"></div><div data-gre-party-pane="加工商" hidden></div>';
    var panes = {
      客户: host.querySelector('[data-gre-party-pane="客户"]'),
      加工商: host.querySelector('[data-gre-party-pane="加工商"]')
    };
    var apis = {};
    var tabs = document.querySelectorAll("[data-gre-party]");

    function activate(party) {
      Object.keys(panes).forEach(function (name) { panes[name].hidden = name !== party; });
      tabs.forEach(function (tab) {
        var on = tab.getAttribute("data-gre-party") === party;
        tab.classList.toggle("on", on);
        tab.setAttribute("aria-selected", on ? "true" : "false");
      });
    }

    panes.客户.id = "pc-app";
    apis.客户 = initReturnParty("客户", panes.客户);
    panes.加工商.id = "pc-app";
    apis.加工商 = initReturnParty("加工商", panes.加工商);
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { activate(tab.getAttribute("data-gre-party")); });
    });
    activate("客户");
    instances.returnPage = { apis: apis, activate: activate };
    return instances.returnPage;
  }

  window.GoldReturnExtra = {
    initGold: initGold,
    initReturn: initReturn,
    seeds: { gold: GOLD_SEED, returns: RETURN_SEEDS },
    helpers: {
      sum: sum,
      goldTotals: goldTotals,
      returnTotals: returnTotals,
      returnDay: returnDay,
      goldDay: goldDay
    }
  };

  function autoInit() {
    var body = document.body;
    if (!body) return;
    if (body.getAttribute("data-gre-page") === "gold") initGold();
    if (body.getAttribute("data-gre-return") === "1") initReturn();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoInit);
  else autoInit();
})();
