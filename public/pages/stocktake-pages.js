/* 日常盘点 / 月度盘点原生重建。仅由 sys-stocktake-daily|monthly.html 使用。 */
(function (root) {
  "use strict";

  var CONFIG = {
    daily: {
      kind: "daily",
      page: "sys-stocktake-daily",
      title: "日常盘点",
      doc: "stocktake-pages",
      prefix: "RP",
      types: ["日结盘点", "交班盘点"],
      natures: ["点数盘点", "过称盘点"],
      shifts: ["晚班", "白班~晚班"],
      showShift: true,
      defaultType: "日结盘点"
    },
    monthly: {
      kind: "monthly",
      page: "sys-stocktake-monthly",
      title: "月度盘点",
      doc: "stocktake-pages",
      prefix: "YP",
      types: ["月度盘点"],
      natures: ["过称盘点", "过程盘点"],
      shifts: [],
      showShift: false,
      defaultType: "月度盘点"
    }
  };

  var WAREHOUSES = ["A仓", "B仓", "C仓"];
  var CATEGORIES = [
    "硬金成品", "硬件待产品", "素金成品", "素金待产品", "配件", "黄金余料",
    "黄金原料", "黄金废料", "K金料", "K金余料", "硬件样版", "素金样版"
  ];
  var PAGE_SIZE = 10;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function now() {
    var d = new Date();
    return today() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function numeric(value) {
    if (value == null || String(value).trim() === "") return null;
    var n = Number(value);
    return Number.isFinite(n) ? n : NaN;
  }

  function round3(n) {
    return Math.round((n + Number.EPSILON) * 1000) / 1000;
  }

  function sum(values) {
    var total = 0;
    values.forEach(function (n) { if (typeof n === "number" && Number.isFinite(n)) total += n; });
    return round3(total);
  }

  /* 差异只在对应实盘值已录入时计算；未录不按 0 处理。 */
  function difference(book, actual) {
    var b = numeric(book);
    var a = numeric(actual);
    if (b == null || a == null || Number.isNaN(b) || Number.isNaN(a)) return null;
    return round3(a - b);
  }

  function fmtQty(v) {
    if (v == null || v === "" || Number.isNaN(Number(v))) return "—";
    return String(round3(Number(v)));
  }

  function fmtWeight(v) {
    if (v == null || v === "" || Number.isNaN(Number(v))) return "—";
    return Number(v).toFixed(2);
  }

  function signed(v, weight) {
    if (v == null || Number.isNaN(v)) return "—";
    if (Number(v) === 0) return weight ? "0.00" : "0";
    var text = weight ? Number(v).toFixed(2) : String(round3(v));
    return v > 0 ? "+" + text : text;
  }

  function diffClass(v) {
    if (v == null || v === 0) return "";
    return v > 0 ? " is-pos" : " is-neg";
  }

  function summarize(lines) {
    var result = {
      total: lines.length,
      counted: 0,
      uncounted: 0,
      partial: 0,
      bookQty: 0,
      bookWeight: 0,
      actualQty: null,
      actualWeight: null,
      diffQty: null,
      diffWeight: null,
      qtyDiffRows: 0,
      weightDiffRows: 0,
      qtyMismatchRows: 0,
      weightMismatchRows: 0
    };
    var actualQtys = [];
    var actualWeights = [];
    var diffQtys = [];
    var diffWeights = [];

    lines.forEach(function (line) {
      var aq = numeric(line.actualQty);
      var aw = numeric(line.actualWeight);
      var hasQ = aq != null && !Number.isNaN(aq);
      var hasW = aw != null && !Number.isNaN(aw);
      if (hasQ || hasW) result.counted++;
      if (!hasQ && !hasW) result.uncounted++;
      if (hasQ !== hasW) result.partial++;

      var bq = numeric(line.bookQty);
      var bw = numeric(line.bookWeight);
      if (bq != null && !Number.isNaN(bq)) result.bookQty += bq;
      if (bw != null && !Number.isNaN(bw)) result.bookWeight += bw;

      if (hasQ) actualQtys.push(aq);
      if (hasW) actualWeights.push(aw);

      var dq = difference(line.bookQty, line.actualQty);
      var dw = difference(line.bookWeight, line.actualWeight);
      if (dq != null) {
        diffQtys.push(dq);
        result.qtyDiffRows++;
        if (dq !== 0) result.qtyMismatchRows++;
      }
      if (dw != null) {
        diffWeights.push(dw);
        result.weightDiffRows++;
        if (dw !== 0) result.weightMismatchRows++;
      }
    });

    result.bookQty = round3(result.bookQty);
    result.bookWeight = round3(result.bookWeight);
    if (actualQtys.length) result.actualQty = sum(actualQtys);
    if (actualWeights.length) result.actualWeight = sum(actualWeights);
    if (diffQtys.length) result.diffQty = sum(diffQtys);
    if (diffWeights.length) result.diffWeight = sum(diffWeights);
    return result;
  }

  function groupKey(line, view) {
    if (view === "product") return line.code || "未填产品编码";
    if (view === "warehouse") return line.warehouse || "未填仓库";
    if (view === "category") return line.category || "未分类";
    return line.id;
  }

  function aggregate(lines, view) {
    if (view === "flow") {
      return lines.map(function (line, index) {
        return Object.assign({}, line, { _key: line.id || "flow-" + index, _index: index + 1, count: 1 });
      });
    }
    var groups = new Map();
    lines.forEach(function (line) {
      var key = groupKey(line, view);
      if (!groups.has(key)) {
        groups.set(key, {
          _key: key,
          code: line.code || "",
          name: line.name || "",
          spec: line.spec || "",
          category: line.category || "",
          warehouse: line.warehouse || "",
          count: 0,
          lines: []
        });
      }
      var group = groups.get(key);
      group.count++;
      group.lines.push(line);
      if (view === "product" && !group.name && line.name) group.name = line.name;
    });
    return Array.from(groups.values()).map(function (group, index) {
      group._index = index + 1;
      return Object.assign(group, summarize(group.lines));
    });
  }

  function validateDraft(draft, submit, records, currentId) {
    var errors = [];
    var no = String(draft.no || "").trim();
    if (!no) errors.push("请填写盘点单号。");
    if (!String(draft.date || "").trim()) errors.push("请选择盘点日期。");
    if (!draft.warehouse) errors.push("请选择盘点仓库。");
    if (!draft.type) errors.push("请选择盘点类型。");
    if (!draft.nature) errors.push("请选择盘点性质。");
    if (no && (records || []).some(function (r) { return r.no === no && r.id !== currentId; })) {
      errors.push("盘点单号“" + no + "”已存在，请更换。");
    }
    if (submit && !draft.lines.length) errors.push("确定保存前至少添加一条盘点明细；草稿可暂不添加。");

    draft.lines.forEach(function (line, index) {
      var row = index + 1;
      if (!String(line.code || "").trim()) errors.push("第 " + row + " 行缺少产品编码。");
      if (!String(line.name || "").trim()) errors.push("第 " + row + " 行缺少产品名称。");
      ["bookQty", "actualQty"].forEach(function (field) {
        var raw = line[field];
        if (raw === "" || raw == null || String(raw).trim() === "") {
          if (field === "bookQty") errors.push("第 " + row + " 行账面件数不能为空（无账面数据请填 0）。");
          return;
        }
        var n = numeric(raw);
        if (Number.isNaN(n) || n < 0) errors.push("第 " + row + " 行" + (field === "bookQty" ? "账面" : "实盘") + "件数必须为不小于 0 的数字。");
        else if (!Number.isInteger(n)) errors.push("第 " + row + " 行件数必须为整数。");
      });
      ["bookWeight", "actualWeight"].forEach(function (field) {
        var raw = line[field];
        if (raw === "" || raw == null || String(raw).trim() === "") {
          if (field === "bookWeight") errors.push("第 " + row + " 行账面重量不能为空（无账面数据请填 0）。");
          return;
        }
        var n = numeric(raw);
        if (Number.isNaN(n) || n < 0) errors.push("第 " + row + " 行" + (field === "bookWeight" ? "账面" : "实盘") + "重量必须为不小于 0 的数字。");
      });
    });
    return errors;
  }

  function baseLine(index, overrides) {
    var line = {
      id: uid("line"),
      warehouse: "A仓",
      flow: "",
      code: "",
      name: "",
      spec: "",
      category: CATEGORIES[0],
      bookQty: 0,
      bookWeight: 0,
      actualQty: "",
      actualWeight: "",
      counter: "",
      countedAt: "",
      remark: ""
    };
    Object.assign(line, overrides || {});
    if (!line.id) line.id = uid("line");
    return line;
  }

  var PRODUCTS = [
    { warehouse: "A仓", flow: "SH20241010001", code: "110001", name: "小福字镜面锁包", spec: "长47.5*宽42.7*高13*片厚0.33mm", category: "硬金成品", bookQty: 100, bookWeight: 100 },
    { warehouse: "A仓", flow: "SH20241010002", code: "110002", name: "大福字镜面锁包", spec: "长48.2*宽43.1*高13.2*片厚0.33mm", category: "硬金成品", bookQty: 80, bookWeight: 72.5 },
    { warehouse: "A仓", flow: "SH20241010003", code: "110003", name: "花形挂坠", spec: "长11.3mm*宽10.5mm*片厚2.5mm", category: "素金成品", bookQty: 12, bookWeight: 36 },
    { warehouse: "B仓", flow: "SH20241010004", code: "110004", name: "长命百岁车花锁包", spec: "长32.6*宽25.4*高10.2mm", category: "硬金成品", bookQty: 0, bookWeight: 0 },
    { warehouse: "B仓", flow: "SH20241010005", code: "110005", name: "福字挂坠", spec: "长18.0*宽16.2*片厚1.2mm", category: "素金成品", bookQty: 8, bookWeight: 16 },
    { warehouse: "C仓", flow: "SH20241010006", code: "110006", name: "长命百岁拉丝锁包", spec: "长36.4*宽28.8*高11.0mm", category: "配件", bookQty: 5, bookWeight: 20 }
  ];

  function seedLines(recordIndex, status) {
    return PRODUCTS.map(function (product, lineIndex) {
      var actualQty = "";
      var actualWeight = "";
      var shouldCount = status === "已完成" || (status === "盘点中" && lineIndex < 3);
      if (shouldCount) {
        actualQty = product.bookQty;
        actualWeight = product.bookWeight;
        if (recordIndex === 0) {
          if (lineIndex === 0) { actualQty = 98; actualWeight = 97.6; }
          if (lineIndex === 2) { actualQty = 13; actualWeight = 39.2; }
          if (lineIndex === 3) { actualQty = 2; actualWeight = 6.5; }
          if (lineIndex === 5) actualWeight = 19.92;
        } else if (recordIndex === 4) {
          if (lineIndex === 1) { actualQty = 78; actualWeight = 70.1; }
          if (lineIndex === 4) { actualQty = 9; actualWeight = 18.25; }
        } else if (recordIndex === 5 && lineIndex === 5) {
          actualQty = "";
          actualWeight = "";
        }
      }
      return baseLine(lineIndex, Object.assign({}, product, {
        id: "seed-" + recordIndex + "-" + lineIndex,
        actualQty: actualQty,
        actualWeight: actualWeight,
        counter: actualQty === "" ? "" : "卢锋",
        countedAt: actualQty === "" ? "" : "2024-10-11 12:14:15"
      }));
    });
  }

  function seedRecords(cfg) {
    var dates = cfg.kind === "daily"
      ? ["2025-06-18", "2025-06-17", "2025-06-16", "2025-06-15", "2025-06-14", "2025-06-13", "2025-06-12"]
      : ["2025-11-28", "2025-10-28", "2025-09-28", "2025-08-28", "2025-07-28", "2025-06-28", "2025-05-28"];
    var statuses = ["已完成", "已完成", "盘点中", "草稿", "已完成", "已完成", "已完成"];
    var audits = ["待审核", "已审核", "待审核", "待审核", "不通过", "待审核", "已审核"];
    return dates.map(function (date, index) {
      var status = statuses[index];
      var audit = audits[index];
      var type = cfg.defaultType;
      var shift = index === 6 && cfg.showShift ? "白班~晚班" : (cfg.showShift ? "晚班" : "");
      if (cfg.kind === "daily" && index === 6) type = "交班盘点";
      var nature = cfg.natures[index % cfg.natures.length];
      if (cfg.kind === "monthly" && index === 5) nature = "过程盘点";
      var no = cfg.prefix + "20240506000" + (index + 1);
      var logs = [{
        time: date + " 08:30:00", action: "创建", from: "无", to: "待审核", opinion: "", operator: "赵六"
      }];
      if (audit === "已审核" || audit === "不通过") {
        logs.push({
          time: date + " 16:20:00",
          action: audit === "已审核" ? "审核" : "审核",
          from: "待审核",
          to: audit,
          opinion: audit === "已审核" ? "演示审核通过" : "演示：请复核差异",
          operator: "演示用户"
        });
      }
      return {
        id: cfg.kind + "-seed-" + (index + 1),
        no: no,
        date: date,
        type: type,
        nature: nature,
        shift: shift,
        warehouse: index === 0 ? "A仓、B仓、C仓" : WAREHOUSES[index % WAREHOUSES.length],
        status: status,
        audit: audit,
        maker: "赵六",
        counters: "吴桥滔、张桥",
        remark: index === 0 ? "演示数据；差异仅用于原型交互" : "",
        createdAt: date + " 08:30:00",
        updatedAt: date + " 16:20:00",
        logs: logs,
        activity: status === "已完成" ? [{
          time: date + " 15:10:00", action: "完成盘点", from: "盘点中", to: "已完成", opinion: "仅更新原型状态", operator: "演示用户"
        }] : [],
        lines: seedLines(index, status)
      };
    });
  }

  function normalizeRecord(record) {
    if (!Array.isArray(record.lines)) record.lines = [];
    record.lines = record.lines.map(function (line) {
      return baseLine(0, line);
    });
    if (!Array.isArray(record.activity)) record.activity = [];
    if (!record.status) record.status = "草稿";
    if (!record.audit) record.audit = "待审核";
    return record;
  }

  function csvSafe(value, numericField) {
    if (value == null) return "";
    var text = String(value);
    if (!numericField && /^[=+\-@]/.test(text)) return "'" + text;
    return text;
  }

  function init(kind) {
    var cfg = CONFIG[kind];
    if (!cfg) throw new Error("未知盘点页面类型：" + kind);
    var app = document.getElementById("pc-app");
    if (!app) throw new Error("缺少 #pc-app 容器");

    var store = root.ProtoStore;
    var ui = root.ProtoUI;
    if (!store || !ui) throw new Error("缺少 ProtoStore 或 ProtoUI");

    var records = store.ensureRecords(cfg.page, seedRecords(cfg)).map(normalizeRecord);
    var state = {
      page: 1,
      pageSize: PAGE_SIZE,
      selectedId: records.length ? records[0].id : null,
      view: "flow",
      flowFilter: null,
      detailTab: "lines",
      filters: { keyword: "", from: "", to: "", type: "", warehouse: "", nature: "", status: "", audit: "" }
    };

    function getRecords() {
      return store.records(cfg.page).map(normalizeRecord);
    }

    function selectedRecord() {
      return getRecords().filter(function (r) { return r.id === state.selectedId; })[0] || null;
    }

    function filteredRecords() {
      var f = state.filters;
      var keyword = f.keyword.trim().toLowerCase();
      return getRecords().filter(function (r) {
        if (keyword) {
          var haystack = [r.no, r.maker, r.counters, r.remark].join(" ").toLowerCase();
          if (haystack.indexOf(keyword) < 0) return false;
        }
        if (f.from && r.date < f.from) return false;
        if (f.to && r.date > f.to) return false;
        if (f.type && r.type !== f.type) return false;
        if (f.nature && r.nature !== f.nature) return false;
        if (f.status && r.status !== f.status) return false;
        if (f.audit && r.audit !== f.audit) return false;
        if (f.warehouse) {
          var warehouses = String(r.warehouse || "").split(/[、,，]/);
          if (warehouses.indexOf(f.warehouse) < 0 && String(r.warehouse || "").indexOf("全盘") < 0) return false;
        }
        return true;
      });
    }

    function visibleDetailLines(record) {
      if (state.view === "flow" && state.flowFilter) {
        return record.lines.filter(function (line) {
          return groupKey(line, state.flowFilter.view) === state.flowFilter.key;
        });
      }
      return record.lines;
    }

    function filterField(name, label, control) {
      return '<label class="field"><span>' + esc(label) + "</span>" + control + "</label>";
    }

    function options(values, current, allLabel) {
      var html = allLabel ? '<option value="">' + esc(allLabel) + "</option>" : "";
      return html + values.map(function (value) {
        return '<option value="' + esc(value) + '"' + (value === current ? " selected" : "") + ">" + esc(value) + "</option>";
      }).join("");
    }

    function renderShell() {
      var f = state.filters;
      app.innerHTML =
        '<section class="pc-filter-card stk-filter-card">' +
          '<form id="stk-filter-form" class="pc-filters">' +
            filterField("keyword", "盘点单号", '<input name="keyword" value="' + esc(f.keyword) + '" placeholder="单号 / 制单人 / 盘点人">') +
            filterField("from", "盘点日期", '<input class="pc-date" type="date" name="from" value="' + esc(f.from) + '" aria-label="开始日期">') +
            '<span class="stk-date-sep">至</span>' +
            filterField("to", "", '<input class="pc-date" type="date" name="to" value="' + esc(f.to) + '" aria-label="结束日期">') +
            (cfg.showType !== false && cfg.types.length > 1 ? filterField("type", "盘点类型",
              '<select name="type">' + options(cfg.types, f.type, "全部") + "</select>") : "") +
            filterField("warehouse", "仓库", '<select name="warehouse">' + options(WAREHOUSES, f.warehouse, "全部") + "</select>") +
            filterField("nature", "盘点性质", '<select name="nature">' + options(cfg.natures, f.nature, "全部") + "</select>") +
            filterField("status", "盘点状态", '<select name="status">' + options(["草稿", "盘点中", "已完成"], f.status, "全部") + "</select>") +
            filterField("audit", "审核状态", '<select name="audit">' + options(["待审核", "已审核", "不通过"], f.audit, "全部") + "</select>") +
            '<div class="pc-filter-actions"><button type="submit" class="btn primary">搜索</button>' +
            '<button type="button" class="btn" data-action="reset">重置</button></div>' +
          "</form>" +
        "</section>" +
        '<div class="pc-table-meta"><span id="stk-result-summary"></span><span class="grow"></span>' +
          '<button type="button" class="btn" data-action="export-list">导出筛选列表</button>' +
          '<button type="button" class="btn" data-doc="' + esc(cfg.doc) + '">需求文档</button>' +
          '<button type="button" class="btn primary" data-action="new">新建盘点单</button>' +
        "</div>" +
        '<div class="stk-master">' +
          "<div><div id=\"stk-record-list\" class=\"pc-record-list stk-record-list\" aria-label=\"盘点单列表\"></div>" +
          '<div id="stk-pager" class="pc-pager stk-pager"></div></div>' +
          '<section id="stk-detail" class="pc-detail" aria-label="盘点单详情"></section>' +
        "</div>";
    }

    function renderList(filtered) {
      var pages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * state.pageSize;
      var pageRows = filtered.slice(start, start + state.pageSize);
      var list = app.querySelector("#stk-record-list");
      if (!pageRows.some(function (r) { return r.id === state.selectedId; })) {
        state.selectedId = pageRows.length ? pageRows[0].id : null;
        state.view = "flow";
        state.flowFilter = null;
        state.detailTab = "lines";
      }
      app.querySelector("#stk-result-summary").textContent = "筛选到 " + filtered.length + " 张" + cfg.title + "单";
      if (!pageRows.length) {
        list.innerHTML = '<div class="stk-empty">没有符合条件的盘点单<br><br><button type="button" class="btn primary" data-action="new">新建空白盘点单</button></div>';
      } else {
        list.innerHTML = pageRows.map(function (r) {
          var total = summarize(r.lines);
          return '<article class="pc-record stk-record' + (r.id === state.selectedId ? " on" : "") + '" data-action="select" data-id="' + esc(r.id) + '" tabindex="0" role="button" aria-label="打开盘点单 ' + esc(r.no || "未编号") + '">' +
            ui.chip(r.audit) +
            '<div class="pc-record-main"><div class="pc-record-title">' + esc(r.no || "未填写单号") + "</div>" +
            '<div class="pc-record-line">盘点日期：' + esc(r.date || "—") + "</div>" +
            '<div class="pc-record-line">' + esc(r.type || "—") + "　" + esc(r.nature || "—") + (r.shift ? "　" + esc(r.shift) : "") + "</div>" +
            '<div class="pc-record-line">' + esc(r.warehouse || "—") + "</div>" +
            '<div class="pc-record-progress' + (total.uncounted === 0 && total.total ? " done" : "") + '">已录 ' + total.counted + " / " + total.total + " 条" + (total.uncounted ? "（未录 " + total.uncounted + "）" : "，已录满") + "</div>" +
            '<div class="stk-record-statuses">' + ui.chip(r.status) + "</div>" +
            "</div></article>";
        }).join("");
      }
      ui.pager(app.querySelector("#stk-pager"), state, filtered.length, function () {
        var rows = filteredRecords();
        var startRow = (state.page - 1) * state.pageSize;
        var first = rows[startRow];
        if (first) state.selectedId = first.id;
        state.view = "flow";
        state.flowFilter = null;
        state.detailTab = "lines";
        renderAll();
      });
    }

    function infoItem(label, value, extraClass) {
      return '<div class="pc-info-item stk-info-item ' + (extraClass || "") + '"><label>' + esc(label) + "</label><b>" + esc(value == null || value === "" ? "—" : value) + "</b></div>";
    }

    function detailButtons(r) {
      var audited = r.audit === "已审核";
      var completed = r.status === "已完成";
      var buttons = '<button type="button" class="btn" data-action="export-detail">导出明细</button>' +
        '<button type="button" class="btn" data-action="preview">预览</button>';
      if (!audited) {
        if (!completed && r.audit === "待审核") buttons += '<button type="button" class="btn primary" data-action="edit">' + (r.lines.some(function (l) { return l.actualQty !== "" || l.actualWeight !== ""; }) ? "编辑 / 录入实盘" : "录入实盘") + "</button>";
        if (!completed) buttons += '<button type="button" class="btn" data-action="complete">完成盘点</button>';
        else buttons += '<button type="button" class="btn" data-action="replay">复盘</button>';
      }
      if (r.audit === "待审核" || r.audit === "不通过") {
        buttons += '<button type="button" class="btn" data-action="audit">' + (r.audit === "不通过" ? "重新审核" : "审核") + "</button>";
      }
      if (r.audit === "不通过") buttons += '<button type="button" class="btn danger" data-action="delete">删除</button>';
      if (audited) buttons += '<button type="button" class="btn" data-action="cancel-audit">取消审核</button>';
      return buttons;
    }

    function statsHtml(total) {
      var items = [
        ["应盘流水", total.total, ""],
        ["已录流水", total.counted, ""],
        ["未录流水", total.uncounted, total.uncounted ? "is-neg" : ""],
        ["仅录件数/重量之一", total.partial, total.partial ? "is-neg" : ""],
        ["账面件数", fmtQty(total.bookQty), ""],
        ["实盘件数（已录）", fmtQty(total.actualQty), ""],
        ["数量差异（已录）", signed(total.diffQty), diffClass(total.diffQty)],
        ["账面重量/g", fmtWeight(total.bookWeight), ""],
        ["实盘重量/g（已录）", fmtWeight(total.actualWeight), ""],
        ["重量差异/g（已录）", signed(total.diffWeight, true), diffClass(total.diffWeight)]
      ];
      return '<div class="stk-stats">' + items.map(function (item) {
        return '<div class="stk-stat ' + (item[2] ? "diff" : "") + '"><b class="' + item[2] + '">' + esc(item[1]) + "</b><span>" + esc(item[0]) + "</span></div>";
      }).join("") + "</div>";
    }

    function numCell(value, formatter, className) {
      var v = formatter === "weight" ? fmtWeight(value) : fmtQty(value);
      return '<td class="num ' + (className || "") + '">' + esc(v) + "</td>";
    }

    function diffCell(value, weight) {
      return '<td class="num stk-diff ' + diffClass(value) + '">' + esc(signed(value, weight)) + "</td>";
    }

    function tableHead(cells) {
      return "<thead><tr>" + cells.map(function (c) {
        if (typeof c === "string") return '<th>' + esc(c) + "</th>";
        return '<th class="' + esc(c.cls || "") + '">' + esc(c.label) + "</th>";
      }).join("") + "</tr></thead>";
    }

    function tableFoot(total, leadingCols, trailingCols) {
      return "<tfoot><tr>" +
        '<td colspan="' + leadingCols + '">合计（差异仅汇总已录对应实盘的流水）</td>' +
        '<td class="num">' + esc(fmtQty(total.bookQty)) + "</td>" +
        '<td class="num">' + esc(fmtQty(total.actualQty)) + "</td>" +
        '<td class="num stk-diff ' + diffClass(total.diffQty) + '">' + esc(signed(total.diffQty)) + "</td>" +
        '<td class="num">' + esc(fmtWeight(total.bookWeight)) + "</td>" +
        '<td class="num">' + esc(fmtWeight(total.actualWeight)) + "</td>" +
        '<td class="num stk-diff ' + diffClass(total.diffWeight) + '">' + esc(signed(total.diffWeight, true)) + "</td>" +
        (trailingCols ? '<td colspan="' + trailingCols + '"></td>' : "") + "</tr></tfoot>";
    }

    function flowTable(rows, total, interactive) {
      var columns = [
        { label: "序号", cls: "center" }, "仓库", "流水号", "产品编码", "产品名称", "规格信息", "品类",
        { label: "账面件数", cls: "num" }, { label: "账面重量/g", cls: "num" },
        { label: "实盘件数", cls: "num" }, { label: "实盘重量/g", cls: "num" },
        { label: "数量差异/件", cls: "num" }, { label: "重量差异/g", cls: "num" },
        "盘点人", "盘点时间"
      ];
      if (interactive !== false) columns.push({ label: "操作", cls: "center" });
      var head = tableHead(columns);
      var body = rows.length ? rows.map(function (line) {
        var dq = difference(line.bookQty, line.actualQty);
        var dw = difference(line.bookWeight, line.actualWeight);
        return "<tr>" +
          '<td class="center">' + line._index + "</td>" +
          "<td>" + esc(line.warehouse) + "</td>" +
          '<td class="stk-code">' + esc(line.flow || "—") + "</td>" +
          "<td>" + esc(line.code || "—") + "</td><td>" + esc(line.name || "—") + "</td>" +
          '<td class="stk-spec" title="' + esc(line.spec) + '">' + esc(line.spec || "—") + "</td>" +
          "<td>" + esc(line.category || "—") + "</td>" +
          numCell(line.bookQty, "qty") + numCell(line.bookWeight, "weight") +
          numCell(line.actualQty, "qty") + numCell(line.actualWeight, "weight") +
          diffCell(dq) + diffCell(dw, true) +
          "<td>" + esc(line.counter || "—") + "</td><td>" + esc(line.countedAt || "—") + "</td>" +
          (interactive !== false ? '<td class="center"><button type="button" class="stk-link" data-action="line-detail" data-line="' + esc(line.id) + '">查看详情</button></td>' : "") +
          "</tr>";
      }).join("") : '<tr><td colspan="' + (interactive === false ? 15 : 16) + '"><div class="stk-empty">暂无盘点明细，请点击“编辑 / 录入实盘”添加。</div></td></tr>';
      return '<div class="stk-table-wrap"><table class="pc-table stk-table stk-flow-table">' + head + "<tbody>" + body + "</tbody>" +
        (rows.length ? tableFoot(total, 7, interactive === false ? 2 : 3) : "") + "</table></div>";
    }

    function aggregateTable(rows, total, view) {
      var label = view === "product" ? "产品" : view === "warehouse" ? "仓库" : "分类";
      var head = tableHead([
        { label: "序号", cls: "center" }, label,
        view === "product" ? "产品编码" : "流水条数",
        view === "product" ? "规格信息" : "未录流水",
        { label: "账面件数", cls: "num" }, { label: "实盘件数（已录）", cls: "num" }, { label: "数量差异", cls: "num" },
        { label: "账面重量/g", cls: "num" }, { label: "实盘重量/g（已录）", cls: "num" }, { label: "重量差异/g", cls: "num" },
        { label: "操作", cls: "center" }
      ]);
      var body = rows.length ? rows.map(function (row) {
        var second = view === "product" ? esc(row.code || "—") : row.count;
        var third = view === "product" ? esc(row.spec || "—") : row.uncounted;
        return "<tr>" +
          '<td class="center">' + row._index + "</td>" +
          '<td class="stk-main-text">' + esc(view === "product" ? row.name : row._key) + "</td>" +
          "<td>" + second + "</td><td>" + third + "</td>" +
          numCell(row.bookQty, "qty") + numCell(row.actualQty, "qty") + diffCell(row.diffQty) +
          numCell(row.bookWeight, "weight") + numCell(row.actualWeight, "weight") + diffCell(row.diffWeight, true) +
          '<td class="center"><button type="button" class="stk-link" data-action="show-flow" data-view="' + esc(state.view) + '" data-key="' + esc(row._key) + '">查看流水</button></td>' +
          "</tr>";
      }).join("") : '<tr><td colspan="11"><div class="stk-empty">暂无汇总数据</div></td></tr>';
      return '<div class="stk-table-wrap"><table class="pc-table stk-table stk-aggregate-table">' + head + "<tbody>" + body + "</tbody>" +
        (rows.length ? tableFoot(total, 4, 1) : "") + "</table></div>";
    }

    function logsTable(r) {
      var logs = (r.logs || []).map(function (log) {
        return { time: log.time, action: log.action, from: log.from, to: log.to, opinion: log.opinion, operator: log.operator };
      }).concat((r.activity || []).map(function (log) {
        return { time: log.time, action: log.action, from: log.from, to: log.to, opinion: log.opinion, operator: log.operator };
      })).sort(function (a, b) { return String(b.time || "").localeCompare(String(a.time || "")); });
      if (!logs.length) return '<div class="stk-log-empty">暂无操作日志</div>';
      return '<div class="stk-log-wrap"><table class="pc-table stk-table stk-log-table"><thead><tr>' +
        "<th>操作时间</th><th>操作人</th><th>操作动作</th><th>状态变化</th><th>意见 / 说明</th>" +
        "</tr></thead><tbody>" + logs.map(function (log) {
          return "<tr><td>" + esc(log.time) + "</td><td>" + esc(log.operator) + "</td><td>" + esc(log.action) +
            '</td><td>' + esc([log.from, log.to].filter(Boolean).join(" → ")) + "</td><td>" + esc(log.opinion || "—") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
    }

    function renderDetail() {
      var r = selectedRecord();
      var host = app.querySelector("#stk-detail");
      if (!r) {
        host.innerHTML = '<div class="pc-empty-detail">请选择或新建一张盘点单</div>';
        return;
      }
      var total = summarize(r.lines);
      var audited = r.audit === "已审核";
      var banner = audited
        ? "当前单据已审核，编辑、删除、完成盘点和复盘已锁定；如需修改，请先取消审核。取消审核沿用统一审核状态机，结果为“不通过”。"
        : r.status === "已完成"
          ? "盘点已完成。仅可预览、导出、复盘或审核；本原型不会因此执行真实仓库锁库，也不会生成库存调整单。"
          : "原稿提示：仓库盘点时需处理完成单据结存、预收货业务，盘点中的仓库不可收发及过数。当前仅重建提示与单据状态，未接入真实待处理校验或锁库。";

      var html = '<div class="pc-detail-head"><div class="pc-detail-tabs">' +
        '<button type="button" class="pc-detail-tab' + (state.detailTab === "lines" ? " on" : "") + '" data-action="detail-tab" data-tab="lines">盘点明细</button>' +
        '<button type="button" class="pc-detail-tab' + (state.detailTab === "logs" ? " on" : "") + '" data-action="detail-tab" data-tab="logs">操作日志</button>' +
        '</div><div class="pc-detail-actions">' + detailButtons(r) + "</div></div>" +
        '<div class="pc-detail-body stk-detail-body">';

      if (state.detailTab === "logs") {
        html += '<div class="pc-sec">操作日志</div>' + logsTable(r);
      } else {
        html += '<div class="stk-banner' + (audited || r.status === "已完成" ? " info" : "") + '">' + esc(banner) + "</div>" +
          '<div class="pc-sec">基本信息</div><div class="pc-info-grid stk-info-grid">' +
          infoItem("盘点单号", r.no) + infoItem("盘点日期", r.date) + infoItem("盘点类型", r.type) + infoItem("盘点性质", r.nature) +
          (cfg.showShift ? infoItem("盘点班次", r.shift) : "") +
          infoItem("盘点仓库", r.warehouse) + infoItem("盘点人员", r.counters) + infoItem("制单人", r.maker) +
          infoItem("盘点状态", r.status) + infoItem("审核状态", r.audit) + infoItem("更新时间", r.updatedAt) +
          infoItem("备注说明", r.remark, "stk-info-note") +
          "</div>" +
          '<div class="pc-sec">盘点信息</div>' + statsHtml(total) +
          '<div class="stk-section"><div class="stk-section-head"><h3>盘点明细</h3>' +
            '<div class="stk-view-tabs">' +
              [["flow", "按流水"], ["product", "按产品"], ["warehouse", "按仓库"], ["category", "按分类"]].map(function (v) {
                return '<button type="button" class="stk-view-tab' + (state.view === v[0] ? " on" : "") + '" data-action="view" data-view="' + v[0] + '">' + v[1] + "</button>";
              }).join("") +
            '</div><span class="grow"></span>' +
            (state.view === "flow" && state.flowFilter
              ? '<button type="button" class="btn" data-action="clear-flow-filter">查看全部流水</button>' +
                '<span class="pc-sub-text">分组：' + esc(state.flowFilter.key) + "（" + esc(state.flowFilter.view === "product" ? "按产品" : state.flowFilter.view === "warehouse" ? "按仓库" : "按分类") + "）</span>"
              : '<span class="pc-sub-text">金额与库存过账不在本页处理</span>') +
            "</div>";
        var visibleLines = visibleDetailLines(r);
        var visibleTotal = summarize(visibleLines);
        var rows = aggregate(visibleLines, state.view);
        html += state.view === "flow" ? flowTable(rows, visibleTotal) : aggregateTable(rows, total, state.view);
        html += '<p class="stk-table-note">差异 = 实盘 − 账面；未录入的实盘值显示“—”，且不按 0 计入差异合计。重量单位按原稿标为克（g），显示两位小数；实际称重精度待确认。</p>';
        html += "</div>";
      }
      html += "</div>";
      host.innerHTML = html;
    }

    function renderAll() {
      var filtered = filteredRecords();
      renderList(filtered);
      renderDetail();
    }

    function activity(rec, action, from, to, opinion) {
      rec.activity = Array.isArray(rec.activity) ? rec.activity : [];
      rec.activity.unshift({ time: now(), action: action, from: from || "", to: to || "", opinion: opinion || "", operator: "演示用户" });
    }

    function saveStatus(action) {
      var r = selectedRecord();
      if (!r) return;
      if (r.audit === "已审核") { ui.toast("已审核单据请先取消审核", true); return; }
      if (r.audit === "不通过") { ui.toast("审核不通过的单据不能继续盘点，请重新审核通过后再操作", true); return; }
      if (action === "complete" && r.status === "已完成") return;
      if (action === "replay" && r.status !== "已完成") return;
      var isComplete = action === "complete";
      var content = isComplete
        ? "确定完成盘点？完成后本原型仅将单据更新为“已完成”，不会真实锁定 PDA/POS 或仓库。"
        : "是否确认对该条任务进行复盘操作？原型会重新开放实盘编辑，并保留现有实盘值；是否清空或新建复盘任务待确认。";
      ui.confirm({
        title: isComplete ? "完成盘点" : "复盘提示",
        content: content,
        okText: isComplete ? "确定完成" : "确定复盘",
        onConfirm: function () {
          var latest = getRecords().filter(function (x) { return x.id === r.id; })[0];
          if (!latest) { ui.toast("单据不存在", true); return; }
          var from = latest.status;
          latest.status = isComplete ? "已完成" : "盘点中";
          activity(latest, isComplete ? "完成盘点" : "复盘", from, latest.status, isComplete ? "未执行真实锁库" : "保留原实盘值并重新开放编辑");
          var result = store.saveRecord(cfg.page, latest);
          if (!result.ok) { ui.toast(result.message, true); return false; }
          ui.toast(isComplete ? "盘点已完成；未锁库、未生成调整单" : "已复盘，可继续编辑实盘");
          renderAll();
        }
      });
    }

    function deleteSelected() {
      var r = selectedRecord();
      if (!r) return;
      if (r.audit !== "不通过") { ui.toast("只有审核不通过的盘点单可以删除", true); return; }
      ui.confirm({
        title: "删除提醒",
        danger: true,
        content: "是否确定删除盘点单“" + (r.no || "未填写单号") + "”？此操作仅删除当前浏览器中的演示记录。",
        okText: "确定删除",
        onConfirm: function () {
          var result = store.transitionRecord(cfg.page, r.id, "delete");
          if (!result.ok) { ui.toast(result.message, true); return false; }
          state.selectedId = null;
          ui.toast("已删除");
          renderAll();
        }
      });
    }

    function auditSelected() {
      var r = selectedRecord();
      if (!r) return;
      ui.audit({
        title: r.audit === "不通过" ? "重新审核" : "审核提示",
        count: 1,
        onSubmit: function (pass, opinion) {
          var result = store.transitionRecord(cfg.page, r.id, "audit", { pass: pass, opinion: opinion });
          if (!result.ok) { ui.toast(result.message, true); return false; }
          ui.toast(result.message);
          renderAll();
        }
      });
    }

    function cancelAudit() {
      var r = selectedRecord();
      if (!r) return;
      ui.confirm({
        title: "取消审核提示",
        content: "确定执行取消审核操作？统一状态机将取消审核后的状态记录为“不通过”。",
        okText: "确定取消审核",
        onConfirm: function () {
          var result = store.transitionRecord(cfg.page, r.id, "cancelAudit", { opinion: "原型取消审核" });
          if (!result.ok) { ui.toast(result.message, true); return false; }
          ui.toast(result.message);
          renderAll();
        }
      });
    }

    function lineDetail(lineId) {
      var r = selectedRecord();
      if (!r) return;
      var line = r.lines.filter(function (l) { return l.id === lineId; })[0];
      if (!line) return;
      var dq = difference(line.bookQty, line.actualQty);
      var dw = difference(line.bookWeight, line.actualWeight);
      var body = '<div class="pc-info-grid stk-info-grid">' +
        infoItem("流水号", line.flow) + infoItem("仓库", line.warehouse) + infoItem("产品编码", line.code) + infoItem("产品名称", line.name) +
        infoItem("规格信息", line.spec) + infoItem("品类", line.category) + infoItem("账面件数", fmtQty(line.bookQty) + " 件") +
        infoItem("账面重量", fmtWeight(line.bookWeight) + " g") + infoItem("实盘件数", fmtQty(line.actualQty) + " 件") +
        infoItem("实盘重量", fmtWeight(line.actualWeight) + " g") + infoItem("数量差异", signed(dq) + " 件") +
        infoItem("重量差异", signed(dw, true) + " g") + infoItem("盘点人", line.counter) + infoItem("盘点时间", line.countedAt) +
        infoItem("备注", line.remark) + "</div>" +
        '<div class="stk-banner info">当前仅重建流水详情中的盘点字段。原稿的前身记录、交收记录、摆盘图片和录制视频没有可核实的数据接口，未伪造展示。</div>';
      ui.modal({ title: "流水详情", wide: true, body: body, footer: '<button type="button" class="btn primary" data-pc-close>关闭</button>' });
    }

    function preview() {
      var r = selectedRecord();
      if (!r) return;
      var total = summarize(r.lines);
      var rows = aggregate(r.lines, "flow");
      var body = '<div id="stk-print-area" class="stk-preview-sheet">' +
        "<h2 style=\"margin:0 0 6px;text-align:center\">" + esc(cfg.title) + "单</h2>" +
        '<p style="margin:0 0 14px;text-align:center;color:#666">' + esc(r.no) + "　" + esc(r.date) + "　" + esc(r.warehouse) + "</p>" +
        '<div class="pc-info-grid stk-info-grid">' + infoItem("盘点类型", r.type) + infoItem("盘点性质", r.nature) +
        (cfg.showShift ? infoItem("盘点班次", r.shift) : "") + infoItem("盘点人员", r.counters) +
        infoItem("盘点状态", r.status) + infoItem("审核状态", r.audit) + infoItem("备注", r.remark) + "</div>" +
        statsHtml(total) + flowTable(rows, total, false) +
        '<p style="margin-top:14px;color:#666">制单人：' + esc(r.maker) + "　打印时间：" + esc(now()) + "</p></div>";
      var mask = ui.modal({
        title: "预览账单",
        wide: true,
        body: body,
        footer: '<button type="button" class="btn" data-pc-close>关闭</button><button type="button" class="btn primary" id="stk-print">打印</button>',
        onMount: function (m) {
          m.querySelector("#stk-print").onclick = function () {
            document.body.classList.add("stk-printing");
            root.addEventListener("afterprint", function () { document.body.classList.remove("stk-printing"); }, { once: true });
            root.print();
            setTimeout(function () { document.body.classList.remove("stk-printing"); }, 1200);
          };
        }
      });
      mask.querySelector(".pc-dialog").classList.add("stk-preview-dialog");
    }

    function listExport() {
      var rows = filteredRecords();
      var columns = [
        { label: "盘点单号", value: function (r) { return csvSafe(r.no); } },
        { label: "盘点日期", value: function (r) { return r.date; } },
        { label: "盘点类型", value: function (r) { return csvSafe(r.type); } },
        { label: "盘点仓库", value: function (r) { return csvSafe(r.warehouse); } },
        { label: "盘点性质", value: function (r) { return csvSafe(r.nature); } },
        { label: "盘点班次", value: function (r) { return csvSafe(r.shift); } },
        { label: "盘点状态", value: function (r) { return r.status; } },
        { label: "审核状态", value: function (r) { return r.audit; } },
        { label: "应盘流水", value: function (r) { return summarize(r.lines).total; } },
        { label: "已录流水", value: function (r) { return summarize(r.lines).counted; } },
        { label: "未录流水", value: function (r) { return summarize(r.lines).uncounted; } },
        { label: "账面件数", value: function (r) { return summarize(r.lines).bookQty; }, numeric: true },
        { label: "实盘件数（已录）", value: function (r) { var v = summarize(r.lines).actualQty; return v == null ? "" : v; }, numeric: true },
        { label: "数量差异（已录）", value: function (r) { var v = summarize(r.lines).diffQty; return v == null ? "" : v; }, numeric: true },
        { label: "账面重量/g", value: function (r) { return summarize(r.lines).bookWeight; }, numeric: true },
        { label: "实盘重量/g（已录）", value: function (r) { var v = summarize(r.lines).actualWeight; return v == null ? "" : v; }, numeric: true },
        { label: "重量差异/g（已录）", value: function (r) { var v = summarize(r.lines).diffWeight; return v == null ? "" : v; }, numeric: true },
        { label: "盘点人员", value: function (r) { return csvSafe(r.counters); } },
        { label: "制单人", value: function (r) { return csvSafe(r.maker); } },
        { label: "备注", value: function (r) { return csvSafe(r.remark); } }
      ];
      ui.downloadCsv(cfg.title + "-筛选列表-" + today() + ".csv", columns, rows);
      ui.toast("已导出 " + rows.length + " 条筛选记录");
    }

    function detailExport() {
      var r = selectedRecord();
      if (!r) return;
      var rows = aggregate(visibleDetailLines(r), state.view);
      var columns;
      if (state.view === "flow") {
        columns = [
          { label: "序号", key: "_index" },
          { label: "仓库", value: function (l) { return csvSafe(l.warehouse); } },
          { label: "流水号", value: function (l) { return csvSafe(l.flow); } },
          { label: "产品编码", value: function (l) { return csvSafe(l.code); } },
          { label: "产品名称", value: function (l) { return csvSafe(l.name); } },
          { label: "规格信息", value: function (l) { return csvSafe(l.spec); } },
          { label: "品类", value: function (l) { return csvSafe(l.category); } },
          { label: "账面件数", value: function (l) { return l.bookQty; } },
          { label: "账面重量/g", value: function (l) { return l.bookWeight; } },
          { label: "实盘件数", value: function (l) { return l.actualQty; } },
          { label: "实盘重量/g", value: function (l) { return l.actualWeight; } },
          { label: "数量差异/件", value: function (l) { var v = difference(l.bookQty, l.actualQty); return v == null ? "" : v; } },
          { label: "重量差异/g", value: function (l) { var v = difference(l.bookWeight, l.actualWeight); return v == null ? "" : v; } },
          { label: "盘点人", value: function (l) { return csvSafe(l.counter); } },
          { label: "盘点时间", value: function (l) { return csvSafe(l.countedAt); } }
        ];
      } else {
        var label = state.view === "product" ? "产品名称" : state.view === "warehouse" ? "仓库" : "分类";
        columns = [
          { label: "序号", key: "_index" },
          { label: label, value: function (row) { return csvSafe(state.view === "product" ? row.name : row._key); } },
          { label: "产品编码", value: function (row) { return state.view === "product" ? csvSafe(row.code) : ""; } },
          { label: "流水条数", key: "count" },
          { label: "未录流水", key: "uncounted" },
          { label: "账面件数", key: "bookQty" },
          { label: "实盘件数（已录）", value: function (row) { return row.actualQty == null ? "" : row.actualQty; } },
          { label: "数量差异（已录）", value: function (row) { return row.diffQty == null ? "" : row.diffQty; } },
          { label: "账面重量/g", key: "bookWeight" },
          { label: "实盘重量/g（已录）", value: function (row) { return row.actualWeight == null ? "" : row.actualWeight; } },
          { label: "重量差异/g（已录）", value: function (row) { return row.diffWeight == null ? "" : row.diffWeight; } }
        ];
      }
      ui.downloadCsv(r.no + "-" + state.view + "-" + today() + ".csv", columns, rows);
      ui.toast("已导出当前“" + ({ flow: "按流水", product: "按产品", warehouse: "按仓库", category: "按分类" })[state.view] + "”结果");
    }

    function editField(label, field, control, required, full) {
      return '<div class="stk-edit-field' + (full ? " full" : "") + '"><label>' + (required ? "<i>*</i>" : "") + esc(label) + "</label>" + control + "</div>";
    }

    function editorShell(draft, isNew) {
      var f = draft;
      var warehouseOptions = WAREHOUSES.concat(["全盘"]);
      if (f.warehouse && warehouseOptions.indexOf(f.warehouse) < 0) warehouseOptions.unshift(f.warehouse);
      return '<div class="stk-edit-tip">' + (isNew ? "新建空白盘点单：填写单据头后，可逐行添加流水或产品；不预置任何库存明细。" : "可维护单据头、账面快照与实盘数；差异随输入实时计算。") +
        " 账面数仅为本单演示快照，正式环境应由库存结存带入。保存仅写入当前浏览器，不调整库存。</div>" +
        '<div class="stk-edit-grid">' +
          editField("盘点单号", "no", '<input data-field="no" value="' + esc(f.no) + '" placeholder="请输入盘点单号">', true) +
          editField("盘点日期", "date", '<input type="date" data-field="date" value="' + esc(f.date) + '">', true) +
          editField("盘点仓库", "warehouse", '<select data-field="warehouse"><option value="">请选择仓库</option>' + options(warehouseOptions, f.warehouse, "") + "</select>", true) +
          editField("盘点类型", "type", '<select data-field="type">' + options(cfg.types, f.type, "请选择类型") + "</select>", true) +
          editField("盘点性质", "nature", '<select data-field="nature">' + options(cfg.natures, f.nature, "请选择性质") + "</select>", true) +
          (cfg.showShift ? editField("盘点班次", "shift", '<select data-field="shift">' + options(cfg.shifts, f.shift, "请选择班次") + "</select>", false) : "") +
          editField("盘点人员", "counters", '<input data-field="counters" value="' + esc(f.counters) + '" placeholder="多人可用顿号分隔">') +
          editField("备注说明", "remark", '<input data-field="remark" value="' + esc(f.remark) + '" placeholder="备注说明">', false, true) +
        "</div>" +
        '<div id="stk-edit-errors" class="stk-edit-errors" role="alert"></div>' +
        '<div class="stk-edit-detail-head"><h4>盘点明细</h4><span id="stk-edit-totals" class="stk-edit-totals"></span><span class="grow"></span>' +
          '<button type="button" class="btn" data-edit-action="add-line">+ 添加盘点行</button></div>' +
        '<div class="stk-edit-table-wrap"><table class="pc-table stk-table stk-edit-table"><thead><tr>' +
          '<th class="center">删除</th><th>仓库</th><th>流水号</th><th>产品编码 *</th><th>产品名称 *</th><th>规格信息</th><th>分类</th>' +
          '<th class="num">账面件数 *</th><th class="num">账面重量/g *</th><th class="num">实盘件数</th><th class="num">实盘重量/g</th>' +
          '<th class="num">数量差异</th><th class="num">重量差异/g</th><th>盘点人</th><th>盘点时间</th>' +
          "</tr></thead><tbody id=\"stk-edit-tbody\"></tbody></table></div>" +
        '<p class="stk-table-note">件数须为非负整数；重量须为非负数字。实盘可留空，留空不按 0 计算差异。点击“保存草稿”可暂存单据头，但已填写明细仍会校验。</p>';
    }

    function openEditor(existing) {
      var isNew = !existing;
      var draft = existing ? clone(existing) : {
        id: uid(cfg.kind),
        no: "",
        date: today(),
        type: cfg.defaultType,
        nature: "",
        shift: "",
        warehouse: "",
        counters: "",
        maker: "演示用户",
        remark: "",
        status: "草稿",
        lines: [],
        activity: []
      };
      if (!Array.isArray(draft.lines)) draft.lines = [];

      var mask = ui.modal({
        title: isNew ? "新增 / 编辑盘点单" : "编辑 / 录入实盘",
        wide: true,
        maskClose: false,
        body: editorShell(draft, isNew),
        footer: '<button type="button" class="btn" data-pc-close>取消</button>' +
          '<button type="button" class="btn" id="stk-save-draft">保存草稿</button>' +
          '<button type="button" class="btn primary" id="stk-save">确定</button>',
        onMount: function (m) {
          var dialog = m.querySelector(".pc-dialog");
          dialog.classList.add("stk-editor-dialog");
          var tbody = m.querySelector("#stk-edit-tbody");
          var errorBox = m.querySelector("#stk-edit-errors");

          function lineById(id) {
            return draft.lines.filter(function (l) { return l.id === id; })[0];
          }

          function updateTotals() {
            var total = summarize(draft.lines);
            m.querySelector("#stk-edit-totals").textContent =
              "共 " + total.total + " 行，已录 " + total.counted + " 行；数量差异 " + signed(total.diffQty) +
              " 件，重量差异 " + signed(total.diffWeight, true) + " g（仅已录行）";
          }

          function renderLines() {
            if (!draft.lines.length) {
              tbody.innerHTML = '<tr><td colspan="15"><div class="stk-empty">暂无明细，点击“+ 添加盘点行”开始录入。</div></td></tr>';
            } else {
              tbody.innerHTML = draft.lines.map(function (line) {
                var dq = difference(line.bookQty, line.actualQty);
                var dw = difference(line.bookWeight, line.actualWeight);
                function input(cell, value, extra, type) {
                  var numeric = type === "number";
                  return '<input data-line-id="' + esc(line.id) + '" data-cell="' + cell + '" type="' + (numeric ? "text" : (type || "text")) + '"' +
                    (numeric ? ' inputmode="decimal"' : "") + ' value="' + esc(value == null ? "" : value) + '" class="' + (extra || "") + '">';
                }
                return "<tr>" +
                  '<td class="center"><button type="button" class="stk-row-del" data-edit-action="remove-line" data-line-id="' + esc(line.id) + '" aria-label="删除该行">×</button></td>' +
                  '<td><select data-line-id="' + esc(line.id) + '" data-cell="warehouse">' + options(WAREHOUSES, line.warehouse, "") + "</select></td>" +
                  "<td>" + input("flow", line.flow, "stk-wide-input") + "</td>" +
                  "<td>" + input("code", line.code) + "</td><td>" + input("name", line.name, "stk-wide-input") + "</td>" +
                  "<td>" + input("spec", line.spec, "stk-spec-input") + "</td>" +
                  '<td><select data-line-id="' + esc(line.id) + '" data-cell="category">' + options(CATEGORIES, line.category, "未分类") + "</select></td>" +
                  "<td>" + input("bookQty", line.bookQty, "", "number") + "</td>" +
                  "<td>" + input("bookWeight", line.bookWeight, "", "number") + "</td>" +
                  "<td>" + input("actualQty", line.actualQty, "", "number") + "</td>" +
                  "<td>" + input("actualWeight", line.actualWeight, "", "number") + "</td>" +
                  '<td class="num stk-row-diff ' + diffClass(dq) + '" data-diff-qty="' + esc(line.id) + '">' + esc(signed(dq)) + "</td>" +
                  '<td class="num stk-row-diff ' + diffClass(dw) + '" data-diff-weight="' + esc(line.id) + '">' + esc(signed(dw, true)) + "</td>" +
                  "<td>" + input("counter", line.counter) + "</td><td>" + input("countedAt", line.countedAt, "stk-wide-input") + "</td>" +
                  "</tr>";
              }).join("");
            }
            updateTotals();
          }

          m.querySelectorAll("[data-field]").forEach(function (input) {
            input.addEventListener("input", function () {
              draft[input.getAttribute("data-field")] = input.value;
            });
            input.addEventListener("change", function () {
              draft[input.getAttribute("data-field")] = input.value;
            });
          });

          tbody.addEventListener("input", function (event) {
            var input = event.target.closest("[data-cell]");
            if (!input) return;
            var line = lineById(input.getAttribute("data-line-id"));
            if (!line) return;
            var cell = input.getAttribute("data-cell");
            line[cell] = input.value;
            if (cell === "bookQty" || cell === "actualQty" || cell === "bookWeight" || cell === "actualWeight") {
              var qtyCell = tbody.querySelector('[data-diff-qty="' + line.id + '"]');
              var weightCell = tbody.querySelector('[data-diff-weight="' + line.id + '"]');
              var dq = difference(line.bookQty, line.actualQty);
              var dw = difference(line.bookWeight, line.actualWeight);
              qtyCell.textContent = signed(dq);
              qtyCell.className = "num stk-row-diff " + diffClass(dq);
              weightCell.textContent = signed(dw, true);
              weightCell.className = "num stk-row-diff " + diffClass(dw);
              updateTotals();
            }
          });
          tbody.addEventListener("change", function (event) {
            var input = event.target.closest("[data-cell]");
            if (!input) return;
            var line = lineById(input.getAttribute("data-line-id"));
            if (line) line[input.getAttribute("data-cell")] = input.value;
          });
          tbody.addEventListener("click", function (event) {
            var button = event.target.closest('[data-edit-action="remove-line"]');
            if (!button) return;
            var id = button.getAttribute("data-line-id");
            draft.lines = draft.lines.filter(function (l) { return l.id !== id; });
            renderLines();
          });
          m.querySelector('[data-edit-action="add-line"]').onclick = function () {
            draft.lines.push(baseLine(draft.lines.length));
            renderLines();
            var inputs = tbody.querySelectorAll('input[data-cell="code"]');
            if (inputs.length) inputs[inputs.length - 1].focus();
          };

          function save(saveDraft) {
            m.querySelectorAll("[data-field]").forEach(function (input) {
              draft[input.getAttribute("data-field")] = input.value;
            });
            var errors = validateDraft(draft, !saveDraft, store.records(cfg.page), existing && existing.id);
            if (errors.length) {
              errorBox.innerHTML = "<b>请修正以下问题：</b><ul>" + errors.slice(0, 12).map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + "</ul>" +
                (errors.length > 12 ? "<div>其余 " + (errors.length - 12) + " 项请继续检查。</div>" : "");
              errorBox.classList.add("show");
              ui.toast("盘点单校验未通过，请检查输入", true);
              return;
            }
            errorBox.classList.remove("show");
            draft.no = String(draft.no).trim();
            draft.counters = String(draft.counters || "").trim();
            draft.remark = String(draft.remark || "").trim();
            draft.lines.forEach(function (line) {
              ["no", "flow", "code", "name", "spec", "counter", "countedAt", "remark"].forEach(function (field) {
                line[field] = String(line[field] == null ? "" : line[field]).trim();
              });
              line.bookQty = numeric(line.bookQty);
              line.bookWeight = numeric(line.bookWeight);
              line.actualQty = line.actualQty === "" ? "" : numeric(line.actualQty);
              line.actualWeight = line.actualWeight === "" ? "" : numeric(line.actualWeight);
              if ((line.actualQty !== "" || line.actualWeight !== "") && !line.countedAt) line.countedAt = now();
            });

            var wasNew = !existing;
            var from = existing ? existing.status : "无";
            if (saveDraft) draft.status = "草稿";
            else if (!existing || draft.status === "草稿") draft.status = "盘点中";
            if (!wasNew) {
              activity(draft, saveDraft ? "保存草稿" : "保存盘点", from, draft.status,
                "明细 " + draft.lines.length + " 行；实盘数与差异仅保存在本原型");
            }
            var result = store.saveRecord(cfg.page, draft);
            if (!result.ok) { ui.toast(result.message, true); return; }
            state.selectedId = result.record.id;
            if (wasNew) {
              state.filters = { keyword: "", from: "", to: "", type: "", warehouse: "", nature: "", status: "", audit: "" };
              state.page = 1;
              renderShell();
              bindFilterForm();
            }
            ui.closeModal();
            ui.toast(saveDraft ? "草稿已保存" : "盘点单已保存；未调整库存");
            renderAll();
          }

          m.querySelector("#stk-save-draft").onclick = function () { save(true); };
          m.querySelector("#stk-save").onclick = function () { save(false); };
          renderLines();
        }
      });
      return mask;
    }

    function bindFilterForm() {
      var form = app.querySelector("#stk-filter-form");
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var data = new FormData(form);
        Object.keys(state.filters).forEach(function (key) {
          state.filters[key] = String(data.get(key) || "").trim();
        });
        if (state.filters.from && state.filters.to && state.filters.from > state.filters.to) {
          ui.toast("开始日期不能晚于结束日期", true);
          return;
        }
        state.page = 1;
        state.selectedId = null;
        state.detailTab = "lines";
        renderAll();
      });
    }

    app.addEventListener("click", function (event) {
      var target = event.target.closest("[data-action]");
      if (!target || !app.contains(target)) return;
      var action = target.getAttribute("data-action");
      if (action === "select") {
        state.selectedId = target.getAttribute("data-id");
        state.view = "flow";
        state.flowFilter = null;
        state.detailTab = "lines";
        renderAll();
        return;
      }
      if (action === "reset") {
        state.filters = { keyword: "", from: "", to: "", type: "", warehouse: "", nature: "", status: "", audit: "" };
        state.page = 1;
        state.selectedId = null;
        renderShell();
        bindFilterForm();
        renderAll();
        return;
      }
      if (action === "new") { openEditor(null); return; }
      if (action === "edit") {
        var rec = selectedRecord();
        if (rec && rec.audit === "待审核" && rec.status !== "已完成") openEditor(rec);
        else if (rec && rec.audit === "不通过") ui.toast("审核不通过的盘点单不能编辑，请先重新审核", true);
        else if (rec && rec.audit === "已审核") ui.toast("已审核单据请先取消审核", true);
        else if (rec && rec.status === "已完成") ui.toast("已完成单据请先复盘，再编辑实盘", true);
        return;
      }
      if (action === "complete" || action === "replay") { saveStatus(action); return; }
      if (action === "delete") { deleteSelected(); return; }
      if (action === "audit") { auditSelected(); return; }
      if (action === "cancel-audit") { cancelAudit(); return; }
      if (action === "view") {
        state.view = target.getAttribute("data-view");
        if (state.view !== "flow") state.flowFilter = null;
        renderDetail();
        return;
      }
      if (action === "detail-tab") { state.detailTab = target.getAttribute("data-tab"); renderDetail(); return; }
      if (action === "line-detail") { lineDetail(target.getAttribute("data-line")); return; }
      if (action === "show-flow") {
        state.flowFilter = { view: target.getAttribute("data-view"), key: target.getAttribute("data-key") };
        state.view = "flow";
        renderDetail();
        return;
      }
      if (action === "clear-flow-filter") { state.flowFilter = null; renderDetail(); return; }
      if (action === "preview") { preview(); return; }
      if (action === "export-list") { listExport(); return; }
      if (action === "export-detail") { detailExport(); return; }
    });

    app.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" || !event.target.matches(".pc-record")) return;
      event.preventDefault();
      state.selectedId = event.target.getAttribute("data-id");
      renderAll();
    });

    renderShell();
    bindFilterForm();
    renderAll();

    var api = {
      config: cfg,
      state: state,
      getRecords: getRecords,
      selectedRecord: selectedRecord,
      filteredRecords: filteredRecords,
      refresh: renderAll,
      openEditor: openEditor,
      pure: {
        difference: difference,
        summarize: summarize,
        aggregate: aggregate,
        validateDraft: function (draft, submit, records, currentId) {
          return validateDraft(draft, submit, records || [], currentId);
        },
        numeric: numeric,
        seedRecords: function () { return seedRecords(cfg); }
      }
    };
    root.StocktakePages = api;
    app.setAttribute("data-stocktake-ready", cfg.kind);
    return api;
  }

  root.StocktakePages = {
    init: init,
    CONFIG: CONFIG,
    pure: {
      difference: difference,
      summarize: summarize,
      aggregate: aggregate,
      validateDraft: validateDraft,
      numeric: numeric,
      seedRecords: function (kind) { return seedRecords(CONFIG[kind]); }
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
