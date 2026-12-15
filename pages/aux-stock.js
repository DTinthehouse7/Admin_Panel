/* 辅料库存与盘点：按性质显示数量、生产配件列、性质明细及盘点表导入校验 */
(function () {
  "use strict";
  var UI = window.ProtoUI, A = window.AuxCommon;
  var state = { q: "", category: "", nature: "", part: "", page: 1, pageSize: 20 };

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return A.stockRows().filter(function (r) {
      if (q && [r.code, r.name, r.spec].join(" ").toLowerCase().indexOf(q) < 0) return false;
      if (state.category && r.category !== state.category) return false;
      if (state.part && r.productionPart !== state.part) return false;
      return true;
    });
  }
  function qty(r) {
    return state.nature ? Number(r.byNature[state.nature] || 0) : A.NATURES.reduce(function (sum, n) { return sum + Number(r.byNature[n] || 0); }, 0);
  }
  function fmt(n) {
    var v = Math.round(Number(n || 0) * 1000) / 1000;
    return String(v);
  }
  function paged(list) {
    var max = Math.max(1, Math.ceil(list.length / state.pageSize));
    if (state.page > max) state.page = max;
    return list.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
  }
  function options(list, value) {
    return '<option value="">请选择</option>' + list.map(function (x) {
      var v = typeof x === "string" ? x : x.value, t = typeof x === "string" ? x : x.label;
      return '<option value="' + UI.esc(v) + '"' + (value === v ? " selected" : "") + ">" + UI.esc(t) + "</option>";
    }).join("");
  }
  function render() {
    var root = document.getElementById("pc-stock-app");
    var list = filtered(), rows = paged(list);
    var totalQty = list.reduce(function (s, r) { return s + qty(r); }, 0);
    root.innerHTML = '<section class="card pc-filter-card"><div class="pc-filters">' +
      '<div class="field"><span>货品信息</span><input id="stock-q" value="' + UI.esc(state.q) + '" placeholder="货品编码 / 名称 / 规格"></div>' +
      '<div class="field"><span>所属分类</span><select id="stock-category">' + options(A.CATEGORIES, state.category) + "</select></div>" +
      '<div class="field"><span>性质选择</span><select id="stock-nature">' + options(A.NATURES, state.nature) + "</select></div>" +
      '<div class="field"><span>生产配件</span><select id="stock-part">' + options(["配件", "非配件"], state.part) + "</select></div>" +
      '<button class="btn primary" id="stock-search">搜索</button><button class="btn" id="stock-reset">重置</button>' +
      '<button class="btn" data-doc="aux-stock-check">需求文档</button><span class="grow"></span>' +
      '<button class="btn primary" id="stocktake-start">开始盘点</button><button class="btn" id="stock-export">导出</button>' +
      "</div></section>" +
      '<section class="card pc-table-card"><div class="pc-table-meta"><span>共 ' + list.length + ' 条库存记录</span><span>当前数量合计：<b>' + fmt(totalQty) + "</b> " +
      (state.nature ? "（" + state.nature + "）" : "（全部性质）") + '</span><span class="grow"></span><span>数量随性质筛选切换；金额=数量×参考成本</span></div>' +
      '<div class="pc-table-wrap"><table class="pc-table pc-stock-table"><thead><tr>' +
      '<th>序号</th><th>仓库名称</th><th>仓库编码</th><th>所属公司</th><th>货品名称</th><th>货品编码</th><th>货品分类</th>' +
      '<th>规格</th><th>生产配件</th><th>单位</th><th>库存数</th><th>金额</th><th>操作</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r, i) {
        var q = qty(r);
        return "<tr><td>" + ((state.page - 1) * state.pageSize + i + 1) + "</td><td>" + UI.esc(r.warehouse) + "</td><td>" + UI.esc(r.warehouseCode) + "</td><td title=\"" +
          UI.esc(r.company) + '">' + UI.esc(r.company) + "</td><td class=\"pc-main-text\">" + UI.esc(r.name) + "</td><td class=\"pc-no\">" + UI.esc(r.code) + "</td><td>" +
          UI.esc(r.category) + "</td><td>" + UI.esc(r.spec || "—") + "</td><td>" + UI.chip(r.productionPart === "配件" ? "配件" : "非配件") + "</td><td>" + UI.esc(r.unit) +
          '</td><td class="pc-stock-qty" data-qty-code="' + UI.esc(r.code) + '">' + fmt(q) + "</td><td>" + fmt(q * r.cost) +
          '</td><td><button class="btn sm" data-stock-detail="' + UI.esc(r.code) + '">详情</button></td></tr>';
      }).join("") : '<tr><td colspan="13"><div class="empty">暂无库存数据</div></td></tr>') +
      "</tbody></table></div><div class=\"pc-pager\" id=\"stock-pager\"></div></section>";
    UI.pager(root.querySelector("#stock-pager"), state, list.length, render);
    root.querySelector("#stock-search").onclick = saveQuery;
    root.querySelector("#stock-q").onkeydown = function (e) { if (e.key === "Enter") saveQuery(); };
    root.querySelector("#stock-reset").onclick = function () { state.q = state.category = state.nature = state.part = ""; state.page = 1; render(); };
    root.querySelector("#stock-export").onclick = exportCsv;
    root.querySelector("#stocktake-start").onclick = startStocktake;
    root.querySelectorAll("[data-stock-detail]").forEach(function (b) {
      b.onclick = function () { showDetail(b.getAttribute("data-stock-detail")); };
    });
  }
  function saveQuery() {
    state.q = document.getElementById("stock-q").value;
    state.category = document.getElementById("stock-category").value;
    state.nature = document.getElementById("stock-nature").value;
    state.part = document.getElementById("stock-part").value;
    state.page = 1; render();
  }
  function currentRowsForExport() { return filtered(); }
  function exportCsv() {
    var rows = currentRowsForExport().map(function (r) {
      return { warehouse: r.warehouse, code: r.code, name: r.name, category: r.category, spec: r.spec, part: r.productionPart, unit: r.unit, qty: qty(r), nature: state.nature || "全部", reason: "", amount: qty(r) * r.cost, pending: r.byNature["待质检"], qualified: r.byNature["合格"], unqualified: r.byNature["不合格"] };
    });
    UI.downloadCsv("辅料库存" + (state.nature ? "-" + state.nature : "") + ".csv", [
      { label: "仓库名称", key: "warehouse" }, { label: "货品编码", key: "code" }, { label: "货品名称", key: "name" },
      { label: "货品分类", key: "category" }, { label: "规格", key: "spec" }, { label: "生产配件", key: "part" },
      { label: "单位", key: "unit" }, { label: "库存数", key: "qty" }, { label: "数量性质", key: "nature" },
      { label: "不合格原因", key: "reason" }, { label: "金额", key: "amount" }, { label: "待质检", key: "pending" },
      { label: "合格", key: "qualified" }, { label: "不合格", key: "unqualified" }
    ], rows);
    UI.toast("已导出当前筛选库存");
  }
  function showDetail(code) {
    var r = A.stockRows().filter(function (x) { return x.code === code; })[0];
    if (!r) return;
    UI.modal({
      title: "库存详情", wide: true,
      body: '<div class="pc-info-grid"><div class="pc-info-item"><label>货品编码</label><b>' + UI.esc(r.code) + '</b></div>' +
        '<div class="pc-info-item"><label>货品名称</label><b>' + UI.esc(r.name) + '</b></div><div class="pc-info-item"><label>生产配件</label><b>' + UI.esc(r.productionPart) +
        '</b></div><div class="pc-info-item"><label>仓库</label><b>' + UI.esc(r.warehouse) + "</b></div></div>" +
        '<h3 class="pc-sec">按性质库存</h3><div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>性质</th><th>库存数量</th><th>不合格原因</th><th>说明</th></tr></thead><tbody>' +
        A.NATURES.map(function (n) {
          return "<tr><td>" + n + "</td><td>" + fmt(r.byNature[n]) + "</td><td>" + (n === "不合格" ? "按具体原因细分见出入库明细" : "—") +
            "</td><td>" + (n === "待质检" ? "尚未完成质检" : n === "合格" ? "可用于合格库存" : "不合格品，按原因追溯") + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        '<div class="pc-sub-text pc-stock-note">库存演示口径：档案期初 + 已审核入库 − 已审核出库；待审核、不通过单据不计入。</div>',
      footer: '<button class="btn primary" data-pc-close>关闭</button>'
    });
  }

  function startStocktake() {
    var rows = filtered();
    var token = "PD" + Date.now();
    UI.modal({
      title: "开始盘点", wide: true, right: true,
      body: '<div class="pc-stocktake"><div class="pc-audit-count">本次按当前筛选范围生成 <b>' + rows.length + '</b> 条盘点明细。盘点表包含“性质”和“不合格原因”列。</div>' +
        '<div class="pc-form-grid two"><div class="pc-form-item"><label>盘点单号</label><input value="' + token + '" readonly></div>' +
        '<div class="pc-form-item"><label>盘点仓库</label><input value="辅料仓库（原型演示）" readonly></div></div>' +
        '<h3 class="pc-sec">1. 下载并填写盘点表</h3><button class="btn primary" id="stocktake-download">下载盘点 Excel（CSV）</button>' +
        '<h3 class="pc-sec">2. 导入盘点结果</h3><input type="file" id="stocktake-file" accept=".csv,text/csv" style="margin:8px 0;width:100%">' +
        '<div class="pc-sub-text">导入时校验：货品编码、性质必填；性质只能为待质检/合格/不合格；不合格原因必填；实盘数须为不小于 0 的数字。</div>' +
        '<div id="stocktake-result" class="pc-import-result"></div></div>',
      footer: '<button class="btn" data-pc-close>关闭</button><button class="btn primary" id="stocktake-save" disabled>保存盘点结果</button>',
      onMount: function (mask) {
        var imported = [];
        mask.querySelector("#stocktake-download").onclick = function () { downloadStocktake(rows, token); };
        mask.querySelector("#stocktake-file").onchange = function () {
          var file = this.files && this.files[0];
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            imported = validateStocktake(A.parseCsv(reader.result), rows);
            var result = mask.querySelector("#stocktake-result");
            result.innerHTML = imported.errors.length ? '<div class="warn">' + UI.esc(imported.errors.slice(0, 10).join("<br>")) + "</div>" :
              '<div class="ok">校验通过：' + imported.rows.length + " 条盘点明细，可保存盘点结果。</div>";
            mask.querySelector("#stocktake-save").disabled = !!imported.errors.length || !imported.rows.length;
          };
          reader.readAsText(file, "UTF-8");
        };
        mask.querySelector("#stocktake-save").onclick = function () {
          if (!imported.rows.length || imported.errors.length) return;
          var d = JSON.parse(localStorage.getItem("mes_proto_v1") || "{}");
          if (!d.records) d.records = {};
          if (!Array.isArray(d.records["aux-stocktakes"])) d.records["aux-stocktakes"] = [];
          d.records["aux-stocktakes"].unshift({ id: token, code: token, createdAt: new Date().toISOString(), rows: imported.rows, status: "已保存" });
          localStorage.setItem("mes_proto_v1", JSON.stringify(d));
          UI.closeModal(); UI.toast("盘点结果已保存；未自动调整库存");
        };
      }
    });
  }

  function downloadStocktake(rows, token) {
    var out = [];
    rows.forEach(function (r) {
      A.NATURES.forEach(function (n) {
        out.push({ token: token, warehouse: r.warehouse, code: r.code, name: r.name, category: r.category, spec: r.spec, part: r.productionPart, unit: r.unit, nature: n, reason: n === "不合格" ? "表面不光滑" : "", bookQty: r.byNature[n], actualQty: r.byNature[n], diff: 0 });
      });
    });
    UI.downloadCsv(token + "-辅料盘点表.csv", [
      { label: "盘点单号", key: "token" }, { label: "仓库名称", key: "warehouse" }, { label: "货品编码", key: "code" },
      { label: "货品名称", key: "name" }, { label: "货品分类", key: "category" }, { label: "规格", key: "spec" },
      { label: "生产配件", key: "part" }, { label: "单位", key: "unit" }, { label: "性质", key: "nature" },
      { label: "不合格原因", key: "reason" }, { label: "账面数量", key: "bookQty" }, { label: "实盘数量", key: "actualQty" }, { label: "差异数量", key: "diff" }
    ], out);
    UI.toast("盘点表已下载（CSV，可用 Excel 打开）");
  }

  function validateStocktake(table, stockRows) {
    var errors = [], rows = [];
    if (table.length < 2) return { errors: ["文件没有数据行"], rows: rows };
    var head = table[0];
    var required = ["货品编码", "性质", "不合格原因", "实盘数量"];
    var missing = required.filter(function (h) { return head.indexOf(h) < 0; });
    if (missing.length) return { errors: ["缺少列：" + missing.join("、")], rows: rows };
    var known = {};
    stockRows.forEach(function (r) { known[r.code] = r; });
    table.slice(1).forEach(function (cells, i) {
      var o = {};
      head.forEach(function (h, j) { o[h] = (cells[j] || "").trim(); });
      var line = i + 2;
      if (!known[o["货品编码"]]) { errors.push("第" + line + "行：货品不在本次盘点范围"); return; }
      if (A.NATURES.indexOf(o["性质"]) < 0) { errors.push("第" + line + "行：性质必须为待质检/合格/不合格"); return; }
      if (o["性质"] === "不合格" && !o["不合格原因"]) { errors.push("第" + line + "行：不合格时原因必填"); return; }
      if (o["性质"] !== "不合格") o["不合格原因"] = "";
      if (o["实盘数量"] === "" || !/^\d+(\.\d+)?$/.test(o["实盘数量"])) { errors.push("第" + line + "行：实盘数量须为不小于 0 的数字"); return; }
      var book = Number(o["账面数量"] || 0), actual = Number(o["实盘数量"]);
      rows.push({ code: o["货品编码"], name: known[o["货品编码"]].name, nature: o["性质"], reason: o["不合格原因"] || "", bookQty: book, actualQty: actual, diff: actual - book });
    });
    return { errors: errors, rows: rows };
  }

  A.init();
  render();
})();
