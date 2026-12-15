/* 辅料档案：新增/编辑共用表单、统一审核、附件占位与导入模板 */
(function () {
  "use strict";
  var UI = window.ProtoUI, store = window.ProtoStore, A = window.AuxCommon;
  var PAGE = "aux-archives";
  A.init();

  function fileText(name) { return name || "未选择文件"; }

  window.ProtoRecordPage.init({
    title: "辅料档案", storageKey: PAGE, seed: A.archiveSeed, idPrefix: "FL-",
    filters: [
      { name: "code", label: "辅料编码", placeholder: "请输入辅料编码" },
      { name: "name", label: "辅料名称", placeholder: "请输入辅料名称" },
      { name: "audit", label: "审核状态", type: "select", placeholder: "请选择", options: ["待审核", "已审核", "不通过"] }
    ],
    cardTitle: function (r) { return r.name; },
    cardLines: [
      { label: "辅料编码", key: "code" }, { label: "所属分类", key: "category" },
      { label: "规格", key: "spec" }, { label: "生产配件", key: "productionPart" }
    ],
    infoTitle: "辅料信息",
    infoFields: [
      { label: "编号", key: "code" }, { label: "名称", key: "name" }, { label: "所属分类", key: "category" },
      { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "属性", key: "property" },
      { label: "是否生产配件", key: "productionPart" }, { label: "审核状态", key: "audit" },
      { label: "安全库存", key: "safetyStock" }, { label: "标准成本", key: "standardCost" },
      { label: "最高进价", key: "maxPurchasePrice" }, { label: "最低售价", key: "minSalePrice" },
      { label: "采购价", key: "purchasePrice" }, { label: "销售价", key: "salePrice" },
      { label: "备注", key: "remark" }, { label: "创建人", key: "creator" },
      { label: "创建时间", key: "createTime" }, { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" }
    ],
    afterInfo: function (r) {
      return '<h3 class="pc-sec">辅料附件</h3><div class="pc-photo-grid">' +
        '<figure><div class="pc-photo">' + UI.esc(fileText(r.attachment)) + '</div><figcaption>附件文件</figcaption></figure>' +
        '<figure><div class="pc-photo">' + UI.esc(fileText(r.image)) + '</div><figcaption>辅料图片</figcaption></figure></div>';
    },
    formWide: true, formColumns: 3, formSide: true,
    formFields: [
      { name: "name", label: "名称", required: true },
      { name: "category", label: "所属分类", type: "select", required: true, options: A.CATEGORIES },
      { name: "spec", label: "规格" },
      { name: "code", label: "辅料编码", required: true, placeholder: "保存时校验唯一" },
      { name: "unit", label: "单位", type: "select", required: true, options: A.UNITS },
      { name: "property", label: "属性", type: "select", required: true, options: A.PROPERTIES },
      { name: "productionPart", label: "是否生产配件", type: "radio", required: true, default: "非配件", options: ["配件", "非配件"] },
      { name: "safetyStock", label: "安全库存", type: "number", min: 0 },
      { name: "standardCost", label: "标准成本", type: "number", min: 0 },
      { name: "salePrice", label: "销售价", type: "number", min: 0 },
      { name: "maxPurchasePrice", label: "最高进价", type: "number", min: 0 },
      { name: "minSalePrice", label: "最低售价", type: "number", min: 0 },
      { name: "purchasePrice", label: "采购价", type: "number", min: 0 },
      { name: "remark", label: "备注", full: true },
      { name: "attachment", label: "附件文件", type: "file", side: true, accept: "*/*", hint: "原型只记录文件名，不上传文件内容" },
      { name: "image", label: "辅料图片", type: "file", side: true, accept: "image/*", hint: "原型只记录文件名，不保存图片" }
    ],
    validateSave: function (data, old, list) {
      if (list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); })) return "辅料编码已存在";
      var numeric = ["safetyStock", "standardCost", "salePrice", "maxPurchasePrice", "minSalePrice", "purchasePrice"];
      for (var i = 0; i < numeric.length; i++) {
        var key = numeric[i];
        if (data[key] && Number(data[key]) < 0) return "价格或库存不能为负数";
      }
      if (data.maxPurchasePrice && data.purchasePrice && Number(data.purchasePrice) > Number(data.maxPurchasePrice)) return "采购价不能高于最高进价";
      if (data.minSalePrice && data.salePrice && Number(data.salePrice) < Number(data.minSalePrice)) return "销售价不能低于最低售价";
      return "";
    },
    onSaved: function (r, isEdit) {
      if (!isEdit) {
        r.creator = "演示用户";
        r.createTime = r.createdAt;
        r.opening = { "待质检": 0, "合格": 0, "不合格": 0 };
        store.saveRecord(PAGE, r);
      } else {
        r.updater = "演示用户";
        store.saveRecord(PAGE, r);
      }
    },
    toolbarActions: [{ id: "import", label: "导入" }, { id: "template", label: "下载模板" }],
    onToolbarAction: function (action, api) {
      if (action === "template") {
        UI.downloadCsv("辅料导入模板.csv", [
          { label: "辅料编码", key: "code" }, { label: "辅料名称", key: "name" }, { label: "所属分类", key: "category" },
          { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "属性", key: "property" },
          { label: "是否生产配件", key: "productionPart" }, { label: "安全库存", key: "safetyStock" },
          { label: "标准成本", key: "standardCost" }, { label: "采购价", key: "purchasePrice" }
        ], []);
        UI.toast("模板已下载；带 * 的字段在正式导入时必填");
      }
      if (action === "import") openImport(api);
    },
    showExport: true, exportName: "辅料档案", doc: "aux-archive",
    exportColumns: [
      { label: "辅料编码", key: "code" }, { label: "名称", key: "name" }, { label: "分类", key: "category" },
      { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "属性", key: "property" },
      { label: "生产配件", key: "productionPart" }, { label: "审核状态", key: "audit" },
      { label: "安全库存", key: "safetyStock" }, { label: "标准成本", key: "standardCost" }, { label: "采购价", key: "purchasePrice" }
    ]
  });

  function openImport(api) {
    UI.modal({
      title: "导入辅料档案", right: true,
      body: '<div class="pc-import-box"><p>请选择按模板填写的 CSV 文件。原型会校验表头、编码重复及必填项，不连接正式导入服务。</p>' +
        '<input type="file" id="pc-aux-import" accept=".csv,text/csv" style="width:100%;margin:14px 0">' +
        '<div class="pc-sub-text">支持字段：辅料编码、辅料名称、所属分类、规格、单位、属性、是否生产配件、安全库存、标准成本、采购价。</div>' +
        '<div id="pc-import-result" class="pc-import-result"></div></div>',
      footer: '<button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="pc-import-start">校验并导入</button>',
      onMount: function (mask) {
        mask.querySelector("#pc-import-start").onclick = function () {
          var input = mask.querySelector("#pc-aux-import");
          var file = input.files && input.files[0];
          if (!file) return UI.toast("请先选择 CSV 文件", true);
          var reader = new FileReader();
          reader.onload = function () {
            var rows = A.parseCsv(reader.result);
            if (rows.length < 2) return showImportError(mask, "文件没有数据行");
            var head = rows[0], expected = ["辅料编码", "辅料名称", "所属分类", "单位"];
            var missing = expected.filter(function (x) { return head.indexOf(x) < 0; });
            if (missing.length) return showImportError(mask, "缺少必需列：" + missing.join("、"));
            var list = store.records(PAGE), added = 0, errors = [];
            rows.slice(1).forEach(function (cells, index) {
              var obj = {};
              head.forEach(function (h, i) { obj[h] = cells[i] || ""; });
              var line = index + 2;
              if (!obj["辅料编码"] || !obj["辅料名称"] || !obj["所属分类"] || !obj["单位"]) {
                errors.push("第" + line + "行：必填字段为空"); return;
              }
              if (list.some(function (r) { return r.code === obj["辅料编码"]; })) {
                errors.push("第" + line + "行：编码已存在"); return;
              }
              var rec = {
                id: "FL-IMP-" + Date.now() + "-" + index, code: obj["辅料编码"], name: obj["辅料名称"],
                category: obj["所属分类"], spec: obj["规格"] || "", unit: obj["单位"], property: obj["属性"] || "辅料",
                productionPart: obj["是否生产配件"] === "配件" ? "配件" : "非配件",
                safetyStock: obj["安全库存"] || "", standardCost: obj["标准成本"] || "", purchasePrice: obj["采购价"] || "",
                audit: "待审核", creator: "演示用户", opening: { "待质检": 0, "合格": 0, "不合格": 0 }
              };
              store.saveRecord(PAGE, rec); list.push(rec); added++;
            });
            var result = mask.querySelector("#pc-import-result");
            result.innerHTML = '<div class="' + (errors.length ? "warn" : "ok") + '">成功导入 ' + added + ' 条；错误 ' + errors.length + ' 条。' +
              (errors.length ? "<br>" + UI.esc(errors.slice(0, 8).join("<br>")) : "") + "</div>";
            if (added) { api.render(); }
          };
          reader.readAsText(file, "UTF-8");
        };
      }
    });
  }

  function showImportError(mask, message) {
    var el = mask.querySelector("#pc-import-result");
    el.innerHTML = '<div class="warn">' + UI.esc(message) + "</div>";
  }
})();
