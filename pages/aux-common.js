/* 辅料档案、出入库、库存与盘点共用的演示数据和业务规则 */
(function () {
  "use strict";
  var store = window.ProtoStore;
  var NATURES = ["待质检", "合格", "不合格"];
  var REASONS = ["表面不光滑", "尺寸不符", "破损", "色差", "材质不符", "其他"];
  var WAREHOUSES = ["辅料仓库", "生产辅料仓", "配件仓"];
  var COMPANIES = ["深圳市安盛华首饰制造有限公司"];
  var CATEGORIES = ["办公用品", "办公易耗品", "生产易耗", "生产低值易耗品", "生产辅料"];
  var UNITS = ["包", "盒", "斤", "个", "台", "对", "双", "袋", "卷", "支", "粒", "条"];
  var PROPERTIES = ["成品", "半成品", "原料", "辅料", "其他"];
  var PEOPLE = ["ljc-刘竞程(打砂车间)", "lwj-李四(字印组)", "ASHGC0016-高又章(保洁)", "ASHGC00030-丘泽峰(字印组)", "张三", "陈七"];
  var SUPPLIERS = ["中奇利金刚石工具行-GYSBM0016", "周文杰-GYSBM0020", "耿通好珠宝-GYSBM0015", "玉森首饰器材-GYSBM0004", "GYS004-网购"];
  var CUSTOMERS = ["深圳市安盛华首饰制造有限公司", "周文杰", "外部客户（原型示例）"];

  var archiveSeed = [
    { id: "aux-fl30191", code: "FL30191", name: "A5不干胶小贴5", category: "办公易耗品", spec: "", unit: "包", property: "成品", productionPart: "非配件", safetyStock: "", standardCost: "", maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "", audit: "待审核", creator: "陈七", createTime: "2026-10-26 15:53:25", updater: "赵六", updateTime: "2026-12-04 16:40:17", attachment: "", image: "", opening: { "待质检": 0, "合格": 0, "不合格": 0 } },
    { id: "aux-fl30190", code: "FL30190", name: "油污清洁碱", category: "办公易耗品", spec: "", unit: "斤", property: "辅料", productionPart: "非配件", safetyStock: "10", standardCost: "2.8", maxPurchasePrice: "3.2", minSalePrice: "", purchasePrice: "2.7", salePrice: "", remark: "", audit: "已审核", creator: "系统管理员", createTime: "2026-10-20 09:10:00", updater: "系统管理员", updateTime: "2026-11-02 10:20:00", opening: { "待质检": 4, "合格": 36, "不合格": 1 } },
    { id: "aux-fl30189", code: "FL30189", name: "酸碱度测试笔", category: "办公易耗品", spec: "", unit: "支", property: "成品", productionPart: "非配件", safetyStock: "2", standardCost: "18", maxPurchasePrice: "22", minSalePrice: "", purchasePrice: "17.5", salePrice: "25", remark: "", audit: "已审核", opening: { "待质检": 0, "合格": 8, "不合格": 0 } },
    { id: "aux-fl20277", code: "FL20277", name: "调压阀", category: "生产低值易耗品", spec: "", unit: "个", property: "配件", productionPart: "配件", safetyStock: "1", standardCost: "86", maxPurchasePrice: "95", minSalePrice: "", purchasePrice: "82", salePrice: "", remark: "", audit: "已审核", opening: { "待质检": 1, "合格": 6, "不合格": 0 } },
    { id: "aux-fl30188", code: "FL30188", name: "漏电断路器开关357", category: "办公易耗品", spec: "后悔", unit: "个", property: "成品", productionPart: "非配件", safetyStock: "", standardCost: "45", maxPurchasePrice: "", minSalePrice: "", purchasePrice: "", salePrice: "", remark: "", audit: "待审核", opening: { "待质检": 0, "合格": 0, "不合格": 0 } },
    { id: "aux-fl20276", code: "FL20276", name: "酒精瓶", category: "生产低值易耗品", spec: "", unit: "个", property: "辅料", productionPart: "非配件", safetyStock: "5", standardCost: "6.5", maxPurchasePrice: "8", minSalePrice: "", purchasePrice: "6.2", salePrice: "", remark: "", audit: "已审核", opening: { "待质检": 0, "合格": 24, "不合格": 0 } },
    { id: "aux-fl20275", code: "FL20275", name: "手工编绳", category: "生产低值易耗品", spec: "", unit: "卷", property: "辅料", productionPart: "非配件", safetyStock: "20", standardCost: "3.2", maxPurchasePrice: "3.8", minSalePrice: "", purchasePrice: "3", salePrice: "", remark: "", audit: "已审核", opening: { "待质检": 8, "合格": 42, "不合格": 2 } },
    { id: "aux-fl20106", code: "FL20106", name: "自封袋", category: "生产低值易耗品", spec: "10×15cm", unit: "包", property: "成品", productionPart: "非配件", safetyStock: "30", standardCost: "1.25", maxPurchasePrice: "1.5", minSalePrice: "", purchasePrice: "1.2", salePrice: "", remark: "", audit: "已审核", opening: { "待质检": 0, "合格": 67, "不合格": 0 } }
  ];

  var partsSeed = [
    { id: "aux-pj302010005", code: "PJ302010005", name: "红玛瑙10mm", category: "生产辅料", spec: "玛瑙尺寸: 10mm", unit: "粒", property: "配件", productionPart: "配件", audit: "已审核", standardCost: "0.18", opening: { "待质检": 1200, "合格": 8600, "不合格": 300 } },
    { id: "aux-pj30003", code: "PJ30003", name: "270196迪士尼圣诞袜（珐琅）", category: "配件档案", spec: "", unit: "个", property: "配件", productionPart: "配件", audit: "已审核", standardCost: "6.8", opening: { "待质检": 12, "合格": 260, "不合格": 3 } },
    { id: "aux-pj30101002", code: "PJ30101002", name: "270197叶子（蜡件）", category: "配件档案", spec: "蜡件", unit: "件", property: "配件", productionPart: "配件", audit: "已审核", standardCost: "1.1", opening: { "待质检": 0, "合格": 580, "不合格": 0 } }
  ];

  function item(product, qty, nature, reason, extra) {
    return Object.assign({
      code: product.code, name: product.name, category: product.category, spec: product.spec || "",
      unit: product.unit, qty: qty, nature: nature, reason: nature === "不合格" ? (reason || "表面不光滑") : "",
      weight: "", price: product.purchasePrice || product.standardCost || "", remark: ""
    }, extra || {});
  }

  var inboundSeed = [
    { id: "in-1", code: "FLRKB202612010001", nature: "调拨入库", person: "ljc-刘竞程(打砂车间)", supplier: "", customer: "", warehouse: "辅料仓库", company: COMPANIES[0], purchaser: "", deliverer: "1", deliveryNo: "666", bizDate: "2026-12-01", remark: "", audit: "待审核", creator: "王五1", createTime: "2026-12-01 14:45:46", updater: "李四", updateTime: "2026-12-02 16:17:18", items: [item(archiveSeed[1], 5, "合格")] },
    { id: "in-2", code: "FLRKB202611160001", nature: "采购入库", supplier: SUPPLIERS[0], person: "", customer: "", warehouse: "辅料仓库", company: COMPANIES[0], purchaser: "李四", deliverer: "", deliveryNo: "", bizDate: "2026-11-16", remark: "", audit: "待审核", creator: "李四", createTime: "2026-11-16 10:12:00", items: [item(archiveSeed[6], 20, "待质检")] },
    { id: "in-3", code: "FLRKB202611160002", nature: "采购入库", supplier: SUPPLIERS[1], person: "", customer: "", warehouse: "辅料仓库", company: COMPANIES[0], purchaser: "李四", deliverer: "", deliveryNo: "", bizDate: "2026-11-16", remark: "", audit: "已审核", creator: "李四", createTime: "2026-11-16 09:30:00", items: [item(archiveSeed[7], 10, "合格"), item(archiveSeed[1], 2, "不合格", "破损")] },
    { id: "in-4", code: "FLRKB202610280001", nature: "生产入库", person: PEOPLE[2], supplier: "", customer: "", warehouse: "辅料仓库", company: COMPANIES[0], purchaser: "", deliverer: "", deliveryNo: "", bizDate: "2026-10-28", remark: "", audit: "已审核", creator: "陈七", createTime: "2026-10-28 16:20:00", items: [item(archiveSeed[5], 6, "合格")] }
  ];

  var outboundSeed = [
    { id: "out-1", code: "FLCKB202611030001", nature: "领用出库", person: "lwj-李四(字印组)", supplier: "", customer: "", warehouse: "辅料仓库", company: COMPANIES[0], bizDate: "2026-11-03", remark: "", audit: "待审核", creator: "张三", createTime: "2026-11-03 16:09:15", updater: "王五1", updateTime: "2026-12-04 16:44:30", items: [item(partsSeed[0], 300, "待质检")] },
    { id: "out-2", code: "FLCKB202610300001", nature: "领用出库", person: PEOPLE[1], supplier: "", customer: "", warehouse: "辅料仓库", company: COMPANIES[0], bizDate: "2026-10-30", remark: "", audit: "已审核", creator: "张三", createTime: "2026-10-30 11:10:00", items: [item(archiveSeed[7], 3, "合格"), item(archiveSeed[1], 1, "合格")] },
    { id: "out-3", code: "FLCKB202610280001", nature: "销售出库", customer: CUSTOMERS[0], supplier: "", person: "", warehouse: "辅料仓库", company: COMPANIES[0], bizDate: "2026-10-28", remark: "", audit: "已审核", creator: "陈七", createTime: "2026-10-28 15:40:00", items: [item(archiveSeed[6], 2, "合格")] }
  ];

  function init() {
    store.ensureRecords("aux-archives", archiveSeed);
    store.ensureRecords("aux-parts", partsSeed);
    store.ensureRecords("aux-inbound", inboundSeed);
    store.ensureRecords("aux-outbound", outboundSeed);
    return store.records("aux-archives");
  }

  function products(kind) {
    init();
    var list = kind === "parts" ? store.records("aux-parts") : store.records("aux-archives");
    /* 新档案必须审核通过后才能被出入库选择；配件演示数据沿用同一规则 */
    return list.filter(function (p) { return p.audit === "已审核"; });
  }

  function allProducts() { return products("aux").concat(products("parts")); }
  function productByCode(code) {
    return allProducts().filter(function (p) { return p.code === code; })[0] || null;
  }

  function party(r) {
    return r.supplier || r.customer || r.person || "—";
  }

  function ensureOpening(p) {
    if (!p.opening || typeof p.opening !== "object") p.opening = {};
    NATURES.forEach(function (n) {
      if (p.opening[n] == null) p.opening[n] = n === "合格" ? Number(p.safetyStock || 0) : 0;
    });
    return p;
  }

  function stockRows() {
    init();
    var rows = [];
    allProducts().forEach(function (p) {
      ensureOpening(p);
      var byNature = {};
      NATURES.forEach(function (n) { byNature[n] = Number(p.opening[n] || 0); });
      ["inbound", "outbound"].forEach(function (kind) {
        var sign = kind === "inbound" ? 1 : -1;
        store.records("aux-" + kind).forEach(function (bill) {
          if (bill.audit !== "已审核" || bill.warehouse && bill.warehouse !== "辅料仓库") return;
          (bill.items || []).forEach(function (it) {
            if (it.code !== p.code || NATURES.indexOf(it.nature) < 0) return;
            byNature[it.nature] = (byNature[it.nature] || 0) + sign * Number(it.qty || 0);
          });
        });
      });
      rows.push({
        code: p.code, name: p.name, category: p.category, spec: p.spec, unit: p.unit,
        warehouse: "辅料仓库", warehouseCode: "CK202406040008", company: COMPANIES[0],
        productionPart: p.productionPart || (String(p.code).indexOf("PJ") === 0 ? "配件" : "非配件"),
        cost: Number(p.standardCost || p.purchasePrice || 0), byNature: byNature
      });
    });
    return rows;
  }

  function natureText(it) {
    return it.nature === "不合格" && it.reason ? "不合格—" + it.reason : (it.nature || "—");
  }

  function nextBillCode(kind, list) {
    var prefix = kind === "inbound" ? "FLRKB" : "FLCKB";
    var day = new Date();
    function pad(n) { return n < 10 ? "0" + n : String(n); }
    var dayText = String(day.getFullYear()) + pad(day.getMonth() + 1) + pad(day.getDate());
    var seq = 1;
    list.forEach(function (r) {
      var m = new RegExp("^" + prefix + dayText + "(\\d+)$").exec(r.code || "");
      if (m) seq = Math.max(seq, Number(m[1]) + 1);
    });
    return prefix + dayText + String(seq).padStart(4, "0");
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

  window.AuxCommon = {
    NATURES: NATURES, REASONS: REASONS, WAREHOUSES: WAREHOUSES, COMPANIES: COMPANIES,
    CATEGORIES: CATEGORIES, UNITS: UNITS, PROPERTIES: PROPERTIES, PEOPLE: PEOPLE,
    SUPPLIERS: SUPPLIERS, CUSTOMERS: CUSTOMERS,
    init: init, products: products, allProducts: allProducts, productByCode: productByCode,
    party: party, stockRows: stockRows, natureText: natureText, nextBillCode: nextBillCode,
    parseCsv: parseCsv, archiveSeed: archiveSeed
  };
})();
