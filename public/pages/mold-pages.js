/* 胶模档案、出入库、出入柜与库存：仅使用原型本地数据，不连接真实库存或柜机硬件 */
(function () {
  "use strict";

  var UI = window.ProtoUI;
  var store = window.ProtoStore;
  var ARCHIVE = "mold-archives";
  var INBOUND = "mold-inbound";
  var OUTBOUND = "mold-outbound";
  var CABINET = "mold-cabinet";
  var DOC = "mold-records";
  var COMPANY = "深圳市安盛华首饰制造有限公司";

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function asText(value) { return value == null ? "" : String(value); }
  function numberText(value) { return value == null || value === "" ? "—" : value; }
  function quantityWithUnit(value, unit) {
    if (value == null || value === "") return "—";
    return value + (unit || "");
  }

  function itemText(r) {
    return (r.items || []).map(function (it) {
      return [it.code, it.name, it.moldNos, it.spec].join(" ");
    }).join(" ");
  }

  function itemSummary(r) {
    if (!r.items || !r.items.length) return "原页未提供明细";
    return r.items.map(function (it) {
      return (it.code || "—") + " " + (it.name || "") +
        (it.moldNos ? "（模号：" + it.moldNos + "）" : "");
    }).join("；");
  }

  function inDateRange(r, query) {
    var date = r.bizDate || "";
    var from = query.dateFrom || query.from || "";
    var to = query.dateTo || query.to || "";
    if (from && (!date || date < from)) return false;
    if (to && (!date || date > to)) return false;
    return true;
  }

  function moldNoList(r) {
    var raw = r.moldNoText != null ? r.moldNoText : (r.moldNos || []).join(",");
    return String(raw || "").split(/[\n,，;；\s]+/).filter(Boolean);
  }

  function stampSaved(pageKey, r, isEdit, page) {
    if (isEdit) {
      r.updater = "演示用户";
      r.updateTime = r.updatedAt || r.updateTime;
    } else {
      if (!r.creator) r.creator = "演示用户";
      r.createTime = r.createdAt || r.createTime;
      r.updater = "";
      r.updateTime = "";
    }
    store.saveRecord(pageKey, r);
    if (page) page.render();
  }

  function snapshotNote(text) {
    return function (root) {
      var card = root.querySelector(".pc-filter-card");
      if (!card) return;
      var note = document.createElement("div");
      note.className = "mold-data-note";
      note.textContent = text;
      card.insertAdjacentElement("afterend", note);
    };
  }

  function numericError(data, keys) {
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (data[key] != null && data[key] !== "" && (!isFinite(Number(data[key])) || Number(data[key]) < 0)) {
        return "数值字段不能为负数或非数字";
      }
    }
    return "";
  }

  function codeUnique(data, old, list, label, field) {
    field = field || "code";
    if (list.some(function (r) { return r[field] === data[field] && (!old || r.id !== old.id); })) {
      return label + "已存在";
    }
    return "";
  }

  /* ------------------------------ 胶模档案 ------------------------------ */

  var archiveSeed = [
    {
      id: "mold-jm170022", code: "JM170022", name: "光沙电铸硬金葫芦转运珠1", audit: "待审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "1",
      creator: "陈七", createTime: "2026-05-19 16:53:08", updater: "李四", updateTime: "2026-12-02 15:50:31",
      moldTotal: "22", stockQty: "22", qtyUnit: "套", productCode: "PJ301020062", productName: "170022器件",
      productSpec: "无", attachment: "", image: "", moldNoText: ""
    },
    {
      id: "mold-jm170025", code: "JM170025", name: "光沙电铸硬金钱币转运珠", audit: "已审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", moldTotal: "10", stockQty: "6", qtyUnit: "套",
      productCode: "PJ301020065", productName: "", productSpec: "", attachment: "", image: "", moldNoText: ""
    },
    {
      id: "mold-jm270199", code: "JM270199", name: "光沙电铸硬金六字真言转运珠", audit: "已审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", moldTotal: "2", stockQty: "2", qtyUnit: "套",
      productCode: "PJ301020079", productName: "", productSpec: "", attachment: "", image: "", moldNoText: ""
    },
    {
      id: "mold-jm1700231", code: "JM1700231", name: "光沙电铸硬金福袋福字转运珠", audit: "待审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", moldTotal: "29", stockQty: "29", qtyUnit: "套",
      productCode: "PJ301020063", productName: "", productSpec: "", attachment: "", image: "", moldNoText: ""
    },
    {
      id: "mold-jm270073", code: "JM270073", name: "光身硬金福字貔貅配编绳手链红色胶模", audit: "已审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", moldTotal: "16", stockQty: "16", qtyUnit: "套",
      productCode: "270073", productName: "", productSpec: "", attachment: "", image: "", moldNoText: ""
    },
    {
      id: "mold-jm270072", code: "JM270072", name: "光身硬金貔貅配编绳手链红色蜡件胶模", audit: "已审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", moldTotal: "12", stockQty: "12", qtyUnit: "套",
      productCode: "PJ301020112", productName: "", productSpec: "", attachment: "", image: "", moldNoText: ""
    },
    {
      id: "mold-jm270071", code: "JM270071", name: "光身硬金貔貅配编绳手链红色蜡件胶模", audit: "已审核",
      category: "生产易耗", spec: "", unit: "个", property: "模具", safetyStock: "", standardCost: "",
      maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", moldTotal: "2", stockQty: "2", qtyUnit: "套",
      productCode: "PJ301020111", productName: "", productSpec: "", attachment: "", image: "", moldNoText: ""
    }
  ];

  function archiveAfterInfo(r) {
    var product = r.productCode || r.productName || r.productSpec;
    return '<h3 class="pc-sec">胶模附件</h3><div class="pc-photo-grid mold-photo-grid">' +
      '<figure><div class="pc-photo">' + UI.esc(r.attachment || "暂无文件") + '</div><figcaption>附件文件</figcaption></figure>' +
      '<figure><div class="pc-photo">' + UI.esc(r.image || "暂无图片") + '</div><figcaption>胶模图片</figcaption></figure></div>' +
      '<h3 class="pc-sec mold-sec-second">关联产品</h3><div class="pc-table-wrap mold-related-table"><table class="pc-table"><thead><tr>' +
      '<th>产品编码</th><th>产品名称</th><th>产品规格</th></tr></thead><tbody><tr>' +
      (product ? '<td class="pc-no">' + UI.esc(r.productCode || "—") + '</td><td>' + UI.esc(r.productName || "—") +
        '</td><td>' + UI.esc(r.productSpec || "—") + "</td>"
        : '<td colspan="3"><div class="empty">暂无关联产品</div></td>') +
      "</tr></tbody></table></div>";
  }

  function moldNoTab(r) {
    var list = moldNoList(r);
    return '<h3 class="pc-sec">模号信息</h3>' +
      (list.length ? '<div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>序号</th><th>胶模模号</th></tr></thead><tbody>' +
        list.map(function (no, i) {
          return "<tr><td>" + (i + 1) + '</td><td class="pc-no">' + UI.esc(no) + "</td></tr>";
        }).join("") + "</tbody></table></div>"
        : '<div class="pc-empty-detail">暂无模号数据</div>');
  }

  var archiveExport = [
    { label: "胶模编号", key: "code" }, { label: "名称", key: "name" }, { label: "审核状态", key: "audit" },
    { label: "所属分类", key: "category" }, { label: "规格", key: "spec" }, { label: "单位", key: "unit" },
    { label: "属性", key: "property" }, { label: "模具总数", key: "moldTotal" }, { label: "在库数量（快照）", key: "stockQty" },
    { label: "关联产品编码", key: "productCode" }, { label: "关联产品名称", key: "productName" },
    { label: "安全库存", key: "safetyStock" }, { label: "标准成本", key: "standardCost" },
    { label: "最高进价", key: "maxPurchasePrice" }, { label: "最低售价", key: "minSalePrice" },
    { label: "采购价", key: "purchasePrice" }, { label: "销售价", key: "salePrice" }, { label: "备注", key: "remark" }
  ];

  function initArchive() {
    store.ensureRecords(ARCHIVE, archiveSeed);
    var page;
    page = window.ProtoRecordPage.init({
      title: "胶模档案", storageKey: ARCHIVE, idPrefix: "mold-archive-",
      filters: [
        {
          name: "keyword", label: "胶模信息", placeholder: "编号 / 名称 / 关联产品",
          match: function (r) { return [r.code, r.name, r.productCode, r.productName].join(" "); }
        },
        { name: "spec", label: "规格信息", placeholder: "请输入规格信息" },
        { name: "audit", label: "审核状态", type: "select", placeholder: "请选择", options: ["待审核", "已审核", "不通过"] }
      ],
      cardTitle: function (r) { return r.name || "未命名胶模"; },
      cardLines: [
        { label: "胶模编号", key: "code" },
        { label: "模具总数", value: function (r) { return quantityWithUnit(r.moldTotal, r.qtyUnit); } },
        { label: "关联产品", key: "productCode" },
        { label: "在库数量", value: function (r) { return quantityWithUnit(r.stockQty, r.qtyUnit); } }
      ],
      infoTitle: "基础信息",
      infoFields: [
        { label: "编号", key: "code" }, { label: "审核状态", key: "audit" }, { label: "名称", key: "name" },
        { label: "所属分类", key: "category" }, { label: "规格", key: "spec" }, { label: "单位", key: "unit" },
        { label: "属性", key: "property" }, { label: "模具总数（卡片快照）", key: "moldTotal" },
        { label: "在库数量（卡片快照）", key: "stockQty" }, { label: "卡片数量单位", key: "qtyUnit" },
        { label: "安全库存", key: "safetyStock" },
        { label: "标准成本", key: "standardCost" }, { label: "最高进价", key: "maxPurchasePrice" },
        { label: "最低售价", key: "minSalePrice" }, { label: "采购价", key: "purchasePrice" },
        { label: "销售价", key: "salePrice" }, { label: "备注", key: "remark" },
        { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
        { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" }
      ],
      tabs: [{ id: "base", label: "基本信息" }, { id: "moldno", label: "模号信息" }, { id: "log", label: "操作日志" }],
      renderTab: function (r, tab) { return tab === "moldno" ? moldNoTab(r) : ""; },
      afterInfo: archiveAfterInfo,
      formWide: true, formColumns: 3, formSide: true,
      addTitle: "新增胶模档案", editTitle: "编辑胶模档案",
      formFields: [
        { name: "code", label: "胶模编号", required: true, placeholder: "请输入编号并校验唯一" },
        { name: "name", label: "名称", required: true },
        { name: "category", label: "所属分类", placeholder: "如：生产易耗" },
        { name: "spec", label: "规格" }, { name: "unit", label: "单位", placeholder: "如：个 / 套" },
        { name: "property", label: "属性", placeholder: "如：模具" },
        { name: "moldTotal", label: "模具总数（快照）", type: "number", min: 0 },
        { name: "stockQty", label: "在库数量（快照）", type: "number", min: 0 },
        { name: "qtyUnit", label: "卡片数量单位", placeholder: "原卡片示例为套" },
        { name: "safetyStock", label: "安全库存", type: "number", min: 0 },
        { name: "standardCost", label: "标准成本", type: "number", min: 0 },
        { name: "maxPurchasePrice", label: "最高进价", type: "number", min: 0 },
        { name: "minSalePrice", label: "最低售价", type: "number", min: 0 },
        { name: "purchasePrice", label: "采购价", type: "number", min: 0 },
        { name: "salePrice", label: "销售价", type: "number", min: 0 },
        { name: "productCode", label: "关联产品编码" },
        { name: "productName", label: "关联产品名称" },
        { name: "productSpec", label: "关联产品规格" },
        { name: "moldNoText", label: "模号信息", type: "textarea", full: true, placeholder: "可选；多个模号可用逗号、空格或换行分隔，正式维护规则待确认" },
        { name: "remark", label: "备注", type: "textarea", full: true },
        { name: "attachment", label: "附件文件", type: "file", side: true, accept: "*/*", hint: "原型只记录文件名，不上传文件内容" },
        { name: "image", label: "胶模图片", type: "file", side: true, accept: "image/*", hint: "原型只记录文件名，不保存图片" }
      ],
      validateSave: function (data, old, list) {
        if (old) {
          if (!data.attachment && old.attachment) data.attachment = old.attachment;
          if (!data.image && old.image) data.image = old.image;
        }
        return codeUnique(data, old, list, "胶模编号") || numericError(data, [
          "moldTotal", "stockQty", "safetyStock", "standardCost", "maxPurchasePrice",
          "minSalePrice", "purchasePrice", "salePrice"
        ]);
      },
      onSaved: function (r, isEdit) { stampSaved(ARCHIVE, r, isEdit, page); },
      toolbarActions: [{ id: "import", label: "导入" }, { id: "template", label: "下载模板" }],
      onToolbarAction: function (action, api) {
        if (action === "template") {
          UI.downloadCsv("胶模档案导入模板.csv", [
            { label: "胶模编号", key: "code" }, { label: "名称", key: "name" },
            { label: "所属分类", key: "category" }, { label: "规格", key: "spec" },
            { label: "单位", key: "unit" }, { label: "属性", key: "property" }
          ], []);
          UI.toast("已下载空白 CSV 模板；正式 Excel 导入规则待确认");
        } else if (action === "import") {
          openArchiveImport(api);
        }
      },
      extraActions: [{ id: "print", label: "打印" }],
      onAction: function (action) { if (action === "print") UI.print(); },
      showExport: true, exportName: "胶模档案", exportColumns: archiveExport, doc: DOC,
      onRender: snapshotNote("原静态页标注共 28 条，仅保留可辨认的 7 条作为编辑种子；未展示记录未补造。档案中的总数、在库数及关联产品按原卡片/详情快照保留，不与库存或出入库单自动联动。")
    });
    return page;
  }

  function parseCsv(text) {
    text = String(text || "").replace(/^\uFEFF/, "");
    var rows = [], row = [], cell = "", quoted = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }

  function openArchiveImport(api) {
    UI.modal({
      title: "导入胶模档案", right: true,
      body: '<div class="mold-import-box"><p>请选择按模板填写的 CSV。原型仅校验表头、必填项和编号重复，不连接正式导入服务。</p>' +
        '<input type="file" id="mold-archive-file" accept=".csv,text/csv">' +
        '<div class="pc-sub-text">必需列：胶模编号、名称。新导入记录为待审核，文件不会上传。</div>' +
        '<div id="mold-import-result"></div></div>',
      footer: '<button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="mold-import-start">校验并导入</button>',
      onMount: function (mask) {
        mask.querySelector("#mold-import-start").onclick = function () {
          var input = mask.querySelector("#mold-archive-file");
          var file = input.files && input.files[0];
          if (!file) return UI.toast("请先选择 CSV 文件", true);
          var reader = new FileReader();
          reader.onload = function () {
            var rows = parseCsv(reader.result);
            if (rows.length < 2) return showImportMessage(mask, "文件没有数据行", true);
            var head = rows[0].map(function (h) { return h.trim(); });
            var codeIndex = head.indexOf("胶模编号");
            var nameIndex = head.indexOf("名称");
            if (codeIndex < 0 || nameIndex < 0) return showImportMessage(mask, "缺少必需列：胶模编号、名称", true);
            var existing = {};
            store.records(ARCHIVE).forEach(function (r) { existing[r.code] = true; });
            var added = 0, errors = [];
            rows.slice(1).forEach(function (cells, rowIndex) {
              var line = rowIndex + 2;
              var code = asText(cells[codeIndex]).trim();
              var name = asText(cells[nameIndex]).trim();
              if (!code || !name) { errors.push("第" + line + "行：编号或名称为空"); return; }
              if (existing[code]) { errors.push("第" + line + "行：编号 " + code + " 已存在"); return; }
              var rec = {
                id: "mold-import-" + Date.now() + "-" + rowIndex, code: code, name: name,
                category: head.indexOf("所属分类") >= 0 ? asText(cells[head.indexOf("所属分类")]) : "",
                spec: head.indexOf("规格") >= 0 ? asText(cells[head.indexOf("规格")]) : "",
                unit: head.indexOf("单位") >= 0 ? asText(cells[head.indexOf("单位")]) : "",
                property: head.indexOf("属性") >= 0 ? asText(cells[head.indexOf("属性")]) : "",
                audit: "待审核", moldNoText: "", items: undefined
              };
              delete rec.items;
              var res = store.saveRecord(ARCHIVE, rec);
              if (res.ok) { existing[code] = true; added++; }
              else errors.push("第" + line + "行：" + res.message);
            });
            showImportMessage(mask, "成功导入 " + added + " 条；错误 " + errors.length + " 条。" +
              (errors.length ? "<br>" + UI.esc(errors.slice(0, 8).join("<br>")) : ""), errors.length > 0);
            if (added) api.render();
          };
          reader.readAsText(file, "UTF-8");
        };
      }
    });
  }

  function showImportMessage(mask, message, warn) {
    var el = mask.querySelector("#mold-import-result");
    el.innerHTML = '<div class="' + (warn ? "warn" : "ok") + '">' + message + "</div>";
  }

  /* ------------------------------ 出入库单据 ------------------------------ */

  function billItem(productCode, name, extra) {
    return Object.assign({
      code: productCode || "", name: name || "", category: "", spec: "", unit: "",
      moldNos: "", qty: "", price: "", amount: ""
    }, extra || {});
  }

  var inboundSeed = [
    {
      id: "mold-in-1", code: "MJRK261120001", nature: "采购入库", supplier: "深圳市恒美珠宝设计有限公司",
      supplierCode: "GYSBM0014", warehouse: "模具仓", company: COMPANY, purchaser: "李四(字印组)",
      deliverer: "", deliveryNo: "", bizDate: "2026-11-20", operator: "王五1", remark: "", audit: "已审核",
      creator: "", createTime: "", updater: "", updateTime: "",
      items: [billItem("JM170022", "光沙电铸硬金葫芦转运珠1", {
        category: "生产易耗", spec: "", unit: "个",
        moldNos: "JM170022003,JM170022004,JM170022005,JM170022006,JM170…",
        price: "1", amount: "5"
      })]
    },
    {
      id: "mold-in-2", code: "", nature: "采购入库", supplier: "深圳市恒美珠宝设计有限公司", supplierCode: "GYSBM0014",
      warehouse: "模具仓", company: "", purchaser: "", deliverer: "", deliveryNo: "", bizDate: "2026-10-08",
      operator: "陈七", remark: "", audit: "已审核", creator: "", createTime: "", updater: "", updateTime: "", items: []
    },
    {
      id: "mold-in-3", code: "", nature: "采购入库", supplier: "深圳市恒美珠宝设计有限公司", supplierCode: "GYSBM0014",
      warehouse: "模具仓", company: "", purchaser: "", deliverer: "", deliveryNo: "", bizDate: "2026-10-08",
      operator: "陈七", remark: "", audit: "已审核", creator: "", createTime: "", updater: "", updateTime: "", items: []
    },
    {
      id: "mold-in-4", code: "", nature: "采购入库", supplier: "深圳市恒美珠宝设计有限公司", supplierCode: "GYSBM0014",
      warehouse: "模具仓", company: "", purchaser: "", deliverer: "", deliveryNo: "", bizDate: "2026-09-03",
      operator: "陈七", remark: "", audit: "已审核", creator: "", createTime: "", updater: "", updateTime: "", items: []
    },
    {
      id: "mold-in-5", code: "", nature: "采购入库", supplier: "深圳市恒美珠宝设计有限公司", supplierCode: "GYSBM0014",
      warehouse: "模具仓", company: "", purchaser: "", deliverer: "", deliveryNo: "", bizDate: "2026-07-17",
      operator: "陈七", remark: "", audit: "已审核", creator: "", createTime: "", updater: "", updateTime: "", items: []
    },
    {
      id: "mold-in-6", code: "", nature: "采购入库", supplier: "深圳市恒美珠宝设计有限公司", supplierCode: "GYSBM0014",
      warehouse: "模具仓", company: "", purchaser: "", deliverer: "", deliveryNo: "", bizDate: "2026-07-14",
      operator: "陈七", remark: "", audit: "已审核", creator: "", createTime: "", updater: "", updateTime: "", items: []
    }
  ];

  var outboundSeed = [];

  function billImportColumns(kind) {
    var isIn = kind === "in";
    return [
      { label: "单据编号", key: "code" }, { label: isIn ? "入库性质" : "出库性质", key: "nature" },
      { label: "供应商", key: "supplier" }, { label: "供应商编码", key: "supplierCode" },
      { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" }, { label: "所属公司", key: "company" },
      { label: isIn ? "入库日期" : "出库日期", key: "bizDate" }, { label: "操作人员", key: "operator" },
      { label: "备注", key: "remark" }, { label: "胶模编码", key: "itemCode" },
      { label: "胶模名称", key: "itemName" }, { label: "所属分类", key: "category" },
      { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "模号", key: "moldNos" },
      { label: "数量", key: "qty" }, { label: "单价", key: "price" }, { label: "金额", key: "amount" }
    ];
  }

  function openBillImport(kind, api, pageKey) {
    var isIn = kind === "in";
    var columns = billImportColumns(kind);
    UI.modal({
      title: isIn ? "导入胶模入库单" : "导入胶模出库单", right: true,
      body: '<div class="mold-import-box"><p>请使用下载的 CSV 模板，每行一张单据、一条胶模明细。原型仅做本地表头、必填项和单号重复校验。</p>' +
        '<input type="file" id="mold-archive-file" accept=".csv,text/csv">' +
        '<div class="pc-sub-text">必需列：单据编号、性质、仓库、所属公司、日期、胶模编码、胶模名称。导入后为待审核，不改动库存。</div>' +
        '<div id="mold-import-result"></div></div>',
      footer: '<button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="mold-import-start">校验并导入</button>',
      onMount: function (mask) {
        mask.querySelector("#mold-import-start").onclick = function () {
          var file = mask.querySelector("#mold-archive-file").files[0];
          if (!file) return UI.toast("请先选择 CSV 文件", true);
          var reader = new FileReader();
          reader.onload = function () {
            var rows = parseCsv(reader.result);
            if (rows.length < 2) return showImportMessage(mask, "文件没有数据行", true);
            var head = rows[0].map(function (h) { return h.trim(); });
            var index = {};
            columns.forEach(function (c) { index[c.label] = head.indexOf(c.label); });
            var required = ["单据编号", isIn ? "入库性质" : "出库性质", isIn ? "入库仓库" : "出库仓库", "所属公司", isIn ? "入库日期" : "出库日期", "胶模编码", "胶模名称"];
            var missing = required.filter(function (h) { return index[h] < 0; });
            if (missing.length) return showImportMessage(mask, "缺少必需列：" + missing.join("、"), true);
            var existing = {};
            store.records(pageKey).forEach(function (r) { existing[r.code] = true; });
            var added = 0, errors = [];
            rows.slice(1).forEach(function (cells, rowIndex) {
              var line = rowIndex + 2;
              function val(label) { var i = index[label]; return i >= 0 ? asText(cells[i]).trim() : ""; }
              var code = val("单据编号");
              var rec = {
                id: "mold-bill-imp-" + Date.now() + "-" + rowIndex, code: code,
                nature: val(isIn ? "入库性质" : "出库性质"), supplier: val("供应商"),
                supplierCode: val("供应商编码"), warehouse: val(isIn ? "入库仓库" : "出库仓库"),
                company: val("所属公司"), bizDate: val(isIn ? "入库日期" : "出库日期"),
                operator: val("操作人员"), remark: val("备注"), creator: "演示用户",
                items: [billItem(val("胶模编码"), val("胶模名称"), {
                  category: val("所属分类"), spec: val("规格"), unit: val("单位"), moldNos: val("模号"),
                  qty: val("数量"), price: val("单价"), amount: val("金额")
                })]
              };
              var missingValues = required.filter(function (h) { return !val(h); });
              if (missingValues.length) { errors.push("第" + line + "行：缺少 " + missingValues.join("、")); return; }
              if (existing[code]) { errors.push("第" + line + "行：单据编号 " + code + " 已存在"); return; }
              var numeric = numericError(rec.items[0], ["qty", "price", "amount"]);
              if (numeric) { errors.push("第" + line + "行：" + numeric); return; }
              var res = store.saveRecord(pageKey, rec);
              if (res.ok) {
                rec.createTime = rec.createdAt;
                store.saveRecord(pageKey, rec);
                existing[code] = true;
                added++;
              } else errors.push("第" + line + "行：" + res.message);
            });
            showImportMessage(mask, "成功导入 " + added + " 条；错误 " + errors.length + " 条。" +
              (errors.length ? "<br>" + UI.esc(errors.slice(0, 8).join("<br>")) : ""), errors.length > 0);
            if (added) api.render();
          };
          reader.readAsText(file, "UTF-8");
        };
      }
    });
  }

  function billItemsHtml(r, kind) {
    var isIn = kind === "in";
    var items = r.items || [];
    var head = "<th>序号</th><th>胶模编码</th><th>胶模名称</th><th>所属分类</th><th>规格</th><th>单位</th>" +
      "<th>模号</th>" + (isIn ? "" : "<th>数量</th>") + "<th>单价(元)</th><th>金额(元)</th>";
    var body = items.length ? items.map(function (it, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(it.code) + '</td><td class="pc-main-text">' + UI.esc(it.name) +
        "</td><td>" + UI.esc(it.category || "—") + "</td><td>" + UI.esc(it.spec || "—") + "</td><td>" +
        UI.esc(it.unit || "—") + '</td><td class="mold-nos-cell">' + UI.esc(it.moldNos || "—") + "</td>" +
        (isIn ? "" : "<td>" + UI.esc(numberText(it.qty)) + "</td>") +
        "<td>" + UI.esc(numberText(it.price)) + "</td><td>" + UI.esc(numberText(it.amount)) + "</td></tr>";
    }).join("") : '<tr><td colspan="' + (isIn ? 9 : 10) + '"><div class="empty">原静态页未展示该单明细，可在编辑时补录</div></td></tr>';
    return '<h3 class="pc-sec mold-bill-sec">' + (isIn ? "入库明细" : "出库明细") + "</h3>" +
      '<div class="pc-table-wrap"><table class="pc-table mold-bill-table"><thead><tr>' + head + "</tr></thead><tbody>" +
      body + "</tbody></table></div>" +
      (items.length ? '<div class="pc-sub-text mold-bill-hint">单价与金额按原字段独立保留，原型不自动换算；完整模号以原单为准。</div>' : "");
  }

  function initBill(kind) {
    var isIn = kind === "in";
    var pageKey = isIn ? INBOUND : OUTBOUND;
    var title = isIn ? "胶模入库管理" : "胶模出库管理";
    var appRoot = document.getElementById("pc-app");
    store.ensureRecords(pageKey, isIn ? inboundSeed : outboundSeed);
    var page;
    var dateQuery = { from: "", to: "" };
    /* 公共筛选器对 match 结果做包含匹配；日期需要区间比较，命中时回传当前查询值 */
    function dateMatch(key) {
      return function (r) {
        return dateQuery[key] && inDateRange(r, dateQuery) ? dateQuery[key] : "";
      };
    }
    var dateFromFilter = { name: "dateFrom", label: isIn ? "入库日期起" : "出库日期起", type: "date", match: dateMatch("from") };
    var dateToFilter = { name: "dateTo", label: isIn ? "入库日期止" : "出库日期止", type: "date", match: dateMatch("to") };

    var infoFields = [
      { label: "单据编号", key: "code" },
      { label: isIn ? "入库性质" : "出库性质", key: "nature" },
      { label: "供应商", key: "supplier" }, { label: "供应商编码", key: "supplierCode" },
      { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" },
      { label: "所属公司", key: "company" }, { label: "审核状态", key: "audit" }
    ];
    if (isIn) {
      infoFields.push({ label: "采购人员", key: "purchaser" }, { label: "来货送货人", key: "deliverer" },
        { label: "来货单号", key: "deliveryNo" });
    }
    infoFields.push(
      { label: isIn ? "入库日期" : "出库日期", key: "bizDate" },
      { label: "操作人员", key: "operator" }, { label: "备注", key: "remark" },
      { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
      { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" }
    );

    var exportColumns = [
      { label: "单据编号", key: "code" }, { label: "性质", key: "nature" },
      { label: "供应商", key: "supplier" }, { label: "供应商编码", key: "supplierCode" },
      { label: "仓库", key: "warehouse" }, { label: "所属公司", key: "company" },
      { label: "日期", key: "bizDate" }, { label: "操作人员", key: "operator" },
      { label: "审核状态", key: "audit" }, { label: "明细", value: itemSummary }
    ];

    var config = {
      title: title, storageKey: pageKey, idPrefix: isIn ? "mold-in-" : "mold-out-",
      filters: [
        {
          name: "moldNo", label: "模号", placeholder: "模号 / 胶模编码 / 名称",
          match: function (r) { return itemText(r); }
        },
        { name: "code", label: isIn ? "入库编码" : "出库编码", placeholder: "请输入单据编号" },
        { name: "supplier", label: "供应商", placeholder: "请输入供应商" },
        dateFromFilter, dateToFilter,
        { name: "audit", label: "审核状态", type: "select", placeholder: "请选择", options: ["待审核", "已审核", "不通过"] }
      ].filter(function (f) {
        return isIn || f.name !== "moldNo";
      }),
      cardTitle: function (r) { return r.supplier || r.code || "未填写供应商"; },
      cardLines: [
        { label: "单据编号", value: function (r) { return r.code || "原页未展示"; } },
        { label: isIn ? "入库性质" : "出库性质", key: "nature" },
        { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" },
        { label: "日期 / 操作", value: function (r) { return asText(r.bizDate || "—") + " / " + asText(r.operator || "—"); } }
      ],
      infoTitle: isIn ? "入库信息" : "出库信息",
      infoFields: infoFields,
      afterInfo: function (r) { return billItemsHtml(r, kind); },
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      customForm: function (old, persist) { openBillForm(kind, old, persist); },
      validateSave: function (data, old, list) {
        if (!data.code) return "请填写单据编号";
        var unique = codeUnique(data, old, list, "单据编号");
        if (unique) return unique;
        if (!data.nature) return "请填写单据性质";
        if (!data.warehouse) return "请填写仓库";
        if (!data.company) return "请填写所属公司";
        if (!data.bizDate) return "请选择日期";
        if (!old && !(data.items || []).length) return "请至少添加一条胶模明细";
        for (var i = 0; i < (data.items || []).length; i++) {
          var it = data.items[i];
          if (!it.code || !it.name) return "第 " + (i + 1) + " 行请填写胶模编码和名称";
          var err = numericError(it, ["qty", "price", "amount"]);
          if (err) return "第 " + (i + 1) + " 行：" + err;
        }
        return "";
      },
      onSaved: function (r, isEdit) { stampSaved(pageKey, r, isEdit, page); },
      extraActions: [{ id: "export-items", label: "导出明细" }],
      onAction: function (action, r) {
        if (action !== "export-items") return;
        var rows = [];
        (r.items || []).forEach(function (it) {
          rows.push(Object.assign({}, it, { billCode: r.code, bizDate: r.bizDate, supplier: r.supplier, audit: r.audit }));
        });
        UI.downloadCsv((r.code || "未命名单据") + "-胶模明细.csv", [
          { label: "单据编号", key: "billCode" }, { label: "日期", key: "bizDate" },
          { label: "供应商", key: "supplier" }, { label: "胶模编码", key: "code" },
          { label: "胶模名称", key: "name" }, { label: "分类", key: "category" },
          { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "模号", key: "moldNos" },
          { label: "数量", key: "qty" }, { label: "单价", key: "price" }, { label: "金额", key: "amount" },
          { label: "审核状态", key: "audit" }
        ], rows);
      },
      toolbarActions: [{ id: "import-bill", label: "导入" }, { id: "template-bill", label: "下载模板" }],
      onToolbarAction: function (action, api) {
        if (action === "template-bill") {
          UI.downloadCsv((isIn ? "胶模入库" : "胶模出库") + "导入模板.csv", billImportColumns(kind), []);
          UI.toast("已下载空白 CSV 模板；正式 Excel 导入规则待确认");
        } else if (action === "import-bill") {
          openBillImport(kind, api, pageKey);
        }
      },
      showExport: true, exportName: title, exportColumns: exportColumns, doc: DOC,
      onRender: snapshotNote(isIn
        ? "原静态页标注共 31 条，仅保留可辨认的 6 张卡片；除第一张外，其余单据编号、公司及明细在原页未展示，均留空待补录，不虚构。"
        : "原静态页为空列表（0 条）；新增、编辑、审核及导出均为原型本地交互，不代表已验证真实出库规则。")
    };

    if (!isIn) {
      config.filters = [
        { name: "code", label: "出库编码", placeholder: "请输入出库编码" },
        { name: "supplier", label: "供应商", placeholder: "请输入供应商" },
        dateFromFilter, dateToFilter,
        { name: "audit", label: "审核状态", type: "select", placeholder: "请选择", options: ["待审核", "已审核", "不通过"] }
      ];
    }

    page = window.ProtoRecordPage.init(config);

    function syncDateQuery() {
      var from = appRoot.querySelector('[data-query="dateFrom"]');
      var to = appRoot.querySelector('[data-query="dateTo"]');
      dateQuery.from = from ? from.value : "";
      dateQuery.to = to ? to.value : "";
    }
    appRoot.addEventListener("click", function (e) {
      var action = e.target.closest("[data-action]");
      if (!action) return;
      if (action.getAttribute("data-action") === "search") syncDateQuery();
      if (action.getAttribute("data-action") === "reset") {
        dateQuery.from = "";
        dateQuery.to = "";
      }
    }, true);
    appRoot.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches('[data-query="dateFrom"],[data-query="dateTo"]')) syncDateQuery();
    }, true);
    return page;
  }

  function fieldHtml(label, inner, required, full) {
    return '<div class="pc-form-item' + (full ? " full" : "") + '"><label>' + (required ? "<i>*</i>" : "") +
      UI.esc(label) + "</label>" + inner + "</div>";
  }

  function inputHtml(name, label, value, type, required, full, listId) {
    var list = listId ? ' list="' + listId + '"' : "";
    return fieldHtml(label, '<input type="' + (type || "text") + '" data-bill="' + name + '" value="' +
      UI.esc(value == null ? "" : value) + '" placeholder="请输入' + UI.esc(label) + '"' + list + ">", required, full);
  }

  function openBillForm(kind, old, persist) {
    var isIn = kind === "in";
    var isEdit = !!old;
    var draft = old ? clone(old) : {
      code: "", nature: "", supplier: "", supplierCode: "", warehouse: "", company: "",
      purchaser: "", deliverer: "", deliveryNo: "", bizDate: "", operator: "", remark: "", items: []
    };
    if (!Array.isArray(draft.items)) draft.items = [];
    var mask = UI.modal({
      title: (isEdit ? "编辑" : "新增") + (isIn ? "入库单" : "出库单"),
      wide: true, right: true,
      body: '<div id="mold-bill-body"></div>',
      footer: '<span class="mold-bill-foot-note">' + (isEdit ? "编辑保留原审核状态与日志" : "新增单据为待审核；新增表单不回填示例值") + "</span>" +
        '<button type="button" class="btn" data-pc-close>取消</button>' +
        '<button type="button" class="btn primary" id="mold-bill-save">保存单据</button>',
      onMount: function (m) {
        mask = m;
        m.querySelector(".pc-dialog").classList.add("mold-bill-dialog");
        m.querySelector("#mold-bill-save").onclick = save;
        paint();
      }
    });

    function headerHtml() {
      var listId = "mold-bill-suggestions";
      var html = '<datalist id="' + listId + '"><option value="采购入库"><option value="领用出库">' +
        '<option value="模具仓"><option value="' + UI.esc(COMPANY) + '"></datalist>' +
        '<div class="dlg-sec">' + (isIn ? "入库信息" : "出库信息") + '</div><div class="pc-form-grid three mold-bill-head">' +
        inputHtml("code", "单据编号", draft.code, "text", true) +
        inputHtml("nature", isIn ? "入库性质" : "出库性质", draft.nature, "text", true, false, listId) +
        inputHtml("supplier", "供应商", draft.supplier, "text", false) +
        inputHtml("supplierCode", "供应商编码", draft.supplierCode) +
        inputHtml("warehouse", isIn ? "入库仓库" : "出库仓库", draft.warehouse, "text", true, false, listId) +
        inputHtml("company", "所属公司", draft.company, "text", true, false, listId) +
        inputHtml("bizDate", isIn ? "入库日期" : "出库日期", draft.bizDate, "date", true);
      if (isIn) {
        html += inputHtml("purchaser", "采购人员", draft.purchaser);
        html += inputHtml("deliverer", "来货送货人", draft.deliverer);
        html += inputHtml("deliveryNo", "来货单号", draft.deliveryNo);
      }
      html += inputHtml("operator", "操作人员", draft.operator);
      html += inputHtml("remark", "备注", draft.remark, "text", false, true) + "</div>";
      return html;
    }

    function itemsHtml() {
      var heads = "<th>序号</th><th>胶模编码</th><th>名称</th><th>分类</th><th>规格</th><th>单位</th><th>模号</th>" +
        (isIn ? "" : "<th>数量</th>") + "<th>单价</th><th>金额</th><th>操作</th>";
      return '<div class="mold-items-head"><div class="dlg-sec">胶模明细</div><button type="button" class="btn primary sm" id="mold-item-add">+ 添加明细</button></div>' +
        '<div class="pc-table-wrap"><table class="pc-table mold-bill-table mold-edit-table"><thead><tr>' + heads + "</tr></thead><tbody>" +
        (draft.items.length ? draft.items.map(function (it, i) {
          function cell(key, type, width) {
            return '<td><input class="mold-cell-input" style="width:' + (width || 110) + 'px" type="' + (type || "text") +
              '" data-item-index="' + i + '" data-item-key="' + key + '" value="' + UI.esc(it[key] == null ? "" : it[key]) + '"></td>';
          }
          return "<tr><td>" + (i + 1) + "</td>" + cell("code", "text", 105) + cell("name", "text", 180) +
            cell("category", "text", 90) + cell("spec", "text", 80) + cell("unit", "text", 60) +
            cell("moldNos", "text", 220) + (isIn ? "" : cell("qty", "number", 70)) +
            cell("price", "number", 75) + cell("amount", "number", 75) +
            '<td><button type="button" class="link danger" data-item-del="' + i + '">删除</button></td></tr>';
        }).join("") : '<tr><td colspan="' + (isIn ? 10 : 11) + '"><div class="empty">暂无明细，请点击“添加明细”</div></td></tr>') +
        "</tbody></table></div>" +
        '<div class="pc-sub-text mold-bill-hint">新增单据至少一条明细；历史示例缺少明细时，可在编辑中补录。模号完整清单及金额计算规则待确认。</div>';
    }

    function paint() {
      var body = mask.querySelector("#mold-bill-body");
      body.innerHTML = headerHtml() + itemsHtml();
      body.querySelectorAll("[data-bill]").forEach(function (el) {
        el.addEventListener("input", function () { draft[el.getAttribute("data-bill")] = el.value; });
      });
      body.querySelectorAll("[data-item-index]").forEach(function (el) {
        el.addEventListener("input", function () {
          var i = Number(el.getAttribute("data-item-index"));
          draft.items[i][el.getAttribute("data-item-key")] = el.value;
        });
      });
      var add = body.querySelector("#mold-item-add");
      if (add) add.onclick = function () { draft.items.push(billItem()); paint(); };
      body.querySelectorAll("[data-item-del]").forEach(function (btn) {
        btn.onclick = function () {
          draft.items.splice(Number(btn.getAttribute("data-item-del")), 1);
          paint();
        };
      });
    }

    function save() {
      var res = persist(draft, old);
      if (!res.ok) { UI.toast(res.message, true); return; }
      UI.closeModal();
    }
  }

  /* ------------------------------ 出入柜记录 ------------------------------ */

  var cabinetSeed = [
    ["JMI202611200003", "生产回归", "JM170022", "光沙电铸硬金葫芦转运珠1", "5", "A1", "A1", "JM170022003,JM1700…"],
    ["JMO202611200002", "生产领用", "JM170022", "光沙电铸硬金葫芦转运珠1", "5", "A1", "A1", "JM170022003,JM1700…"],
    ["JMI202611200002", "质检存入", "JM170022", "光沙电铸硬金葫芦转运珠1", "5", "A1", "A1", "JM170022003,JM1700…"],
    ["JMO202611200001", "质检出库", "JM170022", "光沙电铸硬金葫芦转运珠1", "5", "A1", "A1", "JM170022003,JM1700…"],
    ["JMI202611200001", "新模入库", "JM170022", "光沙电铸硬金葫芦转运珠1", "5", "A1", "A1", "JM170022003,JM1700…"],
    ["JMI202610160001", "质检存入", "JM270199", "光沙电铸硬金六字真言转运珠", "2", "A32", "A32", "JM270199001,JM270…"],
    ["JMO202610160001", "质检出库", "JM270199", "光沙电铸硬金六字真言转运珠", "2", "A32", "A32", "JM270199001,JM270…"],
    ["JMI202610150002", "生产回归", "JM270199", "光沙电铸硬金六字真言转运珠", "2", "A32", "A32", "JM270199001,JM270…"],
    ["JMI202610150001", "生产回归", "JM170022", "光沙电铸硬金葫芦转运珠1", "11", "A4", "A4", "JM170022011,JM1700…"],
    ["JMO202610150002", "生产领用", "JM170022", "光沙电铸硬金葫芦转运珠1", "11", "A4", "A4", "JM170022011,JM1700…"],
    ["JMO202610150001", "生产领用", "JM270199", "光沙电铸硬金六字真言转运珠", "2", "A32", "A32", "JM270199001,JM270…"],
    ["JMI202610140001", "生产回归", "JM170022", "光沙电铸硬金葫芦转运珠1", "11", "A4", "A4", "JM170022011,JM1700…"]
  ].map(function (row, index) {
    return {
      id: "mold-cabinet-" + (index + 1), serialNo: row[0], bizType: row[1], moldCode: row[2], moldName: row[3],
      qty: row[4], locationCode: row[5], locationName: row[6], moldNos: row[7], creator: "",
      remark: "", audit: "已审核", createTime: "", updateTime: "", updater: ""
    };
  });

  function cabinetMoldNos(r) {
    var list = String(r.moldNos || "").split(/[\n,，;；\s]+/).filter(Boolean);
    return '<h3 class="pc-sec">胶模模号</h3>' + (list.length ?
      '<div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>序号</th><th>模号原文</th></tr></thead><tbody>' +
      list.map(function (no, i) { return "<tr><td>" + (i + 1) + '</td><td class="pc-no">' + UI.esc(no) + "</td></tr>"; }).join("") +
      "</tbody></table></div>" : '<div class="pc-empty-detail">暂无模号数据</div>');
  }

  function initCabinet() {
    store.ensureRecords(CABINET, cabinetSeed);
    var page;
    page = window.ProtoRecordPage.init({
      title: "出入柜记录", storageKey: CABINET, idPrefix: "mold-cabinet-",
      filters: [
        {
          name: "moldNo", label: "模号", placeholder: "模号 / 胶模编码 / 名称",
          match: function (r) { return [r.moldNos, r.moldCode, r.moldName].join(" "); }
        },
        { name: "creator", label: "创建人", placeholder: "请输入创建人" },
        { name: "locationName", label: "柜位名称", placeholder: "请输入柜位名称" },
        { name: "bizType", label: "业务类型", type: "select", placeholder: "请选择", options: ["生产回归", "生产领用", "质检存入", "质检出库", "新模入库"] },
        { name: "audit", label: "审核状态", type: "select", placeholder: "请选择", options: ["待审核", "已审核", "不通过"] }
      ],
      cardTitle: function (r) { return r.serialNo || "未填写流水号"; },
      cardLines: [
        { label: "业务类型", key: "bizType" },
        { label: "胶模", value: function (r) { return asText(r.moldCode) + " / " + asText(r.moldName); } },
        { label: "数量 / 库位", value: function (r) { return asText(r.qty || "—") + " / " + asText(r.locationName || "—"); } },
        { label: "创建人", key: "creator" }
      ],
      infoTitle: "出入柜信息",
      infoFields: [
        { label: "流水号", key: "serialNo" }, { label: "业务类型", key: "bizType" },
        { label: "审核状态", key: "audit" }, { label: "胶模编码", key: "moldCode" },
        { label: "胶模名称", key: "moldName" }, { label: "数量", key: "qty" },
        { label: "库位编码", key: "locationCode" }, { label: "库位名称", key: "locationName" },
        { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
        { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" },
        { label: "备注", key: "remark" }
      ],
      afterInfo: cabinetMoldNos,
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      formWide: true, formColumns: 3, addTitle: "新增出入柜补录", editTitle: "编辑出入柜记录",
      formFields: [
        { name: "serialNo", label: "流水号", required: true, placeholder: "原型手工补录编号，规则待确认" },
        { name: "bizType", label: "业务类型", required: true, placeholder: "如：生产领用 / 生产回归" },
        { name: "moldCode", label: "胶模编码", required: true },
        { name: "moldName", label: "胶模名称", required: true },
        { name: "qty", label: "数量", type: "number", min: 0, required: true },
        { name: "locationCode", label: "库位编码" }, { name: "locationName", label: "库位 / 柜位名称" },
        { name: "creator", label: "创建人" },
        { name: "moldNos", label: "胶模模号", type: "textarea", full: true, placeholder: "多个模号可用逗号、空格或换行分隔" },
        { name: "remark", label: "备注", type: "textarea", full: true }
      ],
      validateSave: function (data, old, list) {
        if (Number(data.qty) <= 0) return "数量必须大于 0";
        return codeUnique(data, old, list, "流水号", "serialNo") || numericError(data, ["qty"]);
      },
      onSaved: function (r, isEdit) { stampSaved(CABINET, r, isEdit, page); },
      showExport: true, exportName: "胶模出入柜记录", doc: DOC,
      onRender: snapshotNote("原静态页标注共 304 条，仅保留可辨认的 12 条；流水、业务类型、库位和模号均为页面示例，不代表已对接柜机或真实硬件。"),
      exportColumns: [
        { label: "流水号", key: "serialNo" }, { label: "业务类型", key: "bizType" },
        { label: "审核状态", key: "audit" }, { label: "胶模编码", key: "moldCode" },
        { label: "胶模名称", key: "moldName" }, { label: "数量", key: "qty" },
        { label: "库位编码", key: "locationCode" }, { label: "库位名称", key: "locationName" },
        { label: "胶模模号", key: "moldNos" }, { label: "创建人", key: "creator" }
      ]
    });
    return page;
  }

  /* ------------------------------ 只读库存 ------------------------------ */

  var stockSeed = [
    ["光沙电铸…", "JM170022", "2026-11-20 13:48:30", "5", "A1", "5"],
    ["光沙电铸…", "JM170025", "2026-05-11 16:51:25", "6", "A31", "0"],
    ["光沙电铸…", "JM270199", "2026-05-08 17:22:59", "2", "A32", "0"],
    ["光沙电铸…", "JM170023", "2026-05-08 17:19:18", "29", "A5", "0"],
    ["光身硬金…", "JM270073", "2026-04-28 15:11:32", "16", "A30", "0"],
    ["单钱币貔…", "JM270039", "2025-12-01 14:54:15", "19", "A3", "0"],
    ["中貔貅挂…", "JM270002", "2025-12-01 14:13:18", "14", "A26", "0"],
    ["平安宝宝…", "JM270007", "2025-12-01 14:16:35", "6", "A28", "0"],
    ["钱币串貔…", "JM270037", "2025-12-01 14:14:46", "6", "A27", "0"],
    ["光身硬金…", "JM270070", "2025-12-01 14:07:51", "5", "A25", "0"],
    ["钱币树貔…", "JM270038", "2025-12-01 14:17:18", "6", "A29", "0"],
    ["光身硬金…", "JM270071", "2025-12-01 14:06:50", "2", "A24", "0"],
    ["光身硬金…", "JM270072", "2025-12-01 14:05:27", "12", "A23", "0"]
  ].map(function (row, index) {
    return {
      id: "mold-stock-" + (index + 1), name: row[0], code: row[1], category: "生产易耗", spec: "", unit: "个",
      inboundTime: row[2], warehouse: "模具仓", qty: row[3], pendingQty: "0", locationName: row[4], amount: row[5]
    };
  });

  var stockExport = [
    { label: "胶模名称", key: "name" }, { label: "胶模编码", key: "code" }, { label: "所属分类", key: "category" },
    { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "入库时间", key: "inboundTime" },
    { label: "仓库名称", key: "warehouse" }, { label: "库存", key: "qty" },
    { label: "待入库数量", key: "pendingQty" }, { label: "库位名称", key: "locationName" },
    { label: "库存金额", key: "amount" }
  ];

  function initStock() {
    var root = document.getElementById("mold-stock-app");
    if (!root) return;
    var state = { page: 1, pageSize: 30, query: { keyword: "", category: "", from: "", to: "" } };

    function filtered() {
      return stockSeed.filter(function (r) {
        var q = state.query.keyword.trim().toLowerCase();
        if (q && [r.name, r.code, r.category, r.spec].join(" ").toLowerCase().indexOf(q) < 0) return false;
        if (state.query.category && r.category !== state.query.category) return false;
        var time = String(r.inboundTime).replace(" ", "T");
        if (state.query.from && time < state.query.from) return false;
        var timeToCompare = state.query.to && state.query.to.length === 16 ? time.slice(0, 16) : time;
        if (state.query.to && timeToCompare > state.query.to) return false;
        return true;
      });
    }

    function render() {
      var list = filtered();
      var pages = Math.max(1, Math.ceil(list.length / state.pageSize));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * state.pageSize;
      var rows = list.slice(start, start + state.pageSize);
      root.innerHTML = '<section class="card pc-filter-card"><div class="pc-filters">' +
        '<div class="field"><span>胶模信息</span><input data-stock-query="keyword" value="' + UI.esc(state.query.keyword) + '" placeholder="名称 / 编码 / 规格"></div>' +
        '<div class="field"><span>所属分类</span><select data-stock-query="category"><option value="">请选择</option>' +
        ["生产易耗"].map(function (c) {
          return '<option value="' + c + '"' + (state.query.category === c ? " selected" : "") + ">" + c + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><span>入库时间起</span><input type="datetime-local" data-stock-query="from" value="' + UI.esc(state.query.from) + '"></div>' +
        '<div class="field"><span>入库时间止</span><input type="datetime-local" data-stock-query="to" value="' + UI.esc(state.query.to) + '"></div>' +
        '<button type="button" class="btn primary" data-stock-action="search">搜索</button>' +
        '<button type="button" class="btn" data-stock-action="reset">重置</button>' +
        '<button type="button" class="btn" data-doc="' + DOC + '">需求文档</button><span class="grow"></span>' +
        '<button type="button" class="btn" data-stock-action="export">导出</button></div></section>' +
        '<div class="mold-data-note">原静态页标注共 27 条，当前仅保留可辨认的 13 条示例；库存数量、待入库数量、库位和金额均为原页快照，不依据出入库单自动重算。</div>' +
        '<section class="card pc-table-card mold-stock-card"><div class="pc-table-meta"><span>共 ' + list.length +
        ' 条可见示例</span><span class="grow"></span><span>只读快照，详情查看完整字段</span></div>' +
        '<div class="pc-table-wrap"><table class="pc-table pc-stock-table mold-stock-table"><thead><tr>' +
        "<th>序号</th><th>胶模名称</th><th>胶模编码</th><th>所属分类</th><th>规格</th><th>单位</th><th>入库时间</th>" +
        "<th>仓库名称</th><th>库存</th><th>待入库数量</th><th>库位名称</th><th>库存金额</th><th>操作</th></tr></thead><tbody>" +
        (rows.length ? rows.map(function (r, i) {
          return "<tr><td>" + (start + i + 1) + "</td><td>" + UI.esc(r.name) + '</td><td class="pc-no">' + UI.esc(r.code) +
            "</td><td>" + UI.esc(r.category) + "</td><td>" + UI.esc(r.spec || "—") + "</td><td>" + UI.esc(r.unit) +
            "</td><td>" + UI.esc(r.inboundTime) + "</td><td>" + UI.esc(r.warehouse) + '</td><td class="mold-qty">' +
            UI.esc(r.qty) + "</td><td>" + UI.esc(r.pendingQty) + "</td><td>" + UI.esc(r.locationName) +
            '</td><td class="mold-amount">' + UI.esc(r.amount) + '</td><td><button type="button" class="btn sm" data-stock-detail="' +
            UI.esc(r.id) + '">详情</button></td></tr>';
        }).join("") : '<tr><td colspan="13"><div class="empty">暂无数据</div></td></tr>') +
        "</tbody></table></div><div class=\"pc-pager\" id=\"mold-stock-pager\"></div></section>";
      UI.pager(root.querySelector("#mold-stock-pager"), state, list.length, render);
    }

    function saveQuery() {
      root.querySelectorAll("[data-stock-query]").forEach(function (el) {
        state.query[el.getAttribute("data-stock-query")] = el.value;
      });
      state.page = 1;
    }

    root.addEventListener("click", function (e) {
      var detail = e.target.closest("[data-stock-detail]");
      if (detail) {
        var r = stockSeed.filter(function (x) { return x.id === detail.getAttribute("data-stock-detail"); })[0];
        if (r) showStockDetail(r);
        return;
      }
      var btn = e.target.closest("[data-stock-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-stock-action");
      if (action === "search") { saveQuery(); render(); }
      else if (action === "reset") {
        state.query = { keyword: "", category: "", from: "", to: "" };
        state.page = 1; render();
      } else if (action === "export") {
        UI.downloadCsv("胶模库存快照.csv", stockExport, filtered());
        UI.toast("已导出当前筛选结果（仅原型可见示例）");
      }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-stock-query]")) { saveQuery(); render(); }
    });
    render();
  }

  function showStockDetail(r) {
    var fields = stockExport.concat([{ label: "数据性质", value: function () { return "原静态页只读快照"; } }]);
    UI.modal({
      title: "库存详情", wide: true,
      body: '<div class="pc-info-grid mold-stock-detail">' + fields.map(function (f) {
        var v = typeof f.value === "function" ? f.value(r) : r[f.key];
        return '<div class="pc-info-item"><label>' + UI.esc(f.label) + "</label><b>" +
          UI.esc(v == null || v === "" ? "—" : v) + "</b></div>";
      }).join("") + '</div><div class="mold-data-note">库存与金额是否应以审核后的出入库单、柜机记录重算，以及待入库数量口径均待确认。</div>',
      footer: '<button type="button" class="btn primary" data-pc-close>关闭</button>'
    });
  }

  window.MoldPages = {
    initArchive: initArchive,
    initInbound: function () { return initBill("in"); },
    initOutbound: function () { return initBill("out"); },
    initCabinet: initCabinet,
    initStock: initStock
  };
})();
