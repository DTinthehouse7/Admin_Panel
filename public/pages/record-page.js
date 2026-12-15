/* 配置化主从档案页：账户、加工商及后续设置类页面共用 */
(function () {
  "use strict";
  var UI = window.ProtoUI, store = window.ProtoStore;

  function init(config) {
    var root = document.getElementById("pc-app");
    if (!root || !UI || !store) return;
    var pageKey = config.storageKey;
    var records = store.ensureRecords(pageKey, config.seed || []);
    var state = { page: 1, pageSize: 10, selectedId: null, activeTab: (config.tabs && config.tabs[0] && config.tabs[0].id) || "base", query: {}, checked: {} };
    config.filters.forEach(function (f) { state.query[f.name] = f.default || ""; });
    if (records[0]) state.selectedId = records[0].id;

    function all() { return store.records(pageKey); }
    function current() {
      return all().filter(function (r) { return r.id === state.selectedId; })[0] || null;
    }
    function filtered() {
      return all().filter(function (r) {
        return config.filters.every(function (f) {
          var q = String(state.query[f.name] == null ? "" : state.query[f.name]).trim().toLowerCase();
          if (!q) return true;
          var v = f.match ? f.match(r) : r[f.name];
          return String(v == null ? "" : v).toLowerCase().indexOf(q) >= 0;
        });
      });
    }
    function paged(list) {
      var start = (state.page - 1) * state.pageSize;
      return list.slice(start, start + state.pageSize);
    }
    function saveQuery() {
      config.filters.forEach(function (f) {
        var el = root.querySelector('[data-query="' + f.name + '"]');
        if (el) state.query[f.name] = el.value;
      });
      state.page = 1;
    }
    function queryHtml() {
      return config.filters.map(function (f) {
        var val = state.query[f.name] || "";
        var control;
        if (f.type === "select") {
          control = '<select data-query="' + f.name + '"><option value="">' + UI.esc(f.placeholder || "请选择") + "</option>" +
            f.options.map(function (o) {
              var v = typeof o === "object" ? o.value : o, t = typeof o === "object" ? o.label : o;
              return '<option value="' + UI.esc(v) + '"' + (v === val ? " selected" : "") + ">" + UI.esc(t) + "</option>";
            }).join("") + "</select>";
        } else {
          control = '<input class="' + (f.type === "date" ? "pc-date" : "") + '" type="' + (f.type || "text") +
            '" data-query="' + f.name + '" value="' + UI.esc(val) + '" placeholder="' + UI.esc(f.placeholder || "请输入") + '">';
        }
        return '<div class="field"><span>' + UI.esc(f.label) + "</span>" + control + "</div>";
      }).join("");
    }
    function toolbarHtml() {
      return '<section class="card pc-filter-card"><div class="pc-filters">' + queryHtml() +
        '<button type="button" class="btn primary" data-action="search">搜索</button>' +
        '<button type="button" class="btn" data-action="reset">重置</button>' +
        (config.doc ? '<button type="button" class="btn" data-doc="' + UI.esc(config.doc) + '">需求文档</button>' : "") +
        '<span class="grow"></span>' +
        (config.showAdd === false ? "" : '<button type="button" class="btn primary" data-action="add">+ 新增</button>') +
        (config.toolbarActions || []).map(function (a) {
          return '<button type="button" class="btn' + (a.primary ? " primary" : "") + '" data-action="' + UI.esc(a.id) + '">' + UI.esc(a.label) + "</button>";
        }).join("") +
        (config.audit === false ? "" : '<button type="button" class="btn" data-action="batch-audit">批量审核</button>') +
        (config.showExport ? '<button type="button" class="btn" data-action="export">导出</button>' : "") + "</div></section>";
    }
    function recordCard(r) {
      var lines = config.cardLines.map(function (line) {
        var v = typeof line.value === "function" ? line.value(r) : r[line.key];
        return '<div class="pc-record-line">' + (line.label ? UI.esc(line.label) + "：" : "") + UI.esc(v || "—") + "</div>";
      }).join("");
      var title = config.cardTitle(r);
      var status = config.statusValue ? config.statusValue(r) : config.statusField ? r[config.statusField] : r.audit;
      var avatar = r.photo ? '<img src="' + UI.esc(r.photo) + '" alt="">' : UI.esc(String(r.avatar || title || "?").slice(0, 1));
      return '<article class="pc-record' + (r.id === state.selectedId ? " on" : "") + '" data-id="' + UI.esc(r.id) + '">' +
        '<div class="pc-record-check"><input type="checkbox" data-check="' + UI.esc(r.id) + '"' + (state.checked[r.id] ? " checked" : "") + ' aria-label="选择记录"></div>' +
        '<div class="pc-avatar">' + avatar + "</div>" +
        '<div class="pc-record-main"><div class="pc-record-title" title="' + UI.esc(title) + '">' + UI.esc(title) + "</div>" + lines + "</div>" +
        UI.chip(status) + "</article>";
    }
    function effectiveStatus(r) {
      return config.statusValue ? config.statusValue(r) : r.audit;
    }
    function canDelete(r) {
      if (config.audit === false) return true;
      if (config.deleteAllowed) return !!config.deleteAllowed(r);
      return window.UiStandard ? window.UiStandard.canonical(effectiveStatus(r)) === "不通过" : effectiveStatus(r) === "不通过";
    }
    function actionsHtml(r) {
      if (!r) return "";
      var ids = [];
      var status = effectiveStatus(r);
      if (config.audit !== false && window.UiStandard) {
        ids = window.UiStandard.actionsFor(status, { capabilities: { del: true } }).map(function (a) { return a.id; });
      } else if (config.audit !== false) {
        ids = status === "已审核" ? ["cancelAudit"] : status === "不通过" ? ["audit", "del"] : status === "待审核" ? ["edit", "audit"] : [];
      } else {
        ids = ["edit"];
      }
      var html = "";
      ids.forEach(function (id) {
        if (id === "del") return;
        var label = id === "edit" ? "编辑" : id === "audit" ? "审核" : id === "cancelAudit" ? "取消审核" : id;
        html += '<button type="button" class="btn ' + (id === "edit" ? "primary" : "") + '" data-record-action="' + id + '">' + label + "</button>";
      });
      (config.extraActions || []).forEach(function (a) {
        if (a.show && !a.show(r)) return;
        html += '<button type="button" class="btn" data-record-action="' + UI.esc(a.id) + '">' + UI.esc(a.label) + "</button>";
      });
      if (canDelete(r)) {
        html += '<button type="button" class="btn danger" data-record-action="del">删除</button>';
      }
      return html;
    }
    function infoHtml(r) {
      return '<h3 class="pc-sec">' + UI.esc(config.infoTitle || "基本信息") + "</h3>" +
        '<div class="pc-info-grid">' + config.infoFields.map(function (f) {
          var v = typeof f.value === "function" ? f.value(r) : r[f.key];
          return '<div class="pc-info-item"><label>' + UI.esc(f.label) + "</label><b>" + UI.esc(v == null || v === "" ? "—" : v) + "</b></div>";
        }).join("") + "</div>";
    }
    function logsHtml(r) {
      var logs = r.logs || [];
      return '<h3 class="pc-sec">操作日志</h3><div class="pc-log-list">' +
        '<div class="pc-log-row head"><span>时间</span><span>操作</span><span>原状态</span><span>新状态</span><span>意见 / 操作人</span></div>' +
        (logs.length ? logs.map(function (l) {
          return '<div class="pc-log-row"><span>' + UI.esc(l.time) + "</span><span>" + UI.esc(l.action) + "</span><span>" +
            UI.esc(l.from) + "</span><span>" + UI.esc(l.to) + "</span><span>" + UI.esc(l.opinion || "—") + " / " + UI.esc(l.operator) + "</span></div>";
        }).join("") : '<div class="pc-empty-detail">暂无操作日志</div>') + "</div>";
    }
    function detailHtml(r) {
      if (!r) return '<div class="pc-detail"><div class="pc-empty-detail">请选择左侧记录</div></div>';
      var tabs = config.tabs || [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }];
      var body;
      if (state.activeTab === "log") body = logsHtml(r);
      else if (state.activeTab === "base" || !config.renderTab) body = infoHtml(r) + (config.afterInfo ? config.afterInfo(r) : "");
      else body = config.renderTab(r, state.activeTab, { refresh: render });
      return '<section class="pc-detail"><div class="pc-detail-head"><div class="pc-detail-tabs">' +
        tabs.map(function (t) {
          return '<button type="button" class="pc-detail-tab' + (state.activeTab === t.id ? " on" : "") + '" data-tab="' + t.id + '">' + UI.esc(t.label) + "</button>";
        }).join("") + '</div><div class="pc-detail-actions">' + actionsHtml(r) + "</div></div>" +
        '<div class="pc-detail-body">' + body + "</div></section>";
    }
    function render() {
      var list = filtered();
      var pageList = paged(list);
      if ((!current() || !list.some(function (r) { return r.id === state.selectedId; })) && list[0]) state.selectedId = list[0].id;
      if (!list.length) state.selectedId = null;
      root.innerHTML = toolbarHtml() +
        '<div class="pc-table-meta"><span>共 ' + list.length + ' 条数据</span><span class="pc-selected">已选：' +
        Object.keys(state.checked).filter(function (id) { return state.checked[id]; }).length + "</span>" +
        '<button type="button" class="link" data-action="clear-checks" style="border:0;background:transparent">清空选项</button>' +
        '<span class="grow"></span><span>点击卡片查看详情</span></div>' +
        '<div class="pc-master"><div><div class="pc-record-list">' +
        (pageList.length ? pageList.map(recordCard).join("") : '<div class="empty">暂无数据</div>') +
        '</div><div class="pc-pager" id="pc-pager"></div></div><div id="pc-detail-host">' + detailHtml(current()) + "</div></div>";
      UI.pager(root.querySelector("#pc-pager"), state, list.length, render);
      if (config.onRender) config.onRender(root, current(render), render);
    }
    function persistForm(data, r) {
      var isEdit = !!r;
      if (config.validateSave) {
        var msg = config.validateSave(data, r, all());
        if (msg) return { ok: false, message: msg };
      }
      if (isEdit) data.id = r.id;
      else {
        data.id = config.newId ? config.newId(data) : (config.idPrefix || "R") + Date.now();
        data.audit = config.newStatus || "待审核";
      }
      var res = store.saveRecord(pageKey, data);
      if (!res.ok) return res;
      state.selectedId = res.record.id;
      state.activeTab = (config.tabs && config.tabs[0] && config.tabs[0].id) || "base";
      state.page = 1;
      render();
      UI.toast(isEdit ? "保存成功" : "新增成功");
      if (config.onSaved) config.onSaved(res.record, isEdit);
      return res;
    }
    function openForm(r) {
      if (config.customForm) { config.customForm(r, persistForm); return; }
      var isEdit = !!r;
      var values = r || {};
      UI.formModal({
        title: isEdit ? (config.editTitle || "编辑") : (config.addTitle || "新增"),
        wide: config.formWide, side: config.formSide, columns: config.formColumns || 2,
        fields: config.formFields, values: values, mode: isEdit ? "edit" : "add",
        onSubmit: function (data) {
          if (config.validateSave) {
            var msg = config.validateSave(data, r, all());
            if (msg) { UI.toast(msg, true); return false; }
          }
          if (isEdit) data.id = r.id;
          else {
            data.id = config.newId ? config.newId(data) : (config.idPrefix || "R") + Date.now();
            data.audit = config.newStatus || "待审核";
          }
          var res = store.saveRecord(pageKey, data);
          if (!res.ok) { UI.toast(res.message, true); return false; }
          state.selectedId = res.record.id;
          state.activeTab = (config.tabs && config.tabs[0] && config.tabs[0].id) || "base";
          state.page = 1;
          render();
          UI.toast(isEdit ? "保存成功" : "新增成功");
          if (config.onSaved) config.onSaved(res.record, isEdit);
        }
      });
    }
    function auditIds(ids) {
      var selected = ids.map(function (id) { return all().filter(function (r) { return r.id === id; })[0]; });
      var eligible = [], skipDetails = [];
      selected.forEach(function (r, index) {
        var status = r && (window.UiStandard ? window.UiStandard.canonical(effectiveStatus(r)) : effectiveStatus(r));
        if (r && (status === "待审核" || status === "不通过")) { eligible.push(r); return; }
        var reason = !r ? "记录不存在或已删除" : status === "已审核" ? "已审核；如需修改，请先取消审核" : "当前状态“" + (status || "未知") + "”不可审核";
        skipDetails.push({ label: r ? (r.code || r.no || r.name || r.id) : (ids[index] || "未知记录"), reason: reason });
      });
      var skipped = skipDetails.length;
      if (!eligible.length) {
        UI.modal({
          title: "没有可审核记录",
          body: '<div class="pc-audit-skip-list"><b>所选记录均不会被审核：</b>' + skipDetails.map(function (x) {
            return '<div><span>' + UI.esc(x.label) + '</span><em>' + UI.esc(x.reason) + "</em></div>";
          }).join("") + "</div>",
          footer: '<button type="button" class="btn primary" data-pc-close>知道了</button>'
        });
        return;
      }
      UI.audit({
        count: ids.length, skip: skipped, skipDetails: skipDetails,
        onSubmit: function (pass, opinion) {
          var ok = 0, failures = [];
          eligible.forEach(function (r) {
            var res = store.transitionRecord(pageKey, r.id, "audit", { pass: pass, opinion: opinion });
            if (res.ok) ok++;
            else failures.push({ label: r.code || r.no || r.name || r.id, reason: res.message });
          });
          state.checked = {};
          render();
          var message = "已处理 " + ok + " 条" + (skipped ? "，审核前跳过 " + skipped + " 条" : "") + (failures.length ? "，失败 " + failures.length + " 条" : "");
          UI.toast(message, !!failures.length);
          if (failures.length) {
            UI.modal({
              title: "部分记录未完成审核",
              body: '<div class="pc-audit-skip-list">' + failures.map(function (x) {
                return '<div><span>' + UI.esc(x.label) + '</span><em>' + UI.esc(x.reason) + "</em></div>";
              }).join("") + "</div>",
              footer: '<button type="button" class="btn primary" data-pc-close>知道了</button>'
            });
            return false;
          }
        }
      });
    }
    function deleteRecord(r) {
      if (!canDelete(r)) {
        UI.toast(config.audit === false ? "当前记录不可删除" : "只有审核不通过的记录可以删除", true);
        return;
      }
      UI.confirm({
        title: "删除确认", danger: true, okText: "删除",
        content: "确定删除「" + config.cardTitle(r) + "」吗？此操作仅影响当前原型。",
        onConfirm: function () {
          var res = store.transitionRecord(pageKey, r.id, "delete", { requireRejected: config.audit !== false && !config.deleteAllowed });
          if (!res.ok) { UI.toast(res.message, true); return false; }
          state.selectedId = null;
          delete state.checked[r.id];
          render(); UI.toast("已删除");
        }
      });
    }
    function handleRecordAction(action, r) {
      if (action === "edit") {
        if (config.audit !== false && !config.allowEdit) {
          var status = window.UiStandard ? window.UiStandard.canonical(effectiveStatus(r)) : effectiveStatus(r);
          if (status !== "待审核") { UI.toast("只有待审核记录可以编辑；如需修改已审核记录，请先取消审核", true); return; }
        }
        openForm(r);
      }
      else if (action === "audit") auditIds([r.id]);
      else if (action === "cancelAudit") {
        var currentStatus = window.UiStandard ? window.UiStandard.canonical(effectiveStatus(r)) : effectiveStatus(r);
        if (currentStatus !== "已审核") { UI.toast("只有已审核记录可以取消审核", true); return; }
        UI.confirm({
          title: "取消审核提示", okText: "确定取消审核",
          content: "是否确认对「" + config.cardTitle(r) + "」取消审核？取消后状态变为“不通过”，需重新审核。",
          onConfirm: function () {
            var res = store.transitionRecord(pageKey, r.id, "cancelAudit", {});
            if (!res.ok) { UI.toast(res.message, true); return false; }
            render(); UI.toast(res.message || "取消审核完成");
          }
        });
      } else if (action === "del") deleteRecord(r);
      else if (config.onAction) config.onAction(action, r, { render: render, openForm: openForm, toast: UI.toast, confirm: UI.confirm });
    }

    root.addEventListener("click", function (e) {
      var docBtn = e.target.closest("[data-doc]");
      if (docBtn) return; // 文档抽屉由公共脚本处理
      var actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        var action = actionEl.getAttribute("data-action");
        if (action === "search") { saveQuery(); render(); }
        else if (action === "reset") {
          config.filters.forEach(function (f) { state.query[f.name] = f.default || ""; });
          state.page = 1; render();
        } else if (action === "add") openForm(null);
        else if (action === "batch-audit") {
          var ids = Object.keys(state.checked).filter(function (id) { return state.checked[id]; });
          if (!ids.length) UI.toast("请先勾选需要审核的记录", true);
          else auditIds(ids);
        } else if (action === "clear-checks") { state.checked = {}; render(); }
        else if (action === "export") {
          UI.downloadCsv((config.exportName || config.title || "导出") + ".csv", config.exportColumns || config.infoFields, filtered());
          UI.toast("已导出当前筛选结果");
        } else if (config.onToolbarAction) {
          config.onToolbarAction(action, { render: render, records: all, filtered: filtered });
        }
        return;
      }
      var recAction = e.target.closest("[data-record-action]");
      if (recAction) {
        var r = current();
        if (r) handleRecordAction(recAction.getAttribute("data-record-action"), r);
        return;
      }
      var tab = e.target.closest("[data-tab]");
      if (tab) { state.activeTab = tab.getAttribute("data-tab"); render(); return; }
      var check = e.target.closest("[data-check]");
      if (check) {
        state.checked[check.getAttribute("data-check")] = check.checked;
        var meta = root.querySelector(".pc-selected");
        if (meta) meta.textContent = "已选：" + Object.keys(state.checked).filter(function (id) { return state.checked[id]; }).length;
        return;
      }
      var card = e.target.closest(".pc-record[data-id]");
      if (card) {
        state.selectedId = card.getAttribute("data-id");
        state.activeTab = (config.tabs && config.tabs[0] && config.tabs[0].id) || "base";
        render();
      }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-query]")) { saveQuery(); render(); }
    });
    render();
    return { render: render, records: all, current: current, select: function (id) { state.selectedId = id; render(); } };
  }

  window.ProtoRecordPage = { init: init };
})();
