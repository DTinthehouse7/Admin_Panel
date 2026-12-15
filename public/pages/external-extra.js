(function () {
  "use strict";

  var UI = window.ProtoUI;
  var pageKind = document.body.getAttribute("data-external-page");
  if (!pageKind || !UI) return;

  /* 数据仅取自参考稿可见示例及为分页复制的演示行，不代表真实业务。 */
  var SPEC = "长:20.47 宽:9.67 高:8.56 孔径:2.40";
  var PRE_BASE = [
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "来料加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "委托加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "委托加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "委托加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "委托加工", lockPrice: "/", unit: "件", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "成品销售", lockPrice: 600, unit: "克", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "成品销售", lockPrice: 600, unit: "克", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" },
    { party: "盛世金", deliveryNo: "JH20241112001", orderNo: "PF20241112001", code: "270024", name: "单钱币金貔貅", spec: SPEC, qty: 10, gold: 10.0, cooperation: "成品销售", lockPrice: 600, unit: "克", laborPrice: 10, laborAmount: 100, deliverer: "王晓飞", phone: "137656323656", deliveryTime: "2024-08-09 12:00", plate: "粤K2X078" }
  ];

  var SELF_BASE = PRE_BASE.map(function (r) {
    return {
      customer: "周大福", orderNo: "JH20241112001", orderTime: "2024-12-11",
      code: r.code, name: r.name, spec: r.spec, qty: r.qty, gold: r.gold,
      cooperation: r.cooperation, issueMode: "一子单多件制", expectedDate: "2024-12-25",
      laborPrice: r.laborPrice, laborAmount: r.laborAmount
    };
  });

  function expandRows(base, kind, selfOrder) {
    var partyNames = ["盛世金", "宝缘珠宝文化", "深圳市顺誉珠宝有限公司"];
    var customerNames = ["周大福", "老凤祥", "英皇珠宝"];
    var dates = ["2024-08-09", "2024-08-12", "2024-08-15"];
    var orderDates = ["2024-12-11", "2024-12-13", "2024-12-16"];
    var rows = [];
    for (var i = 0; i < 45; i++) {
      var r = Object.assign({}, base[i % base.length]);
      var group = Math.floor(i / 15);
      r.id = kind + "-" + (i + 1);
      r.dispatch = kind.indexOf("process") >= 0 ? "工序订单" : "成品订单";
      if (i >= 15) {
        if (selfOrder) {
          r.customer = customerNames[group];
          r.orderTime = orderDates[group];
          r.orderNo = "JH202412" + String(110000 + i);
        } else {
          r.party = partyNames[group];
          r.deliveryTime = dates[group] + " 12:00";
          r.orderNo = "PF202408" + String(110000 + i);
        }
      }
      if (kind === "pre-process" || kind === "self-process") r.processName = "";
      rows.push(r);
    }
    return rows;
  }

  var DATA = {
    "pre-product": expandRows(PRE_BASE, "pre-product", false),
    "pre-process": expandRows(PRE_BASE, "pre-process", false),
    "self-product": expandRows(SELF_BASE, "self-product", true),
    "self-process": expandRows(PRE_BASE, "self-process", false)
  };

  var PARTY_OPTIONS = {
    processor: ["盛世金", "宝缘珠宝文化", "深圳市顺誉珠宝有限公司"],
    customer: ["周大福", "老凤祥", "英皇珠宝"]
  };

  var PRE_COMMON = [
    { key: "party", label: "加工商名称", width: 150 },
    { key: "deliveryNo", label: "送货单号", width: 150 },
    { key: "orderNo", label: "订单编号", width: 150 },
    { key: "processName", label: "工序名称", width: 100, onlyProcess: true },
    { key: "code", label: "产品编码", width: 100 },
    { key: "name", label: "产品名称", width: 150 },
    { key: "spec", label: "规格信息", width: 250, spec: true },
    { key: "qty", label: "送货数量", width: 90, numeric: true, integer: true, total: "int" },
    { key: "gold", label: "送货金重/克", width: 115, numeric: true, total: "weight" },
    { key: "cooperation", label: "合作方式", width: 100 },
    { key: "lockPrice", label: "锁金价", width: 100, money: true },
    { key: "unit", label: "计价单位", width: 90 },
    { key: "laborPrice", label: "工费单价/元", width: 110, money: true },
    { key: "laborAmount", label: "工费金额/元", width: 115, money: true, total: "money" },
    { key: "deliverer", label: "送货人", width: 90 },
    { key: "phone", label: "联系电话", width: 130 },
    { key: "deliveryTime", label: "送货时间", width: 140 },
    { key: "plate", label: "车牌号", width: 105 }
  ];

  var SELF_PRODUCT = [
    { key: "customer", label: "客户名称", width: 130 },
    { key: "orderNo", label: "订单编号", width: 150 },
    { key: "orderTime", label: "订单时间", width: 110 },
    { key: "code", label: "产品编码", width: 100 },
    { key: "name", label: "产品名称", width: 150 },
    { key: "spec", label: "规格信息", width: 250, spec: true },
    { key: "qty", label: "订单件数", width: 90, numeric: true, integer: true, total: "int" },
    { key: "gold", label: "金重/克", width: 100, numeric: true, total: "weight" },
    { key: "cooperation", label: "合作方式", width: 100 },
    { key: "issueMode", label: "发单形式", width: 120 },
    { key: "expectedDate", label: "预计交货日期", width: 120 },
    { key: "laborPrice", label: "工费单价/元", width: 110, money: true },
    { key: "laborAmount", label: "工费金额/元", width: 115, money: true, total: "money" }
  ];

  var state = {
    mode: "product",
    page: 1,
    pageSize: 20,
    filtered: [],
    selected: {}
  };

  var el = {
    form: document.getElementById("external-filter-form"),
    party: document.getElementById("f-party"),
    partyLabel: document.getElementById("external-party-label"),
    product: document.getElementById("f-product"),
    start: document.getElementById("f-start"),
    end: document.getElementById("f-end"),
    dateLabel: document.getElementById("external-date-label"),
    orderNo: document.getElementById("f-order-no"),
    dispatch: document.getElementById("f-dispatch"),
    cooperation: document.getElementById("f-cooperation"),
    advanced: document.getElementById("external-advanced"),
    btnAdvanced: document.getElementById("btn-advanced"),
    btnCombo: document.getElementById("btn-combo"),
    total: document.getElementById("external-total"),
    selected: document.getElementById("external-selected"),
    clear: document.getElementById("btn-clear-selection"),
    head: document.getElementById("external-grid-head"),
    body: document.getElementById("external-grid-body"),
    foot: document.getElementById("external-grid-foot"),
    grid: document.getElementById("external-grid"),
    pager: document.getElementById("external-pager"),
    exportToggle: document.getElementById("btn-export-toggle"),
    exportMenu: document.getElementById("export-menu")
  };

  function modeKey() {
    return pageKind + "-" + state.mode;
  }

  function isSelfProcess() {
    return pageKind === "self" && state.mode === "process";
  }

  function currentRows() {
    return DATA[modeKey()];
  }

  function columns() {
    if (pageKind === "self" && state.mode === "product") return SELF_PRODUCT.slice();
    return PRE_COMMON.filter(function (c) {
      return state.mode === "process" || !c.onlyProcess;
    });
  }

  function partyKey() {
    return pageKind === "self" && state.mode === "product" ? "customer" : "party";
  }

  function dateKey() {
    return pageKind === "self" && state.mode === "product" ? "orderTime" : "deliveryTime";
  }

  function dateLabel() {
    return pageKind === "self" && state.mode === "product" ? "订单时间" : "送货时间";
  }

  function pageTitle() {
    if (pageKind === "pre") return state.mode === "product" ? "成品预交货" : "工序预交货";
    return state.mode === "product" ? "客户自助下单（成品）" : "客户自助下单（工序）";
  }

  function esc(value) {
    return UI.esc(value);
  }

  function display(row, col) {
    var value = row[col.key];
    if (value == null || value === "") return "—";
    if (col.money) {
      if (value === "—" || value === "/") return String(value);
      return "¥" + Number(value).toFixed(2);
    }
    if (col.integer) return String(Math.round(Number(value)));
    if (col.numeric) return Number(value).toFixed(2);
    return String(value);
  }

  function exportValue(row, col) {
    var value = row[col.key];
    if (value == null || value === "") return "";
    if (col.money && value !== "—" && value !== "/") return Number(value).toFixed(2);
    return value;
  }

  function setPartyOptions(kind) {
    var options = PARTY_OPTIONS[kind];
    el.party.innerHTML = '<option value="">全部</option>' + options.map(function (name) {
      return '<option value="' + esc(name) + '">' + esc(name) + "</option>";
    }).join("");
  }

  function syncModeControls() {
    var customerView = pageKind === "self" && state.mode === "product";
    el.partyLabel.textContent = customerView ? "客户名称" : "加工商";
    el.dateLabel.textContent = dateLabel();
    setPartyOptions(customerView ? "customer" : "processor");

    var note = document.getElementById("external-mode-note");
    if (isSelfProcess()) {
      if (!note) {
        note = document.createElement("span");
        note.id = "external-mode-note";
        note.className = "external-mode-note";
        note.textContent = "待确认：原稿工序视图为加工商送货口径";
        document.querySelector(".external-table-toolbar").appendChild(note);
      }
      note.hidden = false;
    } else if (note) {
      note.hidden = true;
    }
  }

  function readFilters() {
    return {
      party: el.party.value.trim(),
      product: el.product.value.trim().toLowerCase(),
      start: el.start.value,
      end: el.end.value,
      orderNo: el.orderNo.value.trim().toLowerCase(),
      dispatch: el.dispatch.value,
      cooperation: el.cooperation.value
    };
  }

  function filterRows(filters) {
    var pk = partyKey();
    var dk = dateKey();
    return currentRows().filter(function (row) {
      if (filters.party && row[pk] !== filters.party) return false;
      if (filters.orderNo && String(row.orderNo).toLowerCase().indexOf(filters.orderNo) < 0) return false;
      if (filters.dispatch && row.dispatch !== filters.dispatch) return false;
      if (filters.cooperation && row.cooperation !== filters.cooperation) return false;
      if (filters.product) {
        var haystack = [row.code, row.name, row.spec].join(" ").toLowerCase();
        if (haystack.indexOf(filters.product) < 0) return false;
      }
      var day = String(row[dk] || "").slice(0, 10);
      if (filters.start && day < filters.start) return false;
      if (filters.end && day > filters.end) return false;
      return true;
    });
  }

  function updateSelectedCount() {
    var count = Object.keys(state.selected).length;
    el.selected.textContent = "已选 " + count + " 条";
    el.clear.disabled = count === 0;
  }

  function renderHead(cols) {
    var totalWidth = 46 + 56 + cols.reduce(function (sum, c) { return sum + c.width; }, 0) + 72;
    el.grid.style.minWidth = totalWidth + "px";
    el.head.innerHTML = "<tr>" +
      '<th class="external-check-col"><input id="external-check-all" type="checkbox" aria-label="选择当前页"></th>' +
      '<th class="external-index-col">序号</th>' +
      cols.map(function (c) {
        return '<th style="min-width:' + c.width + 'px">' + esc(c.label) + "</th>";
      }).join("") +
      '<th class="external-action-col">操作</th>' +
      "</tr>";
    var all = document.getElementById("external-check-all");
    var pageRows = currentPageRows();
    var checked = pageRows.filter(function (r) { return state.selected[r.id]; }).length;
    all.checked = pageRows.length > 0 && checked === pageRows.length;
    all.indeterminate = checked > 0 && checked < pageRows.length;
    all.onchange = function () {
      pageRows.forEach(function (r) {
        if (all.checked) state.selected[r.id] = true;
        else delete state.selected[r.id];
      });
      renderBody(cols);
      updateSelectedCount();
    };
  }

  function currentPageRows() {
    var start = (state.page - 1) * state.pageSize;
    return state.filtered.slice(start, start + state.pageSize);
  }

  function renderBody(cols) {
    var rows = currentPageRows();
    var start = (state.page - 1) * state.pageSize;
    if (!rows.length) {
      el.body.innerHTML = '<tr><td colspan="' + (cols.length + 3) + '"><div class="empty">暂无符合条件的数据</div></td></tr>';
      return;
    }
    el.body.innerHTML = rows.map(function (row, i) {
      var cells = cols.map(function (c) {
        var content;
        if (c.key === "orderNo") {
          content = '<button type="button" class="link external-order-link" data-detail="' + esc(row.id) + '">' + esc(display(row, c)) + "</button>";
        } else if (c.spec) {
          content = '<span class="external-spec">' + esc(display(row, c)) + "</span>";
        } else {
          content = esc(display(row, c));
        }
        var cls = (c.numeric || c.money ? " num" : "") + (c.spec ? " spec-cell" : "");
        return '<td class="' + cls.trim() + '">' + content + "</td>";
      }).join("");
      return '<tr data-row-id="' + esc(row.id) + '">' +
        '<td class="external-check-col"><input type="checkbox" data-select-row="' + esc(row.id) + '" aria-label="选择第' + (start + i + 1) + '行"' + (state.selected[row.id] ? " checked" : "") + "></td>" +
        '<td class="external-index-col">' + (start + i + 1) + "</td>" + cells +
        '<td class="external-action-col"><button type="button" class="link" data-detail="' + esc(row.id) + '">详情</button></td>' +
        "</tr>";
    }).join("");
  }

  function sum(rows, key) {
    return rows.reduce(function (total, row) {
      return total + Number(row[key] || 0);
    }, 0);
  }

  function totalText(rows, type, key) {
    if (type === "int") return String(sum(rows, key));
    if (type === "weight") return sum(rows, key).toFixed(2);
    if (type === "money") return "¥" + sum(rows, key).toFixed(2);
    return "";
  }

  function renderFoot(cols) {
    var rows = currentPageRows();
    if (!rows.length) { el.foot.innerHTML = ""; return; }
    var qtyIndex = cols.findIndex(function (c) { return c.key === "qty"; });
    var html = '<tr><td colspan="' + (2 + qtyIndex) + '">当前页合计（' + rows.length + " 条）</td>";
    for (var i = qtyIndex; i < cols.length; i++) {
      var c = cols[i];
      var value = c.total ? totalText(rows, c.total, c.key) : "";
      html += '<td class="' + (c.numeric || c.money ? "num" : "") + '">' + esc(value) + "</td>";
    }
    html += "<td></td></tr>";
    el.foot.innerHTML = html;
  }

  function pageNumbers(totalPages) {
    var pages = [];
    var from = Math.max(1, state.page - 2);
    var to = Math.min(totalPages, from + 4);
    from = Math.max(1, to - 4);
    if (from > 1) pages.push(1);
    if (from > 2) pages.push("…");
    for (var i = from; i <= to; i++) pages.push(i);
    if (to < totalPages - 1) pages.push("…");
    if (to < totalPages) pages.push(totalPages);
    return pages;
  }

  function renderPager() {
    var totalPages = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    var nums = pageNumbers(totalPages);
    el.pager.innerHTML = '<span>共 ' + state.filtered.length + " 条</span>" +
      '<button type="button" data-page="' + (state.page - 1) + '"' + (state.page <= 1 ? " disabled" : "") + ">‹</button>" +
      nums.map(function (p) {
        if (p === "…") return '<span class="external-page-ellipsis">…</span>';
        return '<button type="button" data-page="' + p + '" class="' + (p === state.page ? "on" : "") + '">' + p + "</button>";
      }).join("") +
      '<button type="button" data-page="' + (state.page + 1) + '"' + (state.page >= totalPages ? " disabled" : "") + ">›</button>" +
      '<span>' + state.page + " / " + totalPages + " 页</span>" +
      '<span>跳至</span><input id="external-goto-page" value="' + state.page + '" aria-label="跳转页码"><span>页</span>' +
      '<button type="button" id="external-goto">确定</button>' +
      '<select id="external-page-size" aria-label="每页条数">' + [20, 50, 100, 200].map(function (n) {
        return '<option value="' + n + '"' + (n === state.pageSize ? " selected" : "") + ">" + n + "条/页</option>";
      }).join("") + "</select>";

    el.pager.querySelectorAll("button[data-page]").forEach(function (btn) {
      btn.onclick = function () {
        var page = Number(btn.getAttribute("data-page"));
        if (page >= 1 && page <= totalPages) { state.page = page; render(); }
      };
    });
    var gotoInput = document.getElementById("external-goto-page");
    function gotoPage() {
      var page = Math.round(Number(gotoInput.value));
      if (page >= 1 && page <= totalPages) { state.page = page; render(); }
      else gotoInput.value = state.page;
    }
    document.getElementById("external-goto").onclick = gotoPage;
    gotoInput.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); gotoPage(); } };
    document.getElementById("external-page-size").onchange = function (e) {
      state.pageSize = Number(e.target.value);
      state.page = 1;
      render();
    };
  }

  function render() {
    var cols = columns();
    var start = (state.page - 1) * state.pageSize;
    var end = Math.min(start + state.pageSize, state.filtered.length);
    el.total.textContent = "共 " + state.filtered.length + " 条数据，当前 " +
      (state.filtered.length ? start + 1 + "-" + end : "0 条");
    renderHead(cols);
    renderBody(cols);
    renderFoot(cols);
    renderPager();
    updateSelectedCount();
  }

  function applyFilters(options) {
    options = options || {};
    var f = readFilters();
    if (f.start && f.end && f.start > f.end) {
      UI.toast("开始日期不能晚于结束日期", true);
      return false;
    }
    state.filtered = filterRows(f);
    state.page = 1;
    if (options.clearSelection !== false) state.selected = {};
    render();
    if (options.announce) UI.toast("查询完成，共 " + state.filtered.length + " 条");
    return true;
  }

  function findRow(id) {
    return currentRows().filter(function (r) { return r.id === id; })[0];
  }

  function exportColumns(cols) {
    return cols.map(function (c) {
      return { label: c.label, key: c.key, value: function (row) { return exportValue(row, c); } };
    });
  }

  function exportRows(rows, cols, scope) {
    if (!rows.length) { UI.toast("没有可导出的数据", true); return; }
    var filename = pageTitle() + "_" + scope + ".csv";
    UI.downloadCsv(filename, exportColumns(cols), rows);
    UI.toast("已导出 " + rows.length + " 条（CSV，可用 Excel 打开）");
  }

  function detailFields(fields) {
    return '<div class="pc-info-grid external-detail-grid">' + fields.map(function (label) {
      return '<div class="pc-info-item"><label>' + esc(label) + '</label><b class="external-pending-value">待关联</b></div>';
    }).join("") + "</div>";
  }

  function detailEmpty(key, text) {
    var columns = DETAIL_BATCH_COLUMNS[key];
    return '<div class="pc-table-wrap external-detail-table-wrap"><table class="pc-table external-detail-table">' +
      "<thead><tr>" + ["序号"].concat(columns).map(function (label) {
        return "<th>" + esc(label) + "</th>";
      }).join("") + "</tr></thead><tbody><tr><td colspan=\"" + (columns.length + 1) +
      '\"><div class="empty external-batch-empty">' + esc(text) + "</div></td></tr></tbody></table></div>";
  }

  var DETAIL_BATCH_COLUMNS = {
    receive: ["收货流水", "收货时间", "产品编码", "产品名称", "规格信息", "收货数量/单位", "收货净重/克", "毛重/克", "总重/克", "是否合格", "不合格原因", "备注", "摆盘图片", "录制视频", "称重方式"],
    stock: ["流水号", "收货时间", "产品编码", "产品名称", "规格信息", "数量", "净重/克", "毛重/克", "总重/克", "批次序号", "备注"]
  };

  function openDetail(id) {
    var row = findRow(id);
    if (!row) return;
    var cols = columns();
    var info = cols.map(function (c) {
      return '<div class="pc-info-item' + (c.spec ? " external-detail-spec" : "") + '"><label>' + esc(c.label) +
        '</label><b>' + esc(display(row, c)) + "</b></div>";
    }).join("");
    UI.modal({
      title: pageTitle() + " · 详情",
      wide: true,
      body: '<div class="external-detail-summary"><span>' + esc(row.orderNo) + "</span><span>" +
        esc(row.code + " / " + row.name) + "</span></div>" +
        '<div class="pc-sec external-detail-sec">订单 / 产品信息</div>' +
        '<div class="pc-info-grid external-detail-grid">' + info + "</div>" +
        '<div class="external-detail-tabs" role="tablist" aria-label="详情类型">' +
        '<button type="button" class="on" data-detail-tab="receive" role="tab" aria-selected="true">收货详情</button>' +
        '<button type="button" data-detail-tab="stock" role="tab" aria-selected="false">入库详情</button></div>' +
        '<section data-detail-pane="receive">' +
        '<div class="pc-sec external-detail-sec">基础信息</div>' +
        detailFields(["批次号", "收货流水", "收货对象", "公司名称", "交收人员", "制单人", "制单时间", "关联单号"]) +
        '<div class="pc-sec external-detail-sec">批次明细</div>' +
        detailEmpty("receive", "当前示例行未关联收货批次；不展示参考稿中的其他订单示例流水") +
        "</section>" +
        '<section data-detail-pane="stock" hidden>' +
        '<div class="pc-sec external-detail-sec">基础信息</div>' +
        detailFields(["出库流水", "入库时间", "入库人", "入库数量", "入库重量", "交收人", "交收人部门"]) +
        '<div class="pc-sec external-detail-sec">批次明细</div>' +
        detailEmpty("stock", "当前示例行未关联入库流水；出库与入库的关联规则待确认") +
        "</section>",
      footer: '<button type="button" class="btn" data-pc-close>关闭</button>' +
        '<button type="button" class="btn primary" id="external-detail-export">导出本条</button>',
      onMount: function (mask) {
        mask.querySelectorAll("[data-detail-tab]").forEach(function (tab) {
          tab.onclick = function () {
            var key = tab.getAttribute("data-detail-tab");
            mask.querySelectorAll("[data-detail-tab]").forEach(function (t) {
              var on = t === tab;
              t.classList.toggle("on", on);
              t.setAttribute("aria-selected", String(on));
            });
            mask.querySelectorAll("[data-detail-pane]").forEach(function (pane) {
              pane.hidden = pane.getAttribute("data-detail-pane") !== key;
            });
          };
        });
        document.getElementById("external-detail-export").onclick = function () {
          exportRows([row], cols, "单条详情");
        };
      }
    });
  }

  function toggleAdvanced(force) {
    var open = typeof force === "boolean" ? force : el.advanced.hidden;
    el.advanced.hidden = !open;
    el.btnAdvanced.setAttribute("aria-expanded", String(open));
    el.btnCombo.setAttribute("aria-expanded", String(open));
    el.btnAdvanced.textContent = open ? "高级搜索⌃" : "高级搜索⌄";
    if (open) setTimeout(function () { el.orderNo.focus(); }, 0);
  }

  function closeExportMenu() {
    el.exportMenu.hidden = true;
    el.exportToggle.setAttribute("aria-expanded", "false");
  }

  function switchMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;
    state.page = 1;
    state.selected = {};
    el.party.value = "";
    el.start.value = "";
    el.end.value = "";
    el.dispatch.value = "";
    document.querySelectorAll(".external-tab[data-mode]").forEach(function (tab) {
      var on = tab.getAttribute("data-mode") === mode;
      tab.classList.toggle("on", on);
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    syncModeControls();
    applyFilters();
  }

  el.form.addEventListener("submit", function (e) {
    e.preventDefault();
    applyFilters({ announce: true });
  });

  document.getElementById("btn-reset").onclick = function () {
    el.form.reset();
    toggleAdvanced(false);
    applyFilters();
    UI.toast("已重置查询条件");
  };

  el.btnAdvanced.onclick = function () { toggleAdvanced(); };
  el.btnCombo.onclick = function () { toggleAdvanced(); };

  document.querySelectorAll(".external-tab[data-mode]").forEach(function (tab) {
    tab.onclick = function () { switchMode(tab.getAttribute("data-mode")); };
    tab.onkeydown = function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      var next = state.mode === "product" ? "process" : "product";
      switchMode(next);
      document.querySelector('.external-tab[data-mode="' + next + '"]').focus();
    };
  });

  el.body.addEventListener("click", function (e) {
    var detail = e.target.closest("[data-detail]");
    if (detail) { openDetail(detail.getAttribute("data-detail")); return; }
    var check = e.target.closest("[data-select-row]");
    if (!check) return;
    var id = check.getAttribute("data-select-row");
    if (check.checked) state.selected[id] = true;
    else delete state.selected[id];
    updateSelectedCount();
    var all = document.getElementById("external-check-all");
    var rows = currentPageRows();
    var count = rows.filter(function (r) { return state.selected[r.id]; }).length;
    all.checked = count === rows.length;
    all.indeterminate = count > 0 && count < rows.length;
  });

  el.clear.onclick = function () {
    state.selected = {};
    renderBody(columns());
    var all = document.getElementById("external-check-all");
    if (all) { all.checked = false; all.indeterminate = false; }
    updateSelectedCount();
  };

  el.exportToggle.onclick = function (e) {
    e.stopPropagation();
    var open = el.exportMenu.hidden;
    el.exportMenu.hidden = !open;
    el.exportToggle.setAttribute("aria-expanded", String(open));
  };

  document.getElementById("btn-export-condition").onclick = function () {
    exportRows(state.filtered, columns(), "当前条件");
  };

  el.exportMenu.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-export]");
    if (!btn) return;
    closeExportMenu();
    if (btn.getAttribute("data-export") === "condition") {
      exportRows(state.filtered, columns(), "当前条件");
    } else {
      var selectedRows = currentRows().filter(function (r) { return state.selected[r.id]; });
      exportRows(selectedRows, columns(), "勾选记录");
    }
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".external-export")) closeExportMenu();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeExportMenu();
  });

  var style = document.createElement("style");
  style.textContent = [
    ".external-page{padding:0 16px 18px}",
    ".external-page-head{display:flex;align-items:center;justify-content:space-between;padding:16px 2px 4px}",
    ".external-page-head h1{margin:2px 0 0;color:#20324a;font-size:20px;line-height:1.35;font-weight:650}",
    ".external-eyebrow{color:#8793a4;font-size:11px;letter-spacing:.04em}",
    ".external-readonly{display:flex;align-items:center;gap:7px;padding:6px 11px;border:1px solid #dce6ef;border-radius:20px;background:rgba(255,255,255,.75);color:#617187;font-size:12px}",
    ".external-dot{width:7px;height:7px;border-radius:50%;background:#2f76cc;box-shadow:0 0 0 3px #e7f0fb}",
    ".external-filter-card{margin:12px 0 10px;padding:13px 14px}",
    ".external-filter-actions{margin-left:auto}",
    ".external-filter-actions .btn{white-space:nowrap}",
    ".external-date-field{gap:7px}",
    ".external-date-field input{min-width:132px}",
    ".date-separator{color:#8a96a8}",
    ".external-advanced[hidden]{display:none}",
    ".external-advanced{display:flex;flex-wrap:wrap;gap:12px 22px;margin-top:13px;padding-top:13px;border-top:1px dashed #e2e8f0}",
    ".external-advanced .field>span{min-width:62px;text-align:right}",
    ".external-advanced-toggle{white-space:nowrap;font-size:12px}",
    ".external-export{position:relative;display:flex}",
    ".external-export-arrow{min-width:28px;padding:0 7px;border-left:0}",
    ".external-export-menu{position:absolute;right:0;top:32px;z-index:30;width:170px;padding:5px;border:1px solid #dce3ec;border-radius:3px;background:#fff;box-shadow:0 8px 24px rgba(30,45,65,.14)}",
    ".external-export-menu[hidden]{display:none}",
    ".external-export-menu button{display:block;width:100%;height:32px;padding:0 10px;border:0;border-radius:2px;background:#fff;text-align:left;color:#415066;font:inherit;cursor:pointer}",
    ".external-export-menu button:hover{background:#eef5fd;color:#2f76cc}",
    ".external-table-card{padding:0;overflow:visible}",
    ".external-table-toolbar{display:flex;align-items:center;gap:16px;min-height:53px;padding:8px 12px;border-bottom:1px solid #e8edf3}",
    ".external-tabs{display:inline-flex;flex:none;border:1px solid #cfe0f3;border-radius:3px;overflow:hidden}",
    ".external-tab{height:32px;padding:0 17px;border:0;border-right:1px solid #cfe0f3;background:#fff;color:#2f76cc;font:inherit;cursor:pointer}",
    ".external-tab:last-child{border-right:0}",
    ".external-tab.on{background:#2f76cc;color:#fff}",
    ".external-selection{display:flex;align-items:center;gap:12px;color:#6d7a8c;font-size:12px}",
    ".external-selected{color:#2f76cc}",
    "#btn-clear-selection{border:0;background:none;padding:0;font-size:12px}",
    "#btn-clear-selection:disabled{color:#aab2bd;cursor:default;pointer-events:none}",
    ".external-mode-note{padding:3px 8px;border-radius:2px;background:#fff7e8;color:#a36a13;font-size:11px}",
    ".external-table-wrap{max-height:calc(100vh - 300px);min-height:280px;border:0}",
    ".external-table{border-collapse:separate;border-spacing:0;table-layout:auto}",
    ".external-table th{height:39px;background:#eaf3f8;color:#40546a;border-bottom:1px solid #d9e4ec;white-space:nowrap}",
    ".external-table td{height:40px;border-bottom:1px solid #edf1f5;background:#fff}",
    ".external-table tbody tr:hover td{background:#f5faff}",
    ".external-table .num{text-align:right;font-variant-numeric:tabular-nums}",
    ".external-table .external-check-col{width:42px;min-width:42px!important;padding:0 6px;text-align:center}",
    ".external-table .external-index-col{width:54px;min-width:54px!important;text-align:center;color:#6e7c8e}",
    ".external-table .external-action-col{width:66px;min-width:66px!important;padding:0 8px;text-align:center;position:sticky;right:0;z-index:2;border-left:1px solid #edf1f5;box-shadow:-4px 0 8px rgba(35,55,80,.035)}",
    ".external-table th.external-action-col{z-index:4;background:#eaf3f8}",
    ".external-table tbody tr:hover td.external-action-col{background:#f5faff}",
    ".external-table input[type=checkbox]{width:14px;height:14px;min-width:0;padding:0;vertical-align:middle}",
    ".external-order-link{padding:0;border:0;background:transparent;font:inherit;font-weight:500;white-space:nowrap}",
    ".external-action-col .link{padding:0;border:0;background:transparent;font:inherit}",
    ".external-spec{display:inline-block;padding:2px 7px;border:1px solid #ead899;border-radius:3px;color:#7c6a2d;background:#fffdf5;white-space:nowrap}",
    ".external-table tfoot td{height:38px;background:#eef9df;color:#376331;font-weight:600;border-top:1px solid #dcebc9;border-bottom:0;white-space:nowrap}",
    ".external-table tfoot td.num{text-align:right}",
    ".external-table tfoot td:first-child{padding-left:14px}",
    ".external-pager{min-height:48px}",
    ".external-pager button.on{background:#2f76cc;border-color:#2f76cc;color:#fff}",
    ".external-pager input{width:48px;min-width:0;text-align:center}",
    ".external-pager select{min-width:94px}",
    ".external-page-ellipsis{color:#8a96a8}",
    ".external-footnote{margin:10px 2px 0;color:#8a96a8;font-size:11px;line-height:1.7}",
    ".external-detail-summary{display:flex;flex-wrap:wrap;gap:8px 18px;margin:-2px 0 18px;padding:10px 12px;background:#f4f8fc;border:1px solid #e4edf5;color:#52657b;border-radius:3px}",
    ".external-detail-summary span:first-child{color:#2f76cc;font-weight:600}",
    ".external-detail-tabs{display:flex;gap:4px;margin:0 0 16px;border-bottom:1px solid #e2e9f1}",
    ".external-detail-tabs button{height:34px;padding:0 18px;border:0;border-bottom:2px solid transparent;background:transparent;color:#64748b;font:inherit;cursor:pointer}",
    ".external-detail-tabs button.on{border-bottom-color:#2f76cc;color:#2f76cc;font-weight:600}",
    ".external-pending-value{color:#96a1af!important;font-weight:400!important}",
    ".external-detail-table-wrap{max-height:300px;border:1px solid #e6ecf2}",
    ".external-detail-table{min-width:1350px}",
    ".external-detail-table th{background:#f1f6fa}",
    ".external-detail-table .empty{padding:30px 12px}",
    "section[data-detail-pane][hidden]{display:none}",
    ".external-detail-sec{margin-top:18px!important}",
    ".external-detail-grid .external-detail-spec{grid-column:span 2}",
    ".external-batch-empty{border:1px dashed #d8e1eb;background:#fafbfd;line-height:2;color:#8390a2}",
    "@media(max-width:1500px){.external-filter-actions{margin-left:0}.external-table-wrap{max-height:calc(100vh - 340px)}.external-readonly{display:none}}",
    "@media print{.external-page-head,.external-filter-card,.external-table-toolbar,.external-pager,.external-footnote,.external-action-col{display:none!important}.external-page{padding:0}.external-table-wrap{max-height:none;overflow:visible}.external-table{min-width:0!important}.external-table td,.external-table th{font-size:9px;padding:0 4px}}"]
    .join("");
  document.head.appendChild(style);

  syncModeControls();
  applyFilters();
})();
