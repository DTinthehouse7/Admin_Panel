/* 购金 / 借金 / 销金 / 贷金：共用 ProtoRecordPage 配置与本地附加明细。
 * 仅用于原型演示：不连接库存、财务、金价、邮件或附件服务。 */
(function () {
  "use strict";

  var SEEDS = {
    buy: [
      {
        id: "seed-buy-1", code: "GR202611250001", billDate: "2026-11-25",
        creator: "李四", createTime: "2026-11-25 14:05:24", audit: "未通过",
        orgType: "加工商", orgName: "周文杰", closed: "否", material: "板料",
        purity: "", spec: "", weight: "135", unitPrice: "45", totalPrice: "6075.00",
        brand: "", reason: "", remark: "", attachment: ""
      },
      {
        id: "seed-buy-2", code: "GR202610290001", audit: "待审核",
        orgType: "客户", orgName: "深圳市安盛华钟表有限公司", weight: "1234.00"
      }
    ],
    lend: [
      {
        id: "seed-lend-1", contractNo: "15", bizDate: "2026-11-25",
        returnDate: "2027-02-11", termDays: "78", remainingDays: "69",
        code: "JR202611250001", creator: "李四", createTime: "2026-11-25 14:06:44",
        audit: "待审核", orgType: "客户", orgName: "高得首饰制造（深圳）有限责任公司",
        returnNature: "原料", priceCalc: "月期初收盘单价", goldPrice: "854.76",
        interestRate: "25.00", loanType: "普通贷", material: "板料", purity: "",
        spec: "", weight: "58", reason: "", brand: "", remark: "", attachment: ""
      },
      {
        id: "seed-lend-2", code: "JR202610290001", audit: "待审核",
        orgName: "高得首饰制造（深圳）有限责任公司", termDays: "66",
        returnDate: "2027-01-03", remainingDays: "30"
      }
    ],
    sell: [
      {
        id: "seed-sell-1", code: "XC202611300001", creator: "王五1",
        createTime: "2026-11-30 17:34:27", audit: "已审核", orgType: "加工商",
        orgName: "周文杰2", material: "板料", purity: "", spec: "", weight: "12.000",
        unitPrice: "1", totalPrice: "12.000", brand: "", reason: "1", remark: "1",
        attachment: ""
      },
      {
        id: "seed-sell-2", code: "XC202610290001", audit: "待审核",
        orgType: "客户", orgName: "深圳市安盛华钟表有限公司", weight: "12.000"
      }
    ],
    loan: [
      {
        id: "seed-loan-1", contractNo: "11", bizDate: "2026-10-29",
        returnDate: "2027-01-07", termDays: "70", remainingDays: "34",
        code: "DC202610290001", creator: "王五", createTime: "2026-10-29 18:01:12",
        audit: "待审核", orgType: "客户", orgName: "高得首饰制造（深圳）有限责任公司",
        returnNature: "原料", priceCalc: "月期初收盘单价", goldPrice: "907.32",
        interestRate: "1.00", loanType: "普通贷", material: "板料", purity: "",
        spec: "", weight: "1", reason: "", brand: "", remark: "", attachment: "",
        settleStatus: "已结清"
      }
    ]
  };

  var META = {
    buy: { title: "购金单", partyLabel: "机构名称", dateLabel: "单据日期", weightLabel: "购买重量", reasonLabel: "原因", primary: "购入库", primaryTab: "inbound" },
    lend: { title: "借金单", partyLabel: "公司名称", dateLabel: "制单日期", weightLabel: "借入重量", reasonLabel: "借入原因", primary: "借入单", primaryTab: "inbound" },
    sell: { title: "销金单", partyLabel: "公司名称", dateLabel: "制单日期", weightLabel: "销售重量", reasonLabel: "原因", primary: "销出单", primaryTab: "outbound" },
    loan: { title: "贷金单", partyLabel: "公司名称", dateLabel: "制单日期", weightLabel: "贷出重量", reasonLabel: "贷出原因", primary: "贷出单", primaryTab: "outbound" }
  };

  var ENTRY_TABS = {
    inbound: { label: "入库记录", collection: "inboundRecords", title: "入库记录", addLabel: "新增入库记录", dateLabel: "入库日期", weightLabel: "入库重量(克)" },
    outbound: { label: "出库记录", collection: "outboundRecords", title: "出库记录", addLabel: "新增出库记录", dateLabel: "出库日期", weightLabel: "出库重量(克)" },
    back: { label: "归还记录", collection: "returnRecords", title: "归还记录", addLabel: "新增归还记录", dateLabel: "归还日期", weightLabel: "归还重量(克)" },
    settle: { label: "结算清单", collection: "settlementRecords", title: "结算清单", addLabel: "新增结算记录", dateLabel: "结算日期", weightLabel: "结算重量(克)" }
  };

  var TAB_IDS = {
    buy: ["inbound"],
    lend: ["inbound", "back", "settle"],
    sell: ["outbound"],
    loan: ["outbound", "back", "settle"]
  };

  var instances = {};

  function hasValue(v) { return v !== "" && v != null; }
  function withUnit(key, unit) {
    return function (r) { return hasValue(r[key]) ? r[key] + unit : ""; };
  }
  function orgText(r) {
    return [r.orgType, r.orgName].filter(hasValue).join("：");
  }
  function termText(r, kind) {
    var parts = [];
    if (hasValue(r.termDays)) parts.push((kind === "lend" ? "借入期限" : "贷出期限") + "：" + r.termDays + "天");
    if (hasValue(r.returnDate)) {
      parts.push("到期时间：" + r.returnDate + (hasValue(r.remainingDays) ? "（剩 " + r.remainingDays + " 天）" : ""));
    }
    return parts.join("　");
  }
  function recordDate(r, kind) {
    if (kind === "buy") return r.billDate || String(r.createTime || r.createdAt || "").slice(0, 10);
    return String(r.createTime || r.createdAt || "").slice(0, 10);
  }

  function field(name, label, extra) {
    return Object.assign({ name: name, label: label }, extra || {});
  }
  function numberField(name, label, extra) {
    return field(name, label, Object.assign({ type: "number", min: "0", step: "any" }, extra || {}));
  }
  function dateField(name, label) {
    return field(name, label, { type: "date" });
  }
  function areaField(name, label) {
    return field(name, label, { type: "textarea", full: true });
  }

  function commonMaterialFields() {
    return [
      field("material", "原料信息"), field("purity", "成色"), field("spec", "规格"),
      numberField("weight", "重量"), field("brand", "品牌")
    ];
  }

  function commonInfoFields(kind) {
    var meta = META[kind];
    var list = [
      { label: "单据编号", key: "code" },
      { label: "制单人", key: "creator" },
      { label: "制单时间", key: "createTime" },
      { label: "审核状态", key: "audit" }
    ];
    if (kind === "buy") list.splice(1, 0, { label: "单据日期", key: "billDate" });
    list = list.concat([
      { label: kind === "buy" ? "机构对象" : kind === "sell" ? "购买对象" : "机构类型", key: "orgType" },
      { label: kind === "buy" ? "机构名称" : "公司名称", key: "orgName" }
    ]);
    if (kind === "buy") list.push({ label: "是否平仓", key: "closed" });
    if (kind === "lend" || kind === "loan") {
      list.push(
        { label: "归还性质", key: "returnNature" },
        { label: "金价计算方式", key: "priceCalc" },
        { label: "金价", value: withUnit("goldPrice", "元") },
        { label: "利率", value: withUnit("interestRate", "%") },
        { label: "借贷类型", key: "loanType" }
      );
    }
    list.push(
      { label: "原料信息", key: "material" }, { label: "成色", key: "purity" },
      { label: "规格", key: "spec" }, { label: "重量", value: withUnit("weight", "克") }
    );
    if (kind === "buy" || kind === "sell") {
      list.push(
        { label: "单价", value: withUnit("unitPrice", "元") },
        { label: "总价", value: withUnit("totalPrice", "元") }
      );
    }
    list.push({ label: "品牌", key: "brand" });
    if (kind === "lend" || kind === "loan") {
      list.push({ label: "剩余天数（原页快照）", value: withUnit("remainingDays", "天") });
    }
    if (kind === "loan") list.push({ label: "结清状态", key: "settleStatus" });
    list.push(
      { label: meta.reasonLabel, key: "reason" }, { label: "备注", key: "remark" },
      { label: "附件", key: "attachment" }
    );
    return list;
  }

  function loanInfoFields(kind) {
    var list = commonInfoFields(kind);
    if (kind !== "lend" && kind !== "loan") return list;
    var prefix = kind === "lend" ? "借入时间" : "贷出时间";
    list.splice(1, 0,
      { label: "合同编号", key: "contractNo" },
      { label: prefix, key: "bizDate" },
      { label: "归还时间", key: "returnDate" },
      { label: "期限", value: withUnit("termDays", "天") }
    );
    return list;
  }

  function commonFormFields(kind) {
    var meta = META[kind];
    var fields = [field("code", "单据编号", { required: true })];
    if (kind === "buy") fields.push(dateField("billDate", "单据日期"));
    fields.push(field("creator", "制单人"));
    fields.push(field("createTime", "制单时间", { placeholder: "YYYY-MM-DD HH:mm:ss" }));
    fields.push(field("orgType", kind === "buy" ? "机构对象" : kind === "sell" ? "购买对象" : "机构类型", { placeholder: "如：客户 / 加工商" }));
    fields.push(field("orgName", kind === "buy" ? "机构名称" : "公司名称"));
    if (kind === "buy") fields.push(field("closed", "是否平仓", { type: "select", options: ["否", "是"] }));
    if (kind === "lend" || kind === "loan") {
      fields.push(
        field("returnNature", "归还性质"), field("priceCalc", "金价计算方式"),
        numberField("goldPrice", "金价"), numberField("interestRate", "利率(%)"),
        field("loanType", "借贷类型")
      );
    }
    fields.push(
      field("material", "原料信息"), field("purity", "成色"), field("spec", "规格"),
      numberField("weight", "重量(克)"), field("brand", "品牌")
    );
    if (kind === "buy" || kind === "sell") {
      fields.push(numberField("unitPrice", "单价(元)"), numberField("totalPrice", "总价(元)"));
    }
    if (kind === "lend" || kind === "loan") {
      fields.push(numberField("remainingDays", "剩余天数（快照）", { step: "1", placeholder: "原静态页示例值，不自动计算" }));
    }
    if (kind === "loan") fields.push(field("settleStatus", "结清状态", { type: "select", options: ["未结清", "已结清"] }));
    fields.push(areaField("reason", meta.reasonLabel), areaField("remark", "备注"));
    fields.push(field("attachment", "附件", {
      type: "file", full: true, accept: "*/*",
      hint: "仅记录文件名，不上传；编辑时不重选则保留原文件名。"
    }));
    return fields;
  }

  function loanFormFields(kind) {
    var fields = commonFormFields(kind);
    if (kind !== "lend" && kind !== "loan") return fields;
    fields.unshift(
      field("contractNo", "合同编号"),
      dateField("bizDate", kind === "lend" ? "借入时间" : "贷出时间"),
      dateField("returnDate", "归还时间"),
      numberField("termDays", "期限(天)", { step: "1" })
    );
    return fields;
  }

  function entryFields(type) {
    var def = ENTRY_TABS[type];
    var fields = [dateField("date", def.dateLabel)];
    if (type === "settle") {
      fields.push(numberField("weight", def.weightLabel));
      fields.push(numberField("interest", "利息/费用(元)"));
      fields.push(numberField("amount", "结算金额(元)"));
      fields.push(field("nature", "结算方式"));
    } else {
      fields.push(numberField("weight", def.weightLabel));
      if (type === "back") fields.push(field("nature", "归还性质"));
    }
    fields.push(field("operator", "经办人"));
    fields.push(areaField("remark", "备注"));
    return fields;
  }

  function ensureStyle() {
    if (document.getElementById("metal-pages-style")) return;
    var style = document.createElement("style");
    style.id = "metal-pages-style";
    style.textContent =
      ".pc-metal-entry-head{display:flex;align-items:center;gap:12px;margin-bottom:12px}" +
      ".pc-metal-entry-head .pc-sec{margin:0!important}" +
      ".pc-metal-entry-head .btn{margin-left:auto}" +
      ".pc-metal-note{margin:0 0 16px;padding:9px 12px;border:1px dashed #ccd8e5;background:#f8fafc;color:#748196;font-size:12px;line-height:1.7}" +
      ".pc-metal-entry-head .pc-metal-note{margin:0;padding:0;border:0;background:transparent}" +
      ".pc-metal-settled{display:inline-block;margin:0 0 16px;padding:5px 12px;border:1px solid #73ad66;border-radius:3px;color:#5b964e;font-size:13px;font-weight:600;transform:rotate(-2deg)}" +
      ".pc-metal-table-wrap{overflow:auto;max-height:390px;border:1px solid #e1e7ef;background:#fff}" +
      ".pc-metal-table{width:100%;border-collapse:collapse;font-size:12px}" +
      ".pc-metal-table th,.pc-metal-table td{height:38px;padding:7px 10px;border-bottom:1px solid #edf1f5;text-align:left;white-space:nowrap}" +
      ".pc-metal-table th{position:sticky;top:0;z-index:1;background:#f4f7fb;color:#657286;font-weight:600}" +
      ".pc-metal-table td{color:#334258}" +
      ".pc-metal-table .pc-metal-empty{padding:54px 0;text-align:center;color:#8a96a8}" +
      ".pc-metal-del{border:0;background:transparent;color:#d9363e;cursor:pointer;font:inherit;padding:0}";
    document.head.appendChild(style);
  }

  function init(kind) {
    if (instances[kind]) return instances[kind];
    if (!META[kind] || !window.ProtoRecordPage || !window.ProtoStore || !window.ProtoUI) return null;
    ensureStyle();

    var UI = window.ProtoUI;
    var store = window.ProtoStore;
    var meta = META[kind];
    var pageKey = "metal-" + kind + "-gold";
    var root = document.getElementById("pc-app");
    if (!root) return null;

    /* ProtoRecordPage 的日期筛选是通用文本包含匹配。这里在不改公共组件的前提下，
     * 将起止日期转换为区间判断；range 仅在点击搜索或查询框回车时同步。 */
    var range = { startDate: "", endDate: "" };
    function syncRange() {
      ["startDate", "endDate"].forEach(function (name) {
        var el = root.querySelector('[data-query="' + name + '"]');
        if (el) range[name] = el.value;
      });
    }
    root.addEventListener("click", function (e) {
      var actionEl = e.target.closest && e.target.closest("[data-action]");
      if (!actionEl) return;
      var action = actionEl.getAttribute("data-action");
      if (action === "search") syncRange();
      else if (action === "reset") { range.startDate = ""; range.endDate = ""; }
    }, true);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches && e.target.matches("[data-query]")) syncRange();
    }, true);

    function inDateRange(r) {
      var day = recordDate(r, kind);
      if (!day) return false;
      day = String(day).slice(0, 10);
      if (range.startDate && day < range.startDate) return false;
      if (range.endDate && day > range.endDate) return false;
      return true;
    }
    function dateMatch(name) {
      return function (r) {
        var q = range[name] || "";
        return q && inDateRange(r) ? q : "__metal_date_out__";
      };
    }

    var tabs = [{ id: "base", label: "基本信息" }].concat(TAB_IDS[kind].map(function (id) {
      return { id: id, label: ENTRY_TABS[id].label };
    }), [{ id: "log", label: "操作日志" }]);

    function entryRows(r, type) {
      var def = ENTRY_TABS[type];
      return Array.isArray(r[def.collection]) ? r[def.collection] : [];
    }

    function entryTabHtml(r, type) {
      var def = ENTRY_TABS[type];
      var fields = entryFields(type);
      var rows = entryRows(r, type);
      var head = '<div class="pc-metal-entry-head"><h3 class="pc-sec">' + UI.esc(def.title) + "</h3>" +
        '<span class="pc-metal-note">共 ' + rows.length + " 条，仅保存在当前浏览器；不生成真实库存或财务凭证。</span>" +
        '<button type="button" class="btn primary sm" data-metal-add="' + type + '">+ ' + UI.esc(def.addLabel) + "</button></div>";
      var table = '<div class="pc-metal-table-wrap"><table class="pc-metal-table" style="min-width:' +
        Math.max(760, (fields.length + 2) * 118) + 'px"><thead><tr><th>序号</th>' +
        fields.map(function (f) { return "<th>" + UI.esc(f.label) + "</th>"; }).join("") +
        "<th>操作</th></tr></thead><tbody>";
      if (!rows.length) {
        table += '<tr><td colspan="' + (fields.length + 2) + '"><div class="pc-metal-empty">暂无数据（原型演示）</div></td></tr>';
      } else {
        table += rows.map(function (row, index) {
          return "<tr><td>" + (index + 1) + "</td>" + fields.map(function (f) {
            var v = row[f.name];
            var unit = f.name === "weight" ? " 克" : f.name === "amount" || f.name === "interest" ? " 元" : "";
            return "<td>" + UI.esc(hasValue(v) ? v + unit : "—") + "</td>";
          }).join("") + '<td><button type="button" class="pc-metal-del" data-metal-del="' + type + '" data-metal-index="' + index + '">删除</button></td></tr>';
        }).join("");
      }
      table += "</tbody></table></div>";
      return head + table;
    }

    function afterInfo(r) {
      var html = "";
      if (kind === "loan" && r.settleStatus === "已结清") {
        html += '<div class="pc-metal-settled">已结清（原页示例标记，非真实结算状态）</div>';
      }
      return html + '<div class="pc-metal-note">原型说明：入库、出库、归还与结算页签仅维护本地明细；总价、利息、到期天数和结清状态均不自动计算，也不回写库存或财务。</div>';
    }

    var config = {
      title: meta.title,
      storageKey: pageKey,
      seed: SEEDS[kind],
      idPrefix: "metal-" + kind + "-",
      newId: function () { return "metal-" + kind + "-" + Date.now() + "-" + Math.floor(Math.random() * 1000); },
      doc: "metal-records",
      showExport: true,
      exportName: meta.title,
      filters: [
        { name: "code", label: "单据编号", placeholder: "请输入单据编号" },
        { name: "party", label: "公司名称", placeholder: kind === "buy" ? "客户 / 加工商 / 机构名称" : "请输入公司名称", match: function (r) { return [r.orgName, r.companyName].join(" "); } },
        { name: "audit", label: "审核状态", type: "select", placeholder: "全部状态", options: ["待审核", "已审核", "不通过"] },
        { name: "startDate", label: meta.dateLabel + "起", type: "date", match: dateMatch("startDate") },
        { name: "endDate", label: meta.dateLabel + "止", type: "date", match: dateMatch("endDate") }
      ],
      cardTitle: function (r) { return r.code || "未填写单据编号"; },
      cardLines: [
        { value: function (r) { return kind === "buy" ? orgText(r) : "公司名称：" + (r.orgName || ""); } },
        kind === "buy" || kind === "sell" ? {
          value: function (r) {
            if (!hasValue(r.weight) || !Number.isFinite(Number(r.weight))) return "";
            var text = String(r.weight);
            var decimals = text.indexOf(".") >= 0 ? text.split(".")[1].length : 0;
            var fixed = Math.max(kind === "sell" ? 3 : 2, decimals);
            return meta.weightLabel + "：" + Number(r.weight).toFixed(fixed) + "克";
          }
        } : { value: function (r) { return termText(r, kind); } },
        kind === "loan" ? { value: function (r) { return r.settleStatus ? "结清状态：" + r.settleStatus : ""; } } : null
      ].filter(Boolean),
      infoTitle: "基础信息",
      infoFields: loanInfoFields(kind),
      afterInfo: afterInfo,
      tabs: tabs,
      renderTab: function (r, activeTab) { return entryTabHtml(r, activeTab); },
      formWide: true,
      formColumns: 3,
      addTitle: "新增" + meta.title,
      editTitle: "编辑" + meta.title,
      formFields: loanFormFields(kind),
      validateSave: function (data, old, list) {
        if (!data.code) return "请输入单据编号";
        var duplicate = list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); });
        if (duplicate) return "单据编号已存在，请更换";
        var numericLabels = {
          weight: "重量", unitPrice: "单价", totalPrice: "总价",
          goldPrice: "金价", interestRate: "利率"
        };
        var numericKeys = Object.keys(numericLabels);
        for (var i = 0; i < numericKeys.length; i++) {
          var key = numericKeys[i];
          if (hasValue(data[key]) && (!Number.isFinite(Number(data[key])) || Number(data[key]) < 0)) {
            return "请输入正确的" + numericLabels[key] + "（不小于 0 的数字）";
          }
        }
        var dayLabels = { termDays: "期限", remainingDays: "剩余天数" };
        var dayKeys = Object.keys(dayLabels);
        for (var j = 0; j < dayKeys.length; j++) {
          var dayKey = dayKeys[j];
          if (hasValue(data[dayKey]) && (!/^\d+$/.test(data[dayKey]) || Number(data[dayKey]) < 0)) {
            return dayLabels[dayKey] + "须为不小于 0 的整数天数";
          }
        }
        if (old && !data.attachment) data.attachment = old.attachment || "";
        return "";
      },
      extraActions: [
        { id: "primary-entry", label: meta.primary },
        kind === "loan" ? { id: "send-mail", label: "发邮件" } : null
      ].filter(Boolean),
      onAction: function (action, r, api) {
        if (action === "send-mail") {
          UI.toast("原型不发送真实邮件；请在接入邮件服务后确认模板与收件人规则");
          return;
        }
        if (action !== "primary-entry") return;
        var tabButton = root.querySelector('.pc-detail-tab[data-tab="' + meta.primaryTab + '"]');
        if (tabButton) tabButton.click();
        openEntryForm(r, meta.primaryTab, api.render);
      },
      onRender: function (el, current, render) {
        el.querySelectorAll("[data-metal-add]").forEach(function (button) {
          button.addEventListener("click", function () {
            if (!current) return;
            openEntryForm(current, button.getAttribute("data-metal-add"), render);
          });
        });
        el.querySelectorAll("[data-metal-del]").forEach(function (button) {
          button.addEventListener("click", function () {
            if (!current) return;
            var type = button.getAttribute("data-metal-del");
            var index = Number(button.getAttribute("data-metal-index"));
            deleteEntry(current, type, index, render);
          });
        });
      },
      exportColumns: loanInfoFields(kind)
    };

    function saveEntries(record, type, values, render) {
      var def = ENTRY_TABS[type];
      var latest = store.records(pageKey).filter(function (r) { return r.id === record.id; })[0] || record;
      if (!Array.isArray(latest[def.collection])) latest[def.collection] = [];
      latest[def.collection].push(values);
      var res = store.saveRecord(pageKey, latest);
      if (!res.ok) { UI.toast(res.message, true); return false; }
      UI.toast("已新增本地明细");
      render();
      return true;
    }

    function openEntryForm(record, type, render) {
      var def = ENTRY_TABS[type];
      if (!def) return;
      var fields = entryFields(type);
      UI.formModal({
        title: def.addLabel + "（" + record.code + "）",
        wide: true,
        columns: 2,
        fields: fields,
        values: {},
        mode: "add",
        submitText: "保存明细",
        onSubmit: function (data) {
          if (!data.date) { UI.toast("请选择" + def.dateLabel, true); return false; }
          if (type !== "settle" && (!hasValue(data.weight) || Number(data.weight) <= 0)) {
            UI.toast("请输入大于 0 的重量", true); return false;
          }
          var numeric = ["weight", "interest", "amount"];
          for (var i = 0; i < numeric.length; i++) {
            var key = numeric[i];
            if (hasValue(data[key]) && (!Number.isFinite(Number(data[key])) || Number(data[key]) < 0)) {
              UI.toast("请输入正确的数值：" + key, true); return false;
            }
          }
          return saveEntries(record, type, data, render);
        }
      });
    }

    function deleteEntry(record, type, index, render) {
      var def = ENTRY_TABS[type];
      UI.confirm({
        title: "删除本地明细",
        danger: true,
        content: "确定删除第 " + (index + 1) + " 条" + def.title + "吗？仅删除当前浏览器中的原型数据。",
        okText: "删除",
        onConfirm: function () {
          var latest = store.records(pageKey).filter(function (r) { return r.id === record.id; })[0];
          if (!latest || !Array.isArray(latest[def.collection])) return;
          latest[def.collection].splice(index, 1);
          var res = store.saveRecord(pageKey, latest);
          if (!res.ok) { UI.toast(res.message, true); return false; }
          UI.toast("明细已删除");
          render();
        }
      });
    }

    var page = window.ProtoRecordPage.init(config);
    instances[kind] = page;
    return page;
  }

  function autoInit() {
    var body = document.body;
    if (body && body.getAttribute("data-metal-page")) init(body.getAttribute("data-metal-page"));
  }

  window.MetalPages = { init: init, seeds: SEEDS, meta: META };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoInit);
  else autoInit();
})();
