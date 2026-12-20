/* 辅料入库 / 出库：主从单据、辅料与配件选择、性质及不合格原因联动 */
(function () {
  "use strict";
  var UI = window.ProtoUI, store = window.ProtoStore, A = window.AuxCommon;

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function init(options) {
    var kind = options.kind;
    var isIn = kind === "inbound";
    var pageKey = "aux-" + kind;
    A.init();

    var natures = isIn ? ["采购入库", "生产入库", "调拨入库", "退货入库", "其他入库"] : ["销售出库", "领用出库", "调拨出库", "退货出库", "其它出库"];
    function partyType(nature) {
      if (isIn) return nature === "采购入库" ? "supplier" : nature === "退货入库" ? "customer" : "person";
      return nature === "销售出库" ? "customer" : nature === "退货出库" ? "supplier" : "person";
    }
    function partyLabel(nature) {
      var t = partyType(nature);
      if (t === "supplier") return "供应商";
      if (t === "customer") return "客户";
      return "内部人员";
    }
    function partyOptions(nature) {
      var t = partyType(nature);
      return t === "supplier" ? A.SUPPLIERS : t === "customer" ? A.CUSTOMERS : A.PEOPLE;
    }

    function itemRows(r) {
      var items = r.items || [];
      return '<div class="pc-sec pc-bill-sec">' + (isIn ? "入库明细" : "出库明细") +
        '<span class="pc-sub-text">性质位于数量右侧；不合格时显示原因</span></div>' +
        '<div class="pc-table-wrap"><table class="pc-table pc-bill-table"><thead><tr>' +
        '<th>序号</th><th>辅料/配件编码</th><th>货品名称</th><th>货品分类</th><th>规格</th><th>单位</th>' +
        '<th>数量</th><th>性质</th><th>不合格原因</th><th>重量(克)</th><th>单价(元)</th><th>金额(元)</th>' +
        "</tr></thead><tbody>" + (items.length ? items.map(function (it, i) {
          return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(it.code) + '</td><td class="pc-main-text">' + UI.esc(it.name) + "</td><td>" +
            UI.esc(it.category) + "</td><td>" + UI.esc(it.spec || "—") + "</td><td>" + UI.esc(it.unit) + "</td><td>" + UI.esc(it.qty) +
            '</td><td><span class="pc-nature">' + UI.esc(it.nature) + "</span></td><td>" +
            (it.nature === "不合格" ? UI.esc(it.reason || "—") : "—") + "</td><td>" + UI.esc(it.weight || "—") + "</td><td>" +
            UI.esc(it.price || "—") + "</td><td>" + UI.esc(((Number(it.qty) || 0) * (Number(it.price) || 0)).toFixed(2)) + "</td></tr>";
        }).join("") : '<tr><td colspan="12"><div class="empty">暂无明细</div></td></tr>') +
        "</tbody></table></div>";
    }

    var config = {
      title: options.title, storageKey: pageKey, seed: options.seed, idPrefix: isIn ? "IN-" : "OUT-",
      filters: [
        { name: "goods", label: "货品信息", placeholder: "货品编码 / 名称 / 规格", match: function (r) { return (r.items || []).map(function (x) { return [x.code, x.name, x.spec].join(" "); }).join(" "); } },
        { name: "code", label: isIn ? "入库编码" : "出库编码", placeholder: "请输入单据编号" },
        { name: "party", label: isIn ? "供应商" : "客户名称", placeholder: isIn ? "供应商 / 内部人员 / 客户" : "客户 / 内部人员 / 供应商", match: function (r) { return A.party(r); } }
      ],
      cardTitle: function (r) { return A.party(r); },
      cardLines: [
        { label: "单据编号", key: "code" },
        { label: isIn ? "入库性质" : "出库性质", key: "nature" },
        { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" },
        { label: "日期 / 操作", value: function (r) { return (r.bizDate || "—") + " / " + (r.creator || "—"); } }
      ],
      infoTitle: isIn ? "入库信息" : "出库信息",
      infoFields: [
        { label: "单据编号", key: "code" }, { label: isIn ? "入库性质" : "出库性质", key: "nature" },
        { label: "往来单位 / 人员", value: A.party }, { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" },
        { label: "所属公司", key: "company" }, { label: "审核状态", key: "audit" },
        { label: "采购人员", key: "purchaser", hideOut: true }, { label: "来货送货人", key: "deliverer", hideOut: true },
        { label: "来货单号", key: "deliveryNo", hideOut: true }, { label: isIn ? "入库日期" : "出库日期", key: "bizDate" },
        { label: "备注", key: "remark" }, { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
        { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" }
      ].filter(function (f) { return isIn || !f.hideOut; }),
      afterInfo: itemRows,
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      showExport: true, exportName: options.title, doc: options.doc,
      exportColumns: [
        { label: "单据编号", key: "code" }, { label: "性质", key: "nature" }, { label: "往来单位/人员", value: A.party },
        { label: "仓库", key: "warehouse" }, { label: "日期", key: "bizDate" }, { label: "审核状态", key: "audit" },
        { label: "明细", value: function (r) { return (r.items || []).map(function (it) { return it.name + "×" + it.qty + "（" + A.natureText(it) + "）"; }).join("；"); } }
      ],
      customForm: openBillForm,
      validateSave: function (data, old, list) {
        if (list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); })) return "单据编号已存在";
        if (!data.items.length) return "请至少添加一条货品明细";
        return "";
      },
      onSaved: function (r, isEdit) {
        if (isEdit) { r.updater = "演示用户"; store.saveRecord(pageKey, r); }
        else { r.creator = "演示用户"; store.saveRecord(pageKey, r); }
      },
      extraActions: [{ id: "export-items", label: "导出明细" }],
      onAction: function (action, r) {
        if (action !== "export-items") return;
        var rows = [];
        (r.items || []).forEach(function (it) { rows.push(Object.assign({}, it, { billCode: r.code, billNature: r.nature, bizDate: r.bizDate, audit: r.audit })); });
        UI.downloadCsv(r.code + "-明细.csv", [
          { label: "单据编号", key: "billCode" }, { label: "单据性质", key: "billNature" }, { label: "日期", key: "bizDate" },
          { label: "货品编码", key: "code" }, { label: "货品名称", key: "name" }, { label: "分类", key: "category" },
          { label: "规格", key: "spec" }, { label: "单位", key: "unit" }, { label: "数量", key: "qty" },
          { label: "性质", key: "nature" }, { label: "不合格原因", key: "reason" }, { label: "重量(克)", key: "weight" },
          { label: "单价", key: "price" }, { label: "审核状态", key: "audit" }
        ], rows);
      }
    };

    var page = window.ProtoRecordPage.init(config);

    function openBillForm(old, persist) {
      var isEdit = !!old;
      var list = store.records(pageKey);
      var draft = old ? clone(old) : {
        code: A.nextBillCode(kind, list), nature: "", person: "", supplier: "", customer: "", warehouse: "", company: "",
        purchaser: "", deliverer: "", deliveryNo: "", bizDate: "", remark: "", attachment: "", items: []
      };
      var view = "form";
      var pickerTab = "aux";
      var pickerQuery = "";
      var editingItem = null;
      var selectedProductCode = "";
      var mask = UI.modal({
        title: isEdit ? "编辑" + (isIn ? "入库单" : "出库单") : "新增" + (isIn ? "入库单" : "出库单"),
        wide: true, right: true,
        body: '<div id="pc-bill-body"></div>',
        footer: '<span id="pc-bill-foot-left" class="pc-bill-foot-left"></span><button type="button" class="btn" data-pc-close>取消</button>' +
          '<button type="button" class="btn primary" id="pc-bill-save">保存单据</button>',
        onMount: function (m) {
          mask = m;
          m.querySelector(".pc-dialog").classList.add("pc-bill-dialog");
          m.querySelector("#pc-bill-save").onclick = save;
          paint();
        }
      });

      function field(label, inner, required, full) {
        return '<div class="pc-form-item' + (full ? " full" : "") + '"><label>' + (required ? "<i>*</i>" : "") + UI.esc(label) + "</label>" + inner + "</div>";
      }
      function input(name, label, required, type, full, readonly) {
        return field(label, '<input type="' + (type || "text") + '" data-bill="' + name + '" value="' + UI.esc(draft[name] || "") + '"' +
          (readonly ? " readonly" : "") + ' placeholder="请输入' + UI.esc(label) + '">', required, full);
      }
      function select(name, label, options, required, placeholder) {
        return field(label, '<select data-bill="' + name + '"><option value="">' + UI.esc(placeholder || "请选择") + "</option>" +
          options.map(function (o) { return '<option value="' + UI.esc(o) + '"' + (draft[name] === o ? " selected" : "") + ">" + UI.esc(o) + "</option>"; }).join("") +
          "</select>", required);
      }
      function bindMain() {
        mask.querySelectorAll("[data-bill]").forEach(function (el) {
          var name = el.getAttribute("data-bill");
          el.addEventListener("input", function () { draft[name] = el.value; });
          if (el.tagName === "SELECT") el.addEventListener("change", function () {
            draft[name] = el.value;
            if (name === "nature") { draft.person = ""; draft.supplier = ""; draft.customer = ""; paint(); }
          });
        });
        var add = mask.querySelector("[data-bill-add]");
        if (add) add.onclick = function () { view = "picker"; pickerTab = "aux"; pickerQuery = ""; selectedProductCode = ""; paint(); };
        mask.querySelectorAll("[data-bill-edit-item]").forEach(function (b) {
          b.onclick = function () { editingItem = Number(b.getAttribute("data-bill-edit-item")); view = "item"; paint(); };
        });
        mask.querySelectorAll("[data-bill-del-item]").forEach(function (b) {
          b.onclick = function () {
            var i = Number(b.getAttribute("data-bill-del-item"));
            draft.items.splice(i, 1); paint();
          };
        });
      }
      function paint() {
        var body = mask.querySelector("#pc-bill-body");
        var save = mask.querySelector("#pc-bill-save");
        var left = mask.querySelector("#pc-bill-foot-left");
        save.style.display = view === "form" ? "" : "none";
        left.innerHTML = view === "form" ? "新增时明细为空；货品档案审核通过后才可选择" : "";
        if (view === "picker") body.innerHTML = pickerHtml();
        else if (view === "item") body.innerHTML = itemHtml();
        else body.innerHTML = formHtml();
        if (view === "form") bindMain();
        if (view === "picker") bindPicker();
        if (view === "item") bindItem();
      }
      function formHtml() {
        var pType = partyType(draft.nature);
        var partyName = pType === "supplier" ? "supplier" : pType === "customer" ? "customer" : "person";
        var html = '<div class="dlg-sec">基础信息</div><div class="pc-form-grid three pc-bill-head-grid">' +
          input("code", "单据编号", true, "text", false, true) +
          select("nature", isIn ? "入库性质" : "出库性质", natures, true) +
          (draft.nature ? select(partyName, partyLabel(draft.nature), partyOptions(draft.nature), true) : field("往来单位 / 人员", '<input value="请先选择单据性质" disabled>', true)) +
          select("warehouse", isIn ? "入库仓库" : "出库仓库", A.WAREHOUSES, true) +
          select("company", "所属公司", A.COMPANIES, true) +
          input("bizDate", isIn ? "入库日期" : "出库日期", true, "date");
        if (isIn) html += input("purchaser", "采购人员");
        if (isIn) html += input("deliverer", "来货送货人");
        if (isIn) html += input("deliveryNo", "来货单号");
        html += input("remark", "备注", false, "text", true) + "</div>";
        html += '<div class="pc-bill-items-head"><div class="dlg-sec">货品明细</div><button type="button" class="btn primary sm" data-bill-add>+ 添加产品</button></div>';
        html += '<div class="pc-table-wrap"><table class="pc-table pc-bill-table"><thead><tr><th>序号</th><th>编码</th><th>名称</th><th>分类</th><th>规格</th><th>单位</th><th>数量</th><th>性质</th><th>不合格原因</th><th>重量(克)</th><th>单价</th><th>金额</th><th>操作</th></tr></thead><tbody>';
        html += draft.items.length ? draft.items.map(function (it, i) {
          return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(it.code) + "</td><td>" + UI.esc(it.name) + "</td><td>" + UI.esc(it.category) +
            "</td><td>" + UI.esc(it.spec || "—") + "</td><td>" + UI.esc(it.unit) + "</td><td>" + UI.esc(it.qty) + "</td><td>" + UI.esc(it.nature) +
            "</td><td>" + (it.nature === "不合格" ? UI.esc(it.reason) : "—") + "</td><td>" + UI.esc(it.weight || "—") + "</td><td>" + UI.esc(it.price || "—") +
            "</td><td>" + ((Number(it.qty) || 0) * (Number(it.price) || 0)).toFixed(2) + '</td><td><div class="pc-row-actions"><button data-bill-edit-item="' + i + '">编辑</button><button class="danger" data-bill-del-item="' + i + '">删除</button></div></td></tr>';
        }).join("") : '<tr><td colspan="13"><div class="empty">暂无明细，请点击“添加产品”</div></td></tr>';
        html += "</tbody></table></div>";
        return html;
      }
      function pickerHtml() {
        return '<div class="pc-picker-head"><button type="button" class="btn" data-picker-back>← 返回单据</button><b>选择产品</b></div>' +
          '<div class="pc-detail-tabs pc-picker-tabs"><button type="button" class="pc-detail-tab' + (pickerTab === "aux" ? " on" : "") + '" data-picker-tab="aux">辅料档案</button>' +
          '<button type="button" class="pc-detail-tab' + (pickerTab === "parts" ? " on" : "") + '" data-picker-tab="parts">配件档案</button></div>' +
          '<div class="pc-picker-search"><input id="pc-picker-q" value="' + UI.esc(pickerQuery) + '" placeholder="请输入编号或名称"><button type="button" class="btn primary" id="pc-picker-search">查询</button></div>' +
          '<div class="pc-picker-list">' + pickerRows() + "</div>" +
          '<div class="pc-picker-foot"><span>仅显示已审核档案；默认“辅料档案”页签。</span><button type="button" class="btn primary" id="pc-picker-ok" disabled>选择产品并填写明细</button></div>';
      }
      function pickerRows() {
        var q = pickerQuery.trim().toLowerCase();
        var list = A.products(pickerTab).filter(function (p) {
          return !q || [p.code, p.name, p.category, p.spec].join(" ").toLowerCase().indexOf(q) >= 0;
        });
        if (!list.length) return '<div class="empty">没有可选的已审核货品</div>';
        return list.map(function (p) {
          return '<button type="button" class="pc-picker-row' + (selectedProductCode === p.code ? " on" : "") + '" data-picker-code="' + UI.esc(p.code) + '">' +
            '<b>' + UI.esc(p.code) + "</b><span>" + UI.esc(p.name) + "</span><span>分类：" + UI.esc(p.category) + "</span><span>规格：" + UI.esc(p.spec || "—") +
            "</span><span>单位：" + UI.esc(p.unit) + "</span></button>";
        }).join("");
      }
      function bindPicker() {
        mask.querySelector("[data-picker-back]").onclick = function () { view = "form"; paint(); };
        mask.querySelectorAll("[data-picker-tab]").forEach(function (b) {
          b.onclick = function () { pickerTab = b.getAttribute("data-picker-tab"); selectedProductCode = ""; paint(); };
        });
        function search() { pickerQuery = mask.querySelector("#pc-picker-q").value; selectedProductCode = ""; paint(); }
        mask.querySelector("#pc-picker-search").onclick = search;
        mask.querySelector("#pc-picker-q").onkeydown = function (e) { if (e.key === "Enter") search(); };
        mask.querySelectorAll("[data-picker-code]").forEach(function (b) {
          b.onclick = function () {
            selectedProductCode = b.getAttribute("data-picker-code");
            mask.querySelectorAll("[data-picker-code]").forEach(function (x) { x.classList.toggle("on", x === b); });
            mask.querySelector("#pc-picker-ok").disabled = false;
          };
          b.ondblclick = function () { selectedProductCode = b.getAttribute("data-picker-code"); chooseProduct(); };
        });
        mask.querySelector("#pc-picker-ok").onclick = chooseProduct;
      }
      function chooseProduct() {
        var p = A.productByCode(selectedProductCode);
        if (!p) return UI.toast("请选择已审核货品", true);
        editingItem = null;
        draft._item = { code: p.code, name: p.name, category: p.category, spec: p.spec || "", unit: p.unit, qty: "", nature: "", reason: "", weight: "", price: p.purchasePrice || p.standardCost || "", remark: "" };
        view = "item"; paint();
      }
      function itemHtml() {
        var it = editingItem == null ? draft._item : draft.items[editingItem];
        if (!it) { view = "form"; return formHtml(); }
        var p = A.productByCode(it.code);
        return '<div class="pc-picker-head"><button type="button" class="btn" data-item-back>← 返回单据</button><b>' + (editingItem == null ? "新增货品明细" : "编辑货品明细") + "</b></div>" +
          '<div class="pc-item-product"><b>' + UI.esc(it.code) + "</b><span>" + UI.esc(it.name) + "</span><span>" + UI.esc(it.category) + "</span></div>" +
          '<div class="pc-form-grid two pc-item-form">' +
          field("产品规格", '<input value="' + UI.esc(it.spec || "—") + '" readonly>') +
          field("单位", '<input data-item="unit" value="' + UI.esc(it.unit) + '">', true) +
          field("数量", '<input type="number" min="0" data-item="qty" value="' + UI.esc(it.qty) + '" placeholder="请输入数量">', true) +
          field("性质", '<select data-item="nature"><option value="">请选择性质</option>' + A.NATURES.map(function (n) {
            return '<option value="' + n + '"' + (it.nature === n ? " selected" : "") + ">" + n + "</option>";
          }).join("") + "</select>", true) +
          (it.nature === "不合格" ? field("不合格原因", '<select data-item="reason"><option value="">请选择不合格原因</option>' + A.REASONS.map(function (r) {
            return '<option value="' + r + '"' + (it.reason === r ? " selected" : "") + ">" + r + "</option>";
          }).join("") + "</select>", true) : "") +
          field("单价", '<input type="number" min="0" data-item="price" value="' + UI.esc(it.price) + '" placeholder="请输入单价">', true) +
          field("重量(克)", '<input type="number" min="0" data-item="weight" value="' + UI.esc(it.weight) + '" placeholder="请输入重量">') +
          field("备注", '<input data-item="remark" value="' + UI.esc(it.remark || "") + '" placeholder="请输入备注">') +
          (p ? field("库存参考", '<input value="合格 ' + (p.opening && p.opening["合格"] != null ? p.opening["合格"] : "—") + '（仅档案期初参考）" readonly>') : "") +
          "</div>" +
          '<div class="pc-item-actions"><button type="button" class="btn" data-item-back>取消</button><button type="button" class="btn primary" id="pc-item-ok">确定明细</button></div>';
      }
      function bindItem() {
        var it = editingItem == null ? draft._item : draft.items[editingItem];
        mask.querySelectorAll("[data-item]").forEach(function (el) {
          var name = el.getAttribute("data-item");
          el.addEventListener("input", function () { it[name] = el.value; });
          if (name === "nature") el.addEventListener("change", function () {
            it.nature = el.value;
            if (it.nature !== "不合格") it.reason = "";
            else if (!it.reason) it.reason = "";
            paint();
          });
        });
        mask.querySelectorAll("[data-item-back]").forEach(function (b) {
          b.onclick = function () { view = "form"; paint(); };
        });
        mask.querySelector("#pc-item-ok").onclick = function () {
          if (!it.qty || Number(it.qty) <= 0) return UI.toast("请输入大于 0 的数量", true);
          if (!it.nature) return UI.toast("请选择性质", true);
          if (it.nature === "不合格" && !it.reason) return UI.toast("不合格时必须选择不合格原因", true);
          if (it.price === "" || Number(it.price) < 0) return UI.toast("请输入正确的单价", true);
          if (!it.unit) return UI.toast("请输入单位", true);
          if (editingItem == null) draft.items.push(it);
          else draft.items[editingItem] = it;
          delete draft._item;
          view = "form"; paint();
        };
      }
      function save() {
        var required = [
          ["code", "单据编号"], ["nature", isIn ? "入库性质" : "出库性质"], ["warehouse", isIn ? "入库仓库" : "出库仓库"],
          ["company", "所属公司"], ["bizDate", isIn ? "入库日期" : "出库日期"]
        ];
        var pType = draft.nature ? partyType(draft.nature) : "";
        var partyName = pType === "supplier" ? "supplier" : pType === "customer" ? "customer" : "person";
        if (draft.nature) required.push([partyName, partyLabel(draft.nature)]);
        for (var i = 0; i < required.length; i++) {
          if (!String(draft[required[i][0]] || "").trim()) return UI.toast("请填写" + required[i][1], true);
        }
        if (!draft.items.length) return UI.toast("请至少添加一条货品明细", true);
        for (var j = 0; j < draft.items.length; j++) {
          var it = draft.items[j];
          if (!it.nature) return UI.toast("第 " + (j + 1) + " 行未选择性质", true);
          if (it.nature === "不合格" && !it.reason) return UI.toast("第 " + (j + 1) + " 行未选择不合格原因", true);
        }
        var res = persist(draft, old);
        if (!res.ok) return UI.toast(res.message, true);
        UI.closeModal();
      }
    }
    return page;
  }

  window.AuxBill = { init: init };
})();
