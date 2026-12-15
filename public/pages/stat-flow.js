/* 库存流水只读报表：对外收货 / 收货退回 / 盘点异常调整 / 对外发货。
 * 字段与源页示例来自 docs/stat-flow.json；本文件不提供任何业务写入或审核动作。
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.StatFlow = api;
  if (typeof document !== "undefined") {
    var app = document.getElementById("stat-app");
    if (app && app.getAttribute("data-page")) {
      api.boot(app).catch(function (err) {
        app.innerHTML = '<div class="card"><h2>报表初始化失败</h2><p class="muted"></p></div>';
        var p = app.querySelector("p");
        p.textContent = err && err.message ? err.message : String(err);
      });
    }
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var PAGE_SIZE_OPTIONS = [20, 50, 100, 200];
  var STYLE_ID = "stat-flow-style";
  var state = null;
  var config = null;
  var pageConfig = null;
  var appEl = null;
  var lastFocus = null;
  var toastTimer = null;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function datePart(value) {
    var match = String(value == null ? "" : value).match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (!match) return "";
    return match[1] + "-" + String(match[2]).padStart(2, "0") + "-" + String(match[3]).padStart(2, "0");
  }

  function rowMatches(row, view, filters) {
    filters = filters || {};
    var productKeys = ["productCode", "productName"];
    var matched = true;
    Object.keys(filters).forEach(function (key) {
      if (!matched) return;
      var raw = filters[key];
      if (raw == null || raw === "" || key === "dateFrom" || key === "dateTo") return;
      var filterValue = String(raw).trim().toLowerCase();
      if (!filterValue || filterValue === "全部") return;
      if (key === "product") {
        matched = productKeys.some(function (field) {
          return String(row[field] == null ? "" : row[field]).toLowerCase().indexOf(filterValue) >= 0;
        });
        return;
      }
      var field = asArray(view.advanced).find(function (item) { return item.key === key; });
      if (field && field.filterable === false) return;
      var cell = row[key] == null ? "" : row[key];
      if (field && field.type === "select") matched = String(cell) === String(raw);
      else matched = String(cell).toLowerCase().indexOf(filterValue) >= 0;
    });
    if (!matched) return false;

    var from = datePart(filters.dateFrom);
    var to = datePart(filters.dateTo);
    if (!from && !to) return true;
    var actual = datePart(row[view.dateKey]);
    if (!actual) return false;
    if (from && actual < from) return false;
    if (to && actual > to) return false;
    return true;
  }

  function filterRows(rows, view, filters) {
    return asArray(rows).filter(function (row) { return rowMatches(row, view, filters); });
  }

  function totalPages(total, pageSize) {
    return Math.max(1, Math.ceil(Number(total || 0) / Number(pageSize || 20)));
  }

  function pageNumbers(current, total) {
    if (total <= 7) return Array.from({ length: total }, function (_, i) { return i + 1; });
    var pages = [1];
    var start = Math.max(2, current - 1);
    var end = Math.min(total - 1, current + 1);
    if (start > 2) pages.push("…");
    for (var i = start; i <= end; i++) pages.push(i);
    if (end < total - 1) pages.push("…");
    pages.push(total);
    return pages;
  }

  function pageRows(rows, page, pageSize) {
    var start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }

  function csvCell(value) {
    var text = String(value == null ? "" : value);
    // 避免电子表格把用户输入解释为公式；普通负数与小数保持原样。
    if (/^[=+@]/.test(text) || (/^-/.test(text) && !/^-(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))) {
      text = "'" + text;
    }
    if (/[",\r\n]/.test(text)) text = '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function toCsv(columns, rows) {
    var lines = [columns.map(function (col) { return csvCell(col.label); }).join(",")];
    asArray(rows).forEach(function (row) {
      lines.push(columns.map(function (col) { return csvCell(row[col.key]); }).join(","));
    });
    return "\uFEFF" + lines.join("\r\n");
  }

  function download(filename, content) {
    var blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".sf-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:12px}",
      ".sf-title{margin:0;color:#1d2939;font-size:17px;line-height:24px;font-weight:650}",
      ".sf-sub{margin:4px 0 0;color:#7b8797;font-size:12px}",
      ".sf-head-actions{display:flex;align-items:center;gap:8px;flex:none}",
      ".sf-source-badge{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:11px;background:#eef6ff;color:#2f76cc;font-size:11px;white-space:nowrap}",
      ".sf-source-badge.warn{background:#fff7e8;color:#a15c00}",
      ".sf-quick{row-gap:12px}",
      ".sf-quick .field{min-width:0}",
      ".sf-quick .field>span{white-space:nowrap}",
      ".sf-quick input[type=text]{width:190px;min-width:160px}",
      ".sf-date-range{display:inline-flex;align-items:center;gap:6px}",
      ".sf-date-range input{width:142px;min-width:132px}",
      ".sf-advanced{display:grid;grid-template-columns:repeat(4,minmax(220px,1fr));gap:12px 18px;margin-top:14px;padding-top:14px;border-top:1px dashed #e3e8ef}",
      ".sf-advanced[hidden]{display:none}",
      ".sf-advanced .field{display:grid;grid-template-columns:96px minmax(0,1fr);gap:8px}",
      ".sf-advanced .field>span{text-align:right;color:#5f6b7a}",
      ".sf-advanced input,.sf-advanced select{width:100%;min-width:0}",
      ".sf-advanced-foot{grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px}",
      ".sf-table-card{background:#fff;border:1px solid #e1e7ef;border-radius:3px;margin:0;padding:0;overflow:hidden}",
      ".sf-table-meta{min-height:46px;display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid #edf0f4;color:#657286;font-size:12px}",
      ".sf-table-meta .grow{flex:1}",
      ".sf-count b{color:#26354b;font-weight:600}",
      ".sf-table-wrap{overflow:auto;max-height:calc(100vh - 285px);min-height:210px}",
      ".sf-table th{position:sticky;top:0;z-index:2;height:38px;background:#f5f8fc;white-space:nowrap}",
      ".sf-table td{height:38px;white-space:nowrap}",
      ".sf-table td.num{text-align:right;font-variant-numeric:tabular-nums}",
      ".sf-table .sf-pending{display:inline-block;margin-left:4px;padding:0 4px;border-radius:2px;background:#fff3df;color:#9a5b00;font-size:10px;font-weight:400}",
      ".sf-table .sf-code{color:#344054}",
      ".sf-table .sf-empty-cell{padding:0}",
      ".sf-empty{padding:54px 20px;text-align:center;color:#7b8797}",
      ".sf-empty strong{display:block;margin-bottom:6px;color:#475467;font-size:14px;font-weight:600}",
      ".sf-empty p{max-width:720px;margin:0 auto;line-height:1.8;white-space:normal}",
      ".sf-banner{margin:0;padding:9px 14px;border-bottom:1px solid #f2dfbd;background:#fff8eb;color:#87510a;line-height:1.7}",
      ".sf-banner[hidden]{display:none}",
      ".sf-summary{display:flex;align-items:flex-start;gap:18px;flex-wrap:wrap;padding:10px 14px;border-top:1px solid #edf0f4;background:#fbfcfe;color:#667085;font-size:12px}",
      ".sf-summary-title b{display:block;color:#475467;font-weight:600}",
      ".sf-summary-title span{color:#98a2b3}",
      ".sf-summary-items{display:flex;gap:18px;flex-wrap:wrap;margin-left:auto}",
      ".sf-summary-item b{margin-left:5px;color:#344054;font-variant-numeric:tabular-nums}",
      ".sf-pager{border-top:1px solid #edf0f4}",
      ".sf-pager .sf-page-numbers{display:flex;gap:4px;align-items:center}",
      ".sf-pager button.on{border-color:#2f76cc;background:#2f76cc;color:#fff}",
      ".sf-pager .sf-ellipsis{padding:0 2px;color:#98a2b3}",
      ".sf-jump{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}",
      ".sf-jump input{width:46px;min-width:0;text-align:center}",
      ".sf-modal{z-index:75}",
      ".sf-modal .modal{width:860px}",
      ".sf-modal .modal-head{justify-content:space-between}",
      ".sf-modal .modal-body{max-height:68vh}",
      ".sf-columns-toolbar{display:flex;align-items:center;gap:10px;margin-bottom:12px;color:#667085}",
      ".sf-columns-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 18px}",
      ".sf-column-option{display:flex;align-items:center;gap:8px;min-width:0;padding:7px 9px;border:1px solid #e4e9f0;border-radius:3px;cursor:pointer}",
      ".sf-column-option:hover{border-color:#9cc3ed;background:#f7fbff}",
      ".sf-column-option input{width:14px;height:14px;min-width:0;margin:0;padding:0}",
      ".sf-column-option span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".sf-column-option small{color:#98a2b3;font-size:10px}",
      ".sf-detail-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 20px}",
      ".sf-detail-item{min-width:0}",
      ".sf-detail-item label{display:block;margin-bottom:3px;color:#8a96a8;font-size:11px}",
      ".sf-detail-item b{display:block;color:#26354b;font-weight:500;word-break:break-word;white-space:normal}",
      ".sf-detail-note{margin:16px 0 0;padding:10px 12px;background:#f7f9fc;color:#667085;line-height:1.8}",
      ".sf-doc-source{margin-top:8px;color:#98a2b3;font-size:11px;word-break:break-all}",
      ".sf-toast{position:fixed;left:50%;bottom:34px;z-index:100;max-width:min(720px,90vw);transform:translateX(-50%) translateY(12px);padding:9px 16px;border-radius:4px;background:rgba(29,41,57,.94);color:#fff;font-size:12px;opacity:0;pointer-events:none;transition:all .2s}",
      ".sf-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}",
      "@media(max-width:1200px){.sf-advanced{grid-template-columns:repeat(2,minmax(220px,1fr))}.sf-detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sf-columns-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      "@media print{.sf-head-actions,.sf-quick,.sf-advanced,.sf-table-meta .acts,.sf-pager,.sf-modal,.reqdoc-host,.sf-toast{display:none!important}.sf-table-wrap{max-height:none;overflow:visible}.sf-table th{position:static}.sf-table-card{border:0}.sf-page{padding:0}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function toast(message) {
    var el = document.getElementById("sf-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "sf-toast";
      el.className = "sf-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 3200);
  }

  function currentView() {
    return pageConfig.views.find(function (view) { return view.id === state.viewId; }) || pageConfig.views[0];
  }

  function storageKey(view) {
    return "stat-flow:v1:" + config.pageKey + ":" + view.id + ":hidden";
  }

  function readHidden(view) {
    try {
      var saved = JSON.parse(localStorage.getItem(storageKey(view)) || "[]");
      var valid = new Set(view.columns.map(function (col) { return col.key; }));
      return new Set(asArray(saved).filter(function (key) { return valid.has(key); }));
    } catch (err) {
      return new Set();
    }
  }

  function saveHidden(view) {
    try {
      localStorage.setItem(storageKey(view), JSON.stringify(Array.from(state.hidden)));
    } catch (err) {
      toast("浏览器未允许保存列偏好，本次打开期间仍然有效。");
    }
  }

  function fieldInput(field, prefix) {
    var id = "sf-filter-" + prefix + "-" + field.key;
    var pending = field.pending || field.filterable === false;
    var label = field.label + (pending ? "（待确认）" : "");
    var common = 'id="' + esc(id) + '" data-filter="' + esc(field.key) + '" aria-label="' + esc(label) + '"' +
      (field.filterable === false ? ' disabled title="该筛选与列表字段的映射待确认，暂不参与查询"' : "");
    var control;
    if (field.type === "select") {
      control = '<select ' + common + '>' + asArray(field.options).map(function (option) {
        return '<option value="' + esc(option === "全部" ? "" : option) + '">' + esc(option) + "</option>";
      }).join("") + "</select>";
    } else {
      control = '<input type="text" ' + common + ' autocomplete="off" placeholder="' + esc(field.placeholder || ("请输入" + field.label)) + '">';
    }
    return '<div class="field"><span for="' + esc(id) + '">' + esc(label) + "</span>" + control + "</div>";
  }

  function renderQuickFilters(view) {
    var el = document.getElementById("sf-quick");
    el.innerHTML = view.quick.map(function (field) {
      if (field.type === "dateRange") {
        return '<div class="field"><span>' + esc(field.label) + '</span><div class="sf-date-range">' +
          '<input type="date" data-filter="dateFrom" aria-label="' + esc(field.label + '开始日期') + '">' +
          '<span class="muted">至</span>' +
          '<input type="date" data-filter="dateTo" aria-label="' + esc(field.label + '结束日期') + '">' +
          "</div></div>";
      }
      return fieldInput(field, "quick");
    }).join("") +
      '<div class="field sf-filter-actions">' +
      '<button type="button" class="btn primary" data-action="search">查询</button>' +
      '<button type="button" class="btn" data-action="reset">重置</button>' +
      (view.id !== "outbound" ? '<button type="button" class="btn" data-action="toggle-advanced" aria-expanded="false">高级搜索</button>' : "") +
      (view.id !== "outbound" ? '<button type="button" class="btn" data-action="composite" title="原页“组合查询”入口，完整组合规则待确认">组合查询</button>' : "") +
      "</div>";
  }

  function renderAdvanced(view) {
    var el = document.getElementById("sf-advanced");
    var fields = asArray(view.advanced);
    if (!fields.length) {
      el.hidden = true;
      el.innerHTML = '<p class="muted">原页未提取到可靠的高级筛选字段，待确认。</p>';
      return;
    }
    el.innerHTML = fields.map(function (field) { return fieldInput(field, "advanced"); }).join("") +
      '<div class="sf-advanced-foot"><span class="grow muted">“是否无单收货”等映射未确认的条件暂不参与过滤。</span>' +
      '<button type="button" class="btn sm" data-action="reset">清空条件</button>' +
      '<button type="button" class="btn primary sm" data-action="search">查询</button></div>';
  }

  function readFilters() {
    var filters = {};
    appEl.querySelectorAll("[data-filter]").forEach(function (input) {
      filters[input.getAttribute("data-filter")] = input.value;
    });
    return filters;
  }

  function clearFilters() {
    appEl.querySelectorAll("[data-filter]").forEach(function (input) { input.value = ""; });
  }

  function applyFilters(options) {
    options = options || {};
    if (options.silentReset) clearFilters();
    var next = readFilters();
    if (next.dateFrom && next.dateTo && next.dateFrom > next.dateTo) {
      toast("开始日期不能晚于结束日期。");
      return;
    }
    state.filters = next;
    state.page = 1;
    renderTable();
    if (!options.silentReset) {
      var rows = filterRows(currentView().rows, currentView(), state.filters);
      toast("查询完成：当前快照共 " + rows.length + " 条。");
    } else {
      toast("已清空查询条件。");
    }
  }

  function visibleColumns(view) {
    return view.columns.filter(function (col) { return !state.hidden.has(col.key); });
  }

  function renderTable() {
    var view = currentView();
    var allRows = asArray(view.rows);
    var filtered = filterRows(allRows, view, state.filters);
    var pages = totalPages(filtered.length, state.pageSize);
    if (state.page > pages) state.page = pages;
    var rows = pageRows(filtered, state.page, state.pageSize);
    var columns = visibleColumns(view);

    document.getElementById("sf-total").textContent = String(filtered.length);
    document.getElementById("sf-page-current").textContent = String(state.page);
    document.getElementById("sf-page-total").textContent = String(pages);
    document.getElementById("sf-export").disabled = !view.columns.length;
    document.getElementById("sf-columns").disabled = !view.columns.length;

    var banner = document.getElementById("sf-banner");
    if (view.pendingBanner) {
      banner.hidden = false;
      banner.textContent = view.pendingBanner;
    } else banner.hidden = true;
    var sampleNotice = document.getElementById("sf-sample-notice");
    if (view.sampleNotice && allRows.length) {
      sampleNotice.hidden = false;
      sampleNotice.textContent = view.sampleNotice;
    } else sampleNotice.hidden = true;

    var wrap = document.getElementById("sf-table-wrap");
    if (!view.columns.length) {
      wrap.innerHTML = '<div class="sf-empty"><strong>' + esc(view.emptyTitle || "暂无可确认的表格字段") + "</strong><p>" +
        esc(view.emptyHint || "请补充完整页面或字段清单。") + "</p></div>";
    } else {
      var minWidth = columns.reduce(function (sum, col) { return sum + Number(col.width || 120); }, 0) + 86;
      var html = '<table class="pc-table sf-table" style="min-width:' + Math.max(minWidth, 900) + 'px"><colgroup>' +
        columns.map(function (col) { return '<col style="width:' + Number(col.width || 120) + 'px">'; }).join("") +
        '<col style="width:176px"></colgroup><thead><tr>' +
        columns.map(function (col) {
          return '<th title="源节点：' + esc(col.sourceNode || "待确认") + '">' + esc(col.label) +
            (col.pending ? '<span class="sf-pending">待确认</span>' : "") + "</th>";
        }).join("") + '<th>操作</th></tr></thead><tbody>';
      if (!rows.length) {
        html += '<tr><td class="sf-empty-cell" colspan="' + (columns.length + 1) + '">' +
          '<div class="sf-empty"><strong>' + (allRows.length ? "没有符合条件的记录" : "暂无报表记录") + "</strong><p>" +
          (allRows.length ? "请调整查询条件后重试。当前查询只处理静态只读快照。" : esc(view.emptyHint || "源页未提供可确认的运行时记录；本原型不编造业务数据。")) +
          "</p></div></td></tr>";
      } else {
        html += rows.map(function (row) {
          return '<tr data-row-id="' + esc(row.__id) + '">' + columns.map(function (col) {
            var value = row[col.key];
            var display = value == null || value === "" ? "—" : value;
            var cls = col.type === "number" ? "num" : (col.key === "productCode" ? "sf-code" : "");
            return '<td class="' + cls + '" title="' + esc(display) + '">' + esc(display) + "</td>";
          }).join("") + '<td><div class="pc-row-actions">' +
            '<button type="button" class="link" data-action="media" data-kind="image" title="源页有入口，媒体地址待确认">摆盘图片</button>' +
            '<button type="button" class="link" data-action="media" data-kind="video" title="源页有入口，媒体地址待确认">录屏视频</button>' +
            '<button type="button" class="link" data-action="detail" data-id="' +
            esc(row.__id) + '">详情</button></div></td></tr>';
        }).join("");
      }
      html += "</tbody></table>";
      wrap.innerHTML = html;
    }

    renderPager(filtered.length, pages);
    renderSummary(view);
  }

  function renderPager(total, pages) {
    var el = document.getElementById("sf-pager");
    var nums = pageNumbers(state.page, pages).map(function (item) {
      if (item === "…") return '<span class="sf-ellipsis">…</span>';
      return '<button type="button" data-action="page" data-page="' + item + '" class="' +
        (item === state.page ? "on" : "") + '" aria-label="第 ' + item + ' 页"' +
        (item === state.page ? ' aria-current="page"' : "") + ">" + item + "</button>";
    }).join("");
    el.innerHTML =
      '<span>共 <b>' + total + "</b> 条</span>" +
      '<select id="sf-page-size" aria-label="每页条数">' + PAGE_SIZE_OPTIONS.map(function (size) {
        return '<option value="' + size + '"' + (size === state.pageSize ? " selected" : "") + ">" + size + "条/页</option>";
      }).join("") + "</select>" +
      '<div class="sf-page-numbers"><button type="button" data-action="page" data-page="' + (state.page - 1) +
      '"' + (state.page <= 1 ? " disabled" : "") + ' aria-label="上一页">上一页</button>' + nums +
      '<button type="button" data-action="page" data-page="' + (state.page + 1) +
      '"' + (state.page >= pages ? " disabled" : "") + ' aria-label="下一页">下一页</button></div>' +
      '<span class="sf-jump">跳至 <input id="sf-jump-page" type="number" min="1" max="' + pages +
      '" value="' + state.page + '" aria-label="跳转页码"> 页' +
      '<button type="button" class="btn sm" data-action="jump">跳转</button></span>';
  }

  function renderSummary(view) {
    var el = document.getElementById("sf-summary");
    var summary = view.sourceSummary;
    if (!summary) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    el.hidden = false;
    el.innerHTML = '<div class="sf-summary-title"><b>' + esc(summary.label || "源页汇总") + "</b><span>" +
      esc(summary.note || "非当前筛选结果汇总") + "</span></div><div class=\"sf-summary-items\">" +
      asArray(summary.values).map(function (item) {
        return '<span class="sf-summary-item">' + esc(item.label) + "<b>" + esc(item.value) + "</b></span>";
      }).join("") + "</div>";
  }

  function switchView(viewId) {
    var view = pageConfig.views.find(function (item) { return item.id === viewId; });
    if (!view) return;
    state.viewId = viewId;
    state.page = 1;
    state.filters = {};
    state.hidden = readHidden(view);
    appEl.querySelectorAll("[data-view]").forEach(function (tab) {
      var on = tab.getAttribute("data-view") === viewId;
      tab.classList.toggle("on", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
    var viewTitle = document.getElementById("sf-view-title");
    if (viewTitle) viewTitle.textContent = view.label;
    renderQuickFilters(view);
    renderAdvanced(view);
    clearFilters();
    renderTable();
  }

  function ensureColumnModal() {
    var host = document.getElementById("sf-column-modal");
    if (host) return host;
    host = document.createElement("div");
    host.id = "sf-column-modal";
    host.className = "modal-mask sf-modal";
    host.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="sf-column-title">' +
      '<div class="modal-head"><span id="sf-column-title">自定义列</span><button type="button" class="modal-close" data-action="close-columns" aria-label="关闭">×</button></div>' +
      '<div class="modal-body"><div class="sf-columns-toolbar"><span class="grow">勾选需要显示的列表字段；操作列固定显示。</span>' +
      '<button type="button" class="btn sm" data-action="columns-all">全选</button>' +
      '<button type="button" class="btn sm" data-action="columns-none">清空</button>' +
      '<button type="button" class="btn sm" data-action="columns-default">恢复默认</button></div>' +
      '<div id="sf-columns-grid" class="sf-columns-grid"></div></div>' +
      '<div class="modal-foot"><button type="button" class="btn" data-action="close-columns">取消</button>' +
      '<button type="button" class="btn primary" data-action="apply-columns">应用</button></div></div>';
    document.body.appendChild(host);
    host.addEventListener("mousedown", function (event) {
      if (event.target === host) closeColumns();
    });
    host.addEventListener("change", function (event) {
      if (!event.target.matches("[data-column-key]")) return;
      var key = event.target.getAttribute("data-column-key");
      if (event.target.checked) state.columnDraft.delete(key);
      else state.columnDraft.add(key);
    });
    return host;
  }

  function openColumns() {
    var view = currentView();
    if (!view.columns.length) {
      toast("当前没有可配置的表格列，请先补充字段清单。");
      return;
    }
    lastFocus = document.activeElement;
    state.columnDraft = new Set(state.hidden);
    var host = ensureColumnModal();
    document.getElementById("sf-columns-grid").innerHTML = view.columns.map(function (col) {
      var checked = !state.columnDraft.has(col.key);
      return '<label class="sf-column-option" title="源节点：' + esc(col.sourceNode || "待确认") + '">' +
        '<input type="checkbox" data-column-key="' + esc(col.key) + '"' + (checked ? " checked" : "") + ">" +
        "<span>" + esc(col.label) + (col.pending ? '<small>（待确认）</small>' : "") + "</span></label>";
    }).join("");
    host.classList.add("open");
    var first = host.querySelector("input[type=checkbox]");
    if (first) first.focus();
  }

  function closeColumns() {
    var host = document.getElementById("sf-column-modal");
    if (host) host.classList.remove("open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function setAllColumnDraft(hidden) {
    var view = currentView();
    state.columnDraft = new Set(hidden ? view.columns.map(function (col) { return col.key; }) : []);
    document.querySelectorAll("[data-column-key]").forEach(function (checkbox) {
      checkbox.checked = !state.columnDraft.has(checkbox.getAttribute("data-column-key"));
    });
  }

  function applyColumns() {
    state.hidden = new Set(state.columnDraft);
    saveHidden(currentView());
    closeColumns();
    renderTable();
    toast("列显示设置已应用。");
  }

  function findRow(id) {
    return currentView().rows.find(function (row) { return row.__id === id; });
  }

  function openDetail(id) {
    var view = currentView();
    var row = findRow(id);
    if (!row) return;
    lastFocus = document.activeElement;
    var host = document.getElementById("sf-detail-modal");
    if (!host) {
      host = document.createElement("div");
      host.id = "sf-detail-modal";
      host.className = "modal-mask sf-modal";
      host.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="sf-detail-title">' +
        '<div class="modal-head"><span id="sf-detail-title">行详情</span><button type="button" class="modal-close" data-action="close-detail" aria-label="关闭">×</button></div>' +
        '<div class="modal-body" id="sf-detail-body"></div>' +
        '<div class="modal-foot"><button type="button" class="btn primary" data-action="close-detail">关闭</button></div></div>';
      document.body.appendChild(host);
      host.addEventListener("mousedown", function (event) {
        if (event.target === host) closeDetail();
      });
    }
    document.getElementById("sf-detail-title").textContent = view.detailTitle || "行详情";
    var fields = [{
      key: "__provenance",
      label: "数据属性（原型）"
    }].concat(asArray(view.detailFields).slice());
    row.__provenance = row.sample === true ? "源页模板示例，非真实业务数据" : "只读静态快照";
    var seen = new Set(fields.map(function (field) { return field.key; }));
    view.columns.forEach(function (col) {
      if (!seen.has(col.key)) {
        fields.push({ key: col.key, label: col.label + (col.pending ? "（待确认）" : "") });
        seen.add(col.key);
      }
    });
    document.getElementById("sf-detail-body").innerHTML =
      '<div class="sf-detail-grid">' + fields.map(function (field) {
        var value = row[field.key];
        return '<div class="sf-detail-item"><label>' + esc(field.label) + "</label><b>" +
          esc(value == null || value === "" ? "—" : value) + "</b></div>";
      }).join("") + "</div>" +
      (view.sourceSummary ? '<div class="sf-detail-note"><b>' + esc(view.sourceSummary.label) + "</b><br>" +
        asArray(view.sourceSummary.values).map(function (item) {
          return esc(item.label) + "：" + esc(item.value);
        }).join("　｜　") + "<br>" + esc(view.sourceSummary.note || "") + "</div>" : "") +
      '<p class="sf-detail-note">本页为只读详情。摆盘图片、录屏视频仅保留入口提示，媒体地址待确认；没有审核依据，不提供审核或后续业务处理。</p>';
    host.classList.add("open");
    host.querySelector(".modal-close").focus();
  }

  function closeDetail() {
    var host = document.getElementById("sf-detail-modal");
    if (host) host.classList.remove("open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function ensureDocDrawer() {
    var host = document.getElementById("sf-doc-host");
    if (host) return host;
    host = document.createElement("div");
    host.id = "sf-doc-host";
    host.className = "reqdoc-host";
    host.innerHTML = '<div class="reqdoc-mask"></div><aside class="reqdoc" role="dialog" aria-modal="true" aria-hidden="true" aria-label="需求文档">' +
      '<div class="reqdoc-head"><div><h3>需求文档</h3><p class="reqdoc-sub"></p></div>' +
      '<button type="button" class="reqdoc-close" aria-label="关闭">×</button></div>' +
      '<div class="reqdoc-meta"></div><div class="reqdoc-body"></div></aside>';
    document.body.appendChild(host);
    host.querySelector(".reqdoc-mask").addEventListener("click", closeDoc);
    host.querySelector(".reqdoc-close").addEventListener("click", closeDoc);
    return host;
  }

  function docSection(title, inner) {
    return "<h4>" + esc(title) + "</h4>" + inner;
  }

  function openDoc() {
    var doc = pageConfig.document || {};
    var host = ensureDocDrawer();
    host.querySelector(".reqdoc-sub").textContent = (doc.page || pageConfig.title) + (doc.entry ? "　·　入口：" + doc.entry : "");
    host.querySelector(".reqdoc-meta").innerHTML = "<span>版本：" + esc(doc.version || "v1.0") +
      "</span><span>更新：" + esc(doc.updated || config.meta.updated || "") + "</span>";
    var html = "";
    if (doc.summary) html += docSection("功能概述", "<p>" + esc(doc.summary) + "</p>");
    var fields = asArray(doc.fields);
    if (fields.length) {
      html += docSection("字段说明（含筛选、列表、详情）", '<table class="reqdoc-table"><thead><tr>' +
        "<th>字段</th><th>类型</th><th>必填</th><th>默认值</th><th>校验 / 说明</th></tr></thead><tbody>" +
        fields.map(function (field) {
          return "<tr><td>" + esc(field.label) + "</td><td>" + esc(field.type) + "</td><td>" + esc(field.required || "否") +
            "</td><td>" + esc(field.default || "—") + "</td><td>" + esc(field.rule || "") + "</td></tr>";
        }).join("") + "</tbody></table>");
    }
    asArray(pageConfig.views).forEach(function (view) {
      if (asArray(view.buttons).length) {
        html += docSection("按钮与操作 · " + view.label, "<p>" + esc(view.buttons.join("、")) + "</p>");
      }
      if (view.sourceSummary) {
        html += docSection("汇总 · " + view.label, "<p><b>" + esc(view.sourceSummary.label) + "</b></p><p>" +
          asArray(view.sourceSummary.values).map(function (item) {
            return esc(item.label) + "：" + esc(item.value);
          }).join("　｜　") + "</p><p class=\"muted\">" + esc(view.sourceSummary.note || "") + "</p>");
      }
    });
    if (asArray(doc.rules).length) {
      html += docSection("交互规则", "<ul>" + doc.rules.map(function (rule) { return "<li>" + esc(rule) + "</li>"; }).join("") + "</ul>");
    }
    if (asArray(doc.notes).length) {
      html += docSection("限制 / 待确认", "<ul>" + doc.notes.map(function (note) { return "<li>" + esc(note) + "</li>"; }).join("") + "</ul>");
    }
    html += docSection("抽取与数据边界", "<p>" + esc(config.meta.method) + "</p><p>" + esc(config.meta.dataPolicy) + "</p>" +
      '<p class="sf-doc-source">源文件：' + esc(currentView().source || "见 stat-flow.json") + "</p>");
    html += '<div class="reqdoc-foot">字段来源节点和源模板示例保留在 docs/stat-flow.json；标记“待确认”的内容不得视为正式需求。</div>';
    host.querySelector(".reqdoc-body").innerHTML = html;
    host.classList.add("open");
    host.querySelector(".reqdoc").setAttribute("aria-hidden", "false");
    host.querySelector(".reqdoc-close").focus();
  }

  function closeDoc() {
    var host = document.getElementById("sf-doc-host");
    if (!host) return;
    host.classList.remove("open");
    host.querySelector(".reqdoc").setAttribute("aria-hidden", "true");
  }

  function exportCsv() {
    var view = currentView();
    var columns = visibleColumns(view);
    if (!columns.length) {
      toast("当前没有可导出的列，请先补充或恢复列定义。");
      return;
    }
    var rows = filterRows(view.rows, view, state.filters);
    var exportColumns = columns.concat([{ key: "__provenance", label: "数据属性（原型，非业务字段）" }]);
    var exportRows = rows.map(function (row) {
      return Object.assign({}, row, {
        __provenance: row.sample === true ? "源页模板示例，非真实业务数据" : "只读静态快照"
      });
    });
    var csv = toCsv(exportColumns, exportRows);
    download(pageConfig.title + "-" + view.label + ".csv", csv);
    toast("已按当前筛选条件导出 " + rows.length + " 条记录、" + columns.length + " 个可见列（CSV）。");
  }

  function handleAction(action, button) {
    var view = currentView();
    if (action === "search") applyFilters();
    else if (action === "reset") applyFilters({ silentReset: true });
    else if (action === "toggle-advanced" || action === "composite") {
      var panel = document.getElementById("sf-advanced");
      var willOpen = panel.hidden;
      panel.hidden = !willOpen;
      appEl.querySelectorAll('[data-action="toggle-advanced"]').forEach(function (btn) {
        btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });
      if (action === "composite" && willOpen) toast("完整组合查询规则待确认；当前展开高级筛选并按已映射字段查询。");
    } else if (action === "export") exportCsv();
    else if (action === "columns") openColumns();
    else if (action === "close-columns") closeColumns();
    else if (action === "apply-columns") applyColumns();
    else if (action === "columns-all") setAllColumnDraft(false);
    else if (action === "columns-none") setAllColumnDraft(true);
    else if (action === "columns-default") setAllColumnDraft(false);
    else if (action === "detail") openDetail(button.getAttribute("data-id"));
    else if (action === "media") {
      toast(button.getAttribute("data-kind") === "video"
        ? "源页仅有“录屏视频”入口文字，未提供可核验视频地址；媒体能力待确认。"
        : "源页仅有“摆盘图片”入口文字，未提供可核验图片地址；媒体能力待确认。");
    } else if (action === "close-detail") closeDetail();
    else if (action === "doc") openDoc();
    else if (action === "page") {
      var target = Number(button.getAttribute("data-page"));
      var pages = totalPages(filterRows(view.rows, view, state.filters).length, state.pageSize);
      if (target >= 1 && target <= pages && target !== state.page) {
        state.page = target;
        renderTable();
      }
    } else if (action === "jump") {
      var input = document.getElementById("sf-jump-page");
      var page = Number(input && input.value);
      var count = totalPages(filterRows(view.rows, view, state.filters).length, state.pageSize);
      if (!Number.isInteger(page) || page < 1 || page > count) toast("请输入 1 到 " + count + " 之间的页码。");
      else if (page !== state.page) { state.page = page; renderTable(); }
    }
  }

  function bindEvents() {
    appEl.addEventListener("click", function (event) {
      var tab = event.target.closest("[data-view]");
      if (tab && appEl.contains(tab)) {
        event.stopPropagation();
        switchView(tab.getAttribute("data-view"));
        return;
      }
      var button = event.target.closest("[data-action]");
      if (button) {
        event.stopPropagation();
        if (!button.disabled) handleAction(button.getAttribute("data-action"), button);
      }
    });
    document.addEventListener("click", function (event) {
      var button = event.target.closest("[data-action]");
      if (!button || appEl.contains(button) || button.disabled) return;
      handleAction(button.getAttribute("data-action"), button);
    });
    appEl.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && event.target.matches("input[type=text]")) {
        event.preventDefault();
        applyFilters();
      }
    });
    appEl.addEventListener("change", function (event) {
      if (event.target.id === "sf-page-size") {
        state.pageSize = Number(event.target.value) || 20;
        state.page = 1;
        renderTable();
      }
    });
    appEl.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && event.target.id === "sf-jump-page") {
        event.preventDefault();
        handleAction("jump", event.target);
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      var doc = document.getElementById("sf-doc-host");
      var column = document.getElementById("sf-column-modal");
      var detail = document.getElementById("sf-detail-modal");
      if (doc && doc.classList.contains("open")) closeDoc();
      else if (column && column.classList.contains("open")) closeColumns();
      else if (detail && detail.classList.contains("open")) closeDetail();
    });
  }

  function renderShell() {
    var views = pageConfig.views;
    var tabs = views.length > 1 ? '<div class="tabs" role="tablist" aria-label="报表视图">' + views.map(function (view) {
      return '<button type="button" class="tab' + (view.id === state.viewId ? " on" : "") + '" role="tab" aria-selected="' +
        (view.id === state.viewId) + '" data-view="' + esc(view.id) + '">' + esc(view.label) + "</button>";
    }).join("") + "</div>" : "";
    appEl.innerHTML = tabs +
      '<section class="card pc-filter-card">' +
      '<div class="sf-head"><div><h1 class="sf-title">' + esc(pageConfig.title) + '</h1><p class="sf-sub">' +
      '原生只读报表 · 查询与导出仅作用于当前静态快照 · 不连接业务数据库</p></div>' +
      '<div class="sf-head-actions"><span class="sf-source-badge">只读 / 无审核动作</span>' +
      '<button type="button" class="btn" data-action="doc">需求文档</button></div></div>' +
      '<div class="sf-quick pc-filters" id="sf-quick"></div><div class="sf-advanced" id="sf-advanced" hidden></div></section>' +
      '<section class="sf-table-card"><div class="sf-table-meta"><span class="sf-count">共 <b id="sf-total">0</b> 条</span>' +
      '<span class="muted">第 <span id="sf-page-current">1</span> / <span id="sf-page-total">1</span> 页</span>' +
      '<span class="grow"></span><div class="acts"><button type="button" class="btn sm" id="sf-columns" data-action="columns">自定义列</button>' +
      '<button type="button" class="btn primary sm" id="sf-export" data-action="export">导出 CSV</button></div></div>' +
      '<div class="sf-banner" id="sf-sample-notice" hidden></div><div class="sf-banner" id="sf-banner" hidden></div><div class="sf-table-wrap" id="sf-table-wrap"></div>' +
      '<div class="sf-summary" id="sf-summary" hidden></div><div class="pc-pager sf-pager" id="sf-pager"></div></section>';
  }

  function normalizeRows(view) {
    view.rows = asArray(view.rows).map(function (row, index) {
      var copy = Object.assign({}, row);
      if (!copy.__id) copy.__id = view.id + "-row-" + index;
      return copy;
    });
  }

  async function boot(app) {
    appEl = app;
    injectStyle();
    var response = await fetch("docs/stat-flow.json", { cache: "no-store" });
    if (!response.ok) throw new Error("无法读取 docs/stat-flow.json（HTTP " + response.status + "）。请通过 HTTP 服务打开页面。");
    config = await response.json();
    config.pageKey = app.getAttribute("data-page");
    pageConfig = config.pages && config.pages[config.pageKey];
    if (!pageConfig || !asArray(pageConfig.views).length) throw new Error("stat-flow.json 中缺少页面配置：" + config.pageKey);
    pageConfig.views.forEach(normalizeRows);
    state = { viewId: pageConfig.views[0].id, page: 1, pageSize: 20, filters: {}, hidden: new Set() };
    state.hidden = readHidden(currentView());
    renderShell();
    bindEvents();
    switchView(state.viewId);
  }

  return {
    boot: boot,
    filterRows: filterRows,
    datePart: datePart,
    totalPages: totalPages,
    pageNumbers: pageNumbers,
    pageRows: pageRows,
    toCsv: toCsv,
    csvCell: csvCell,
    PAGE_SIZE_OPTIONS: PAGE_SIZE_OPTIONS
  };
});
