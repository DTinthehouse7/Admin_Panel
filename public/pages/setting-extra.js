/* 系统设置补充页：部门组织 / 人事档案 / 其他公司 / 工艺管理 / 公告设置。
 * 仅在当前页面复用 ProtoRecordPage、ProtoStore 与 ProtoUI，不修改公共组件。 */
(function () {
  "use strict";

  var UI = window.ProtoUI;
  var store = window.ProtoStore;
  if (!UI || !store || !window.ProtoRecordPage) return;

  var DOC = "setting-extra";
  var OPERATOR = "演示用户";

  function esc(v) { return UI.esc(v == null || v === "" ? "—" : v); }
  function boolText(v, yes, no) { return v ? (yes || "是") : (no || "否"); }
  function now() {
    var d = new Date();
    function p(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " +
      p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }
  function combined(keys) {
    return function (r) {
      return keys.map(function (k) { return typeof k === "function" ? k(r) : r[k]; }).join(" ");
    };
  }
  function exact(key) {
    return function (r) { return r[key]; };
  }
  function uniqueName(message) {
    return function (data, old, list) {
      if (list.some(function (r) { return r.name === data.name && (!old || r.id !== old.id); })) {
        return message;
      }
      return "";
    };
  }

  /* 状态色只作用于当前文档，不改 ui-standard / proto-ui 公共实现。 */
  var originalChip = UI.chip;
  var chipTones = {
    "在职": "green", "试用期": "blue", "离职": "gray",
    "启用": "green", "禁用": "gray", "冻结": "red",
    "草稿": "gray", "待发": "orange", "已发": "green"
  };
  UI.chip = function (status) {
    if (chipTones[status]) {
      return '<span class="pc-chip pc-chip-' + chipTones[status] + '">' + UI.esc(status) + "</span>";
    }
    return originalChip(status);
  };

  function injectStyle() {
    if (document.getElementById("se-extra-style")) return;
    var style = document.createElement("style");
    style.id = "se-extra-style";
    style.textContent =
      ".se-form-note{margin:-2px 0 14px;padding:8px 10px;background:#f5f8fc;color:#66758a;line-height:1.7}" +
      ".se-form-section{grid-column:1/-1;margin:8px 0 -2px;padding:7px 10px;border-left:3px solid #2f76cc;background:#f3f7fc;color:#25364d;font-weight:600}" +
      ".se-form-section:first-child{margin-top:0}" +
      ".se-content{padding:14px 16px;border:1px solid #e1e7ef;background:#fff;color:#334258;line-height:1.9;white-space:pre-wrap;word-break:break-word}" +
      ".se-content-empty{color:#8a96a8;text-align:center}" +
      ".se-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;margin:0 0 20px;border:1px solid #e1e7ef;background:#e1e7ef}" +
      ".se-stat{padding:10px 12px;background:#fff}.se-stat b{display:block;color:#25364d;font-size:16px}.se-stat span{color:#8793a4;font-size:11px}" +
      ".se-subhead{display:flex;align-items:center;gap:10px;margin:18px 0 10px;color:#25364d;font-weight:600}" +
      ".se-subhead:first-child{margin-top:0}.se-subhead .grow{flex:1}" +
      ".se-empty{padding:32px 0;text-align:center;color:#8a96a8}" +
      ".se-muted{color:#8793a4}.se-required-note{color:#b07218}" +
      "@media(max-width:1100px){.se-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}";
    document.head.appendChild(style);
  }

  function historyHtml(r, includeAudit) {
    var logs = (r.logs || []).filter(function (l) {
      if (includeAudit) return true;
      return ["审核", "重新审核", "取消审核"].indexOf(l.action) < 0;
    }).map(function (l) {
      var action = l.action || "操作";
      var from = l.from || "—";
      var to = l.to || "—";
      if (!includeAudit && action === "新增" && to === "待审核") { from = "—"; to = "已新增"; }
      return { time: l.time || "—", action: action, from: from, to: to, opinion: l.opinion || "—", operator: l.operator || OPERATOR };
    });
    return '<h3 class="pc-sec">操作日志</h3><div class="pc-log-list">' +
      '<div class="pc-log-row head"><span>时间</span><span>操作</span><span>原状态</span><span>新状态</span><span>意见 / 操作人</span></div>' +
      (logs.length ? logs.map(function (l) {
        return '<div class="pc-log-row"><span>' + esc(l.time) + "</span><span>" + esc(l.action) + "</span><span>" +
          esc(l.from) + "</span><span>" + esc(l.to) + "</span><span>" + esc(l.opinion) + " / " + esc(l.operator) + "</span></div>";
      }).join("") : '<div class="pc-empty-detail">暂无操作日志</div>') + "</div>";
  }

  function info(fields) {
    return fields;
  }

  /* 共用新增/编辑表单：新增只使用字段默认值和显式父级预设，不携带任何示例行业务值。 */
  function openSharedForm(config, r, persist, preset) {
    var fields = typeof config.formFields === "function" ? config.formFields(r) : config.formFields;
    var values = Object.assign({}, preset || {}, r || {});
    UI.formModal({
      title: r ? (config.editTitle || "编辑") : (config.addTitle || "新增"),
      wide: config.formWide !== false,
      columns: config.formColumns || 2,
      side: config.formSide,
      fields: fields,
      values: values,
      mode: r ? "edit" : "add",
      submitText: config.submitText || "确定",
      onSubmit: function (data) {
        for (var fi = 0; fi < fields.length; fi++) {
          var f = fields[fi];
          if (f.type === "file" && r && !data[f.name]) data[f.name] = r[f.name] || "";
          if (f.type === "number" && data[f.name] !== "") {
            var num = Number(data[f.name]);
            if (!isFinite(num) || (f.min != null && num < f.min) || (f.max != null && num > f.max)) {
              UI.toast(f.label + "请输入有效数字" + (f.min != null ? "，且不小于 " + f.min : ""), true);
              return false;
            }
            data[f.name] = num;
          }
        }
        if (!r) {
          data.createTime = now();
          data.creator = OPERATOR;
          data.updateTime = data.createTime;
          data.updater = OPERATOR;
        } else {
          data.updateTime = now();
          data.updater = OPERATOR;
        }
        var res = persist(data, r || null);
        if (!res.ok) { UI.toast(res.message || "保存失败", true); return false; }
      }
    });
    /* 公共 formModal 当前无返回值，从唯一弹窗宿主获取已渲染节点。 */
    var mask = document.getElementById("pc-global-modal");
    if (!mask) return;

    var grid = mask.querySelector(".pc-form-grid");
    if (grid && grid.parentElement && grid.parentElement.style.gridTemplateColumns) {
      grid.style.gridColumn = "1";
      grid.style.gridRow = "1";
      var sideHost = grid.parentElement.lastElementChild;
      if (sideHost && sideHost !== grid) {
        sideHost.style.gridColumn = "2";
        sideHost.style.gridRow = "1";
      }
    }
    var insertedSections = {};
    fields.forEach(function (f) {
      var node = mask.querySelector('[data-field="' + f.name + '"]');
      if (!node) return;
      var item = node.closest(".pc-form-item");
      if (!item) return;
      if (f.section && !f.side && !insertedSections[f.section]) {
        insertedSections[f.section] = true;
        item.insertAdjacentHTML("beforebegin", '<div class="se-form-section">' + UI.esc(f.section) + "</div>");
      }
      if (f.hidden) item.style.display = "none";
      if (f.showWhen) {
        var controller = mask.querySelector('[data-field="' + f.showWhen.name + '"]');
        var sync = function () {
          var show = !controller || controller.value === f.showWhen.value;
          item.style.display = show ? (f.full ? "grid" : "grid") : "none";
        };
        if (controller) { controller.addEventListener("change", sync); sync(); }
      }
    });
    if (config.formNote && grid) {
      grid.insertAdjacentHTML("beforebegin", '<div class="se-form-note">' + config.formNote + "</div>");
    }

    if (config.contentCounter) {
      var contentNode = mask.querySelector('[data-field="content"]');
      var contentItem = contentNode && contentNode.closest(".pc-form-item");
      if (contentNode && contentItem) {
        contentNode.maxLength = 300;
        var counter = document.createElement("div");
        counter.className = "se-muted";
        counter.style.gridColumn = "2";
        counter.style.textAlign = "right";
        counter.textContent = "已输入 0/300";
        contentItem.appendChild(counter);
        var updateCounter = function () { counter.textContent = "已输入 " + contentNode.value.length + "/300"; };
        contentNode.addEventListener("input", updateCounter);
        updateCounter();
      }
    }

    var submit = mask.querySelector("#pcFormSubmit");
    if (config.formSubmitActions && submit) {
      var submitHandler = submit.onclick;
      var foot = submit.parentNode;
      submit.style.display = "none";
      var select = mask.querySelector('[data-field="sendMode"]');
      config.formSubmitActions.forEach(function (a) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn " + (a.primary ? "primary" : "");
        btn.setAttribute("data-send-mode", a.value);
        btn.textContent = a.label;
        btn.onclick = function () {
          if (select) select.value = a.value;
          submitHandler.call(submit);
        };
        foot.appendChild(btn);
      });
    }
  }

  function confirmDelete(r, config, refresh) {
    var label = config.cardTitle(r);
    var message = config.canDelete ? config.canDelete(r) : "";
    if (message) { UI.toast(message, true); return; }
    UI.confirm({
      title: "删除提示", danger: true, okText: "删除",
      content: config.deleteConfirm ? config.deleteConfirm(r) : '是否确定删除「' + label + '」？删除后不可恢复，请谨慎操作。',
      onConfirm: function () {
        var res = store.transitionRecord(config.storageKey, r.id, "delete");
        if (!res.ok) { UI.toast(res.message, true); return false; }
        UI.toast("已删除");
        refresh();
      }
    });
  }

  function enhance(config) {
    var userOnRender = config.onRender;
    var userOnAction = config.onAction;
    var userToolbar = config.onToolbarAction;
    /* 仅来源中明确存在审核字段/按钮的“其他公司”开启统一审核。 */
    config.audit = config.audit === true;
    config.doc = config.doc || DOC;
    config.showExport = config.showExport !== false;
    config.customForm = function (r, persist) {
      var preset = config.formPreset ? config.formPreset(r) : null;
      openSharedForm(config, r, persist, preset);
    };
    config.onRender = function (root, r, refresh) {
      if (config.addLabel) {
        var addBtn = root.querySelector('[data-action="add"]');
        if (addBtn) addBtn.textContent = config.addLabel;
      }
      if (r && config.canDelete) {
        var del = root.querySelector('[data-record-action="del"]');
        if (del) {
          del.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            confirmDelete(r, config, refresh);
          });
        }
      }
      /* 取消审核统一走 ProtoRecordPage 的确认、状态机和日志，避免重复监听。 */
      if (userOnRender) userOnRender(root, r, refresh);
    };
    config.onAction = function (action, r, api) {
      var toggle = config.toggle;
      if (toggle && (action === "enable" || action === "disable" || action === "freeze" || action === "unfreeze")) {
        var enable = action === "enable" || action === "unfreeze";
        var activeText = enable ? (toggle.enableText || "启用") : (toggle.disableText || "禁用");
        UI.confirm({
          title: activeText + "提示",
          content: (toggle.confirm || "是否确定" + activeText + "「" + config.cardTitle(r) + "」？"),
          okText: "确定",
          onConfirm: function () {
            var field = toggle.field || "enabled";
            r[field] = toggle.inverse ? !enable : enable;
            var res = store.saveRecord(config.storageKey, r);
            if (!res.ok) { UI.toast(res.message, true); return false; }
            UI.toast("已" + activeText);
            api.render();
          }
        });
        return;
      }
      if (userOnAction) userOnAction(action, r, api);
    };
    config.onToolbarAction = function (action, api) {
      if (action === "import") {
        UI.toast("导入模板、字段映射与重复校验规则待确认；原型未读取或上传文件", true);
        return;
      }
      if (userToolbar) userToolbar(action, api);
    };
    return config;
  }

  function toggleActions(enableLabel, disableLabel, enableShow, disableShow) {
    return [
      { id: "enable", label: enableLabel || "启用", show: enableShow || function (r) { return r.enabled === false; } },
      { id: "disable", label: disableLabel || "禁用", show: disableShow || function (r) { return r.enabled !== false; } }
    ];
  }

  function exportColumn(label, key, value) {
    return { label: label, key: key, value: value };
  }

  /* ------------------------------ 部门组织 ------------------------------ */
  var DEPT_KEY = "se-departments";
  var deptSeed = [
    { id: "d-root", name: "太平洋工厂", parentId: "", nature: "工厂", isWorkshop: false, noSchedule: false, enabled: true, sort: 1, accountCount: 0, fixed: true, remark: "初始化显示，不可删除", createTime: "2024-04-01 09:00:00", creator: "系统管理员" },
    { id: "d-prod", name: "生产部", parentId: "d-root", nature: "生产部门", isWorkshop: false, noSchedule: false, enabled: true, sort: 10, accountCount: 3, remark: "", createTime: "2024-04-01 09:10:00", creator: "系统管理员" },
    { id: "d-wax", name: "修蜡车间", parentId: "d-prod", nature: "生产车间", isWorkshop: true, noSchedule: false, enabled: true, sort: 11, accountCount: 8, remark: "", createTime: "2024-04-02 10:20:00", creator: "李红" },
    { id: "d-inject", name: "注蜡组", parentId: "d-wax", nature: "班组", isWorkshop: false, noSchedule: false, enabled: true, sort: 12, accountCount: 4, remark: "", createTime: "2024-04-02 10:30:00", creator: "李红" },
    { id: "d-trim", name: "修拉组", parentId: "d-wax", nature: "班组", isWorkshop: false, noSchedule: false, enabled: true, sort: 13, accountCount: 2, remark: "", createTime: "2024-04-02 10:31:00", creator: "李红" },
    { id: "d-polish", name: "压光车间", parentId: "d-prod", nature: "生产车间", isWorkshop: true, noSchedule: true, enabled: true, sort: 14, accountCount: 0, remark: "无排产发货为原型示例", createTime: "2024-04-03 11:00:00", creator: "李红" },
    { id: "d-oil", name: "油压车间", parentId: "d-prod", nature: "生产车间", isWorkshop: true, noSchedule: false, enabled: false, sort: 15, accountCount: 0, remark: "禁用示例", createTime: "2024-04-03 11:10:00", creator: "李红" },
    { id: "d-admin", name: "行政部", parentId: "d-root", nature: "职能部门", isWorkshop: false, noSchedule: false, enabled: true, sort: 20, accountCount: 1, remark: "", createTime: "2024-04-01 09:20:00", creator: "系统管理员" }
  ];
  var deptPresetParent = null;

  function deptPath(r) {
    var list = store.records(DEPT_KEY);
    var parts = [];
    var cur = r;
    var guard = 0;
    while (cur && guard++ < 30) {
      parts.unshift(cur.name);
      cur = list.filter(function (x) { return x.id === cur.parentId; })[0];
    }
    return parts.join(" > ");
  }
  function deptChildren(r) {
    return store.records(DEPT_KEY).filter(function (x) { return x.parentId === r.id; });
  }
  function deptFormFields(r) {
    var list = store.records(DEPT_KEY);
    var excluded = {};
    if (r) {
      excluded[r.id] = true;
      var changed = true;
      while (changed) {
        changed = false;
        list.forEach(function (x) {
          if (x.parentId && excluded[x.parentId] && !excluded[x.id]) { excluded[x.id] = true; changed = true; }
        });
      }
    }
    var options = list.filter(function (x) { return !excluded[x.id]; }).map(function (x) {
      return { value: x.id, label: deptPath(x) };
    });
    return [
      { name: "name", label: "组织名称", required: true, section: "组织信息" },
      { name: "parentId", label: "上级组织", type: "select", options: options, placeholder: "不选则为顶级组织" },
      { name: "nature", label: "部门性质", type: "select", options: ["工厂", "生产部门", "生产车间", "职能部门", "班组"], required: true },
      { name: "sort", label: "排序号", type: "number", default: 0 },
      { name: "isWorkshop", label: "是否为生产车间", type: "switch", default: false },
      { name: "noSchedule", label: "无排产发货", type: "switch", default: false },
      { name: "enabled", label: "组织状态", type: "switch", default: true },
      { name: "remark", label: "备注", type: "textarea", full: true }
    ];
  }
  function initDepartment() {
    store.ensureRecords(DEPT_KEY, deptSeed);
    var config = enhance({
      title: "部门组织", storageKey: DEPT_KEY, seed: deptSeed, idPrefix: "dept-",
      addTitle: "新增/编辑组织", editTitle: "新增/编辑组织", addLabel: "+ 添加",
      filters: [
        { name: "keyword", label: "组织名称", placeholder: "请输入组织名称", match: combined(["name", "remark", deptPath]) },
        { name: "nature", label: "部门性质", type: "select", options: ["工厂", "生产部门", "生产车间", "职能部门", "班组"], match: exact("nature") },
        { name: "enabled", label: "组织状态", type: "select", options: ["启用", "禁用"], match: function (r) { return r.enabled ? "启用" : "禁用"; } }
      ],
      cardTitle: function (r) { return r.name; },
      cardLines: [
        { label: "组织路径", value: deptPath },
        { label: "部门性质", value: function (r) { return r.nature || "—"; } }
      ],
      statusValue: function (r) { return r.enabled ? "启用" : "禁用"; },
      infoTitle: "组织信息",
      infoFields: [
        { label: "组织名称", key: "name" }, { label: "部门性质", key: "nature" },
        { label: "组织状态", value: function (r) { return r.enabled ? "启用" : "禁用"; } },
        { label: "上级组织", value: function (r) { var p = store.records(DEPT_KEY).filter(function (x) { return x.id === r.parentId; })[0]; return p ? p.name : "顶级组织"; } },
        { label: "组织路径", value: deptPath }, { label: "排序号", key: "sort" },
        { label: "是否生产车间", value: function (r) { return boolText(r.isWorkshop); } },
        { label: "无排产发货", value: function (r) { return boolText(r.noSchedule); } },
        { label: "关联账号数（示例）", key: "accountCount" },
        { label: "创建时间", key: "createTime" }, { label: "创建人", key: "creator" },
        { label: "备注", key: "remark" }
      ],
      tabs: [{ id: "base", label: "基本信息" }, { id: "children", label: "下级组织" }, { id: "history", label: "操作日志" }],
      renderTab: function (r, tab) {
        if (tab === "history") return historyHtml(r, false);
        var list = deptChildren(r);
        return '<h3 class="pc-sec">下级组织</h3><div class="twrap"><table><thead><tr><th>组织名称</th><th>部门性质</th><th>组织状态</th><th>排序号</th></tr></thead><tbody>' +
          (list.length ? list.map(function (x) {
            return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.nature) + "</td><td>" + (x.enabled ? "启用" : "禁用") + "</td><td>" + esc(x.sort) + "</td></tr>";
          }).join("") : '<tr><td colspan="4"><div class="se-empty">暂无下级组织</div></td></tr>') +
          "</tbody></table></div>";
      },
      formFields: deptFormFields,
      formPreset: function (r) {
        var parent = r ? "" : deptPresetParent;
        deptPresetParent = null;
        return parent ? { parentId: parent } : null;
      },
      formNote: "组织编码、层级数量及禁用后的业务联动规则未在原页面完整说明，当前仅维护原型字段。",
      validateSave: function (data, old, list) {
        if (!data.name) return "请填写组织名称";
        if (list.some(function (r) { return r.name === data.name && (!old || r.id !== old.id); })) return "同级或全组织名称重复规则待确认；原型暂按全组织不可重名处理";
        if (data.parentId && old && data.parentId === old.id) return "上级组织不能选择自己";
        return "";
      },
      canDelete: function (r) {
        if (r.fixed || r.id === "d-root") return "初始化组织不可删除";
        if (deptChildren(r).length) return "该组织存在下级组织，请先处理下级组织后再删除";
        if (Number(r.accountCount) > 0) return "该组织已关联账号，不能删除（原型示例校验）";
        return "";
      },
      deleteConfirm: function (r) { return '是否确定删除“' + r.name + '”这个组织？组织若绑定账号后不可删除。'; },
      toggle: { field: "enabled", enableText: "启用", disableText: "禁用", confirm: "是否禁用该部门组织？原型不会自动停用下级组织或关联账号。" },
      extraActions: [{ id: "add-child", label: "添加子级" }].concat(toggleActions()),
      onAction: function (action, r, api) {
        if (action === "add-child") {
          deptPresetParent = r.id;
          api.openForm(null);
          deptPresetParent = null;
        }
      },
      exportColumns: [
        exportColumn("组织名称", "name"), exportColumn("组织路径", null, deptPath),
        exportColumn("部门性质", "nature"), exportColumn("组织状态", null, function (r) { return r.enabled ? "启用" : "禁用"; }),
        exportColumn("是否生产车间", null, function (r) { return boolText(r.isWorkshop); }),
        exportColumn("无排产发货", null, function (r) { return boolText(r.noSchedule); }),
        exportColumn("排序号", "sort"), exportColumn("备注", "remark")
      ]
    });
    window.ProtoRecordPage.init(config);
  }

  /* ------------------------------ 人事档案 ------------------------------ */
  var HR_KEY = "se-employees";
  var hrSeed = [
    { id: "hr-ylj", empNo: "ASHC0020", name: "周八", gender: "男", phone: "13760835094", department: "生产部 > 油压车间", position: "主管", employeeType: "全职", personStatus: "在职", accountFrozen: false, entryDate: "2020-05-05", plannedRegularDate: "2020-08-05", actualRegularDate: "2020-07-05", contractType: "劳动合同", contractStart: "2024-07-05", contractEnd: "2026-07-04", contractYears: "2年", renewalCount: 1, contractSalary: 6500, actualSalary: 12000, ethnicity: "汉族", nativePlace: "湖北省/荆州市", birthDate: "1990-03-08", marital: "已婚", idNo: "421022199003605656", idValidUntil: "2029-05-05", currentAddress: "深圳龙华区阳台大厦", idAddress: "湖北省荆州市公安县23号", email: "935804240@qq.com", socialNo: "DA5632", emergencyName: "姚小平", emergencyPhone: "13565659877", bankName: "建设银行", bankAccount: "6217007200119332867", bankBranch: "龙华支行", bankType: "I类卡", education: "本科", educationType: "统招", major: "计算机科学技术", school: "武汉大学", remark: "", createTime: "2024-05-05 14:22:12", creator: "系统管理员" },
    { id: "hr-wxc", empNo: "ASHC0029", name: "王晓翠", gender: "女", phone: "13565665630", department: "生产部 > 压光车间", position: "文员", employeeType: "全职", personStatus: "在职", accountFrozen: false, entryDate: "2022-07-05", plannedRegularDate: "2022-10-05", actualRegularDate: "2022-09-05", contractType: "正式合同", contractStart: "2024-07-05", contractEnd: "2026-07-04", contractYears: "2年", renewalCount: 0, contractSalary: 6000, actualSalary: 7500, ethnicity: "汉族", nativePlace: "湖北省/荆州市", birthDate: "1995-06-12", marital: "未婚", idNo: "", idValidUntil: "", currentAddress: "深圳市龙华区", idAddress: "", email: "", socialNo: "", emergencyName: "", emergencyPhone: "", bankName: "", bankAccount: "", bankBranch: "", bankType: "", education: "大专", educationType: "成人考试", major: "", school: "", remark: "", createTime: "2024-06-11 09:20:00", creator: "张三" },
    { id: "hr-wxw", empNo: "ASHC0031", name: "王晓伟", gender: "男", phone: "13565659877", department: "生产部 > 修蜡车间 > 注蜡组", position: "技术员工", employeeType: "全职", personStatus: "试用期", accountFrozen: false, entryDate: "2026-11-18", plannedRegularDate: "2027-02-18", actualRegularDate: "", contractType: "劳动合同", contractStart: "2026-11-18", contractEnd: "2029-11-17", contractYears: "3年", renewalCount: 0, contractSalary: 7000, actualSalary: 7000, ethnicity: "汉族", nativePlace: "荆州", birthDate: "", marital: "未婚", idNo: "", idValidUntil: "", currentAddress: "", idAddress: "", email: "", socialNo: "", emergencyName: "王建国", emergencyPhone: "13600001111", bankName: "", bankAccount: "", bankBranch: "", bankType: "", education: "高中", educationType: "统招", major: "", school: "", remark: "试用期示例", createTime: "2026-11-18 10:00:00", creator: "张三" },
    { id: "hr-zs", empNo: "ASHC0042", name: "张士", gender: "男", phone: "13700001122", department: "行政部", position: "普通员工", employeeType: "兼职", personStatus: "离职", accountFrozen: true, entryDate: "2021-03-01", plannedRegularDate: "2021-06-01", actualRegularDate: "2021-05-20", contractType: "临时用工合同", contractStart: "2023-03-01", contractEnd: "2024-02-29", contractYears: "1年", renewalCount: 1, contractSalary: 0, actualSalary: 0, ethnicity: "回族", nativePlace: "", birthDate: "", marital: "已婚", idNo: "", idValidUntil: "", currentAddress: "", idAddress: "", email: "", socialNo: "", emergencyName: "", emergencyPhone: "", bankName: "", bankAccount: "", bankBranch: "", bankType: "", education: "", educationType: "", major: "", school: "", remark: "离职与冻结示例", createTime: "2024-03-01 11:00:00", creator: "系统管理员" }
  ];
  function initHr() {
    var config = enhance({
      title: "人事档案", storageKey: HR_KEY, seed: hrSeed, idPrefix: "hr-",
      addTitle: "新增/编辑人事档案", editTitle: "新增/编辑人事档案", formWide: true,
      addLabel: "+ 新增档案",
      filters: [
        { name: "keyword", label: "人员信息", placeholder: "姓名 / 工号 / 手机号", match: combined(["name", "empNo", "phone", "idNo"]) },
        { name: "department", label: "所在部门", type: "select", options: ["生产部 > 油压车间", "生产部 > 压光车间", "生产部 > 修蜡车间 > 注蜡组", "行政部"], match: exact("department") },
        { name: "personStatus", label: "人员状态", type: "select", options: ["在职", "试用期", "离职"], match: exact("personStatus") },
        { name: "employeeType", label: "员工类型", type: "select", options: ["全职", "兼职", "临时工", "其他"], match: exact("employeeType") },
        { name: "entryDate", label: "入职日期", type: "date", match: function (r) { return r.entryDate || ""; } }
      ],
      cardTitle: function (r) { return r.name + "（" + r.empNo + "）"; },
      cardLines: [
        { label: "手机号码", key: "phone" },
        { label: "所在部门", key: "department" },
        { label: "职位 / 员工类型", value: function (r) { return [r.position, r.employeeType].filter(Boolean).join(" / "); } }
      ],
      statusValue: function (r) { return r.accountFrozen ? "冻结" : r.personStatus; },
      infoTitle: "人员信息",
      infoFields: info([
        { label: "工号", key: "empNo" }, { label: "姓名", key: "name" }, { label: "性别", key: "gender" },
        { label: "手机号码", key: "phone" }, { label: "邮箱", key: "email" }, { label: "出生日期", key: "birthDate" },
        { label: "民族", key: "ethnicity" }, { label: "婚姻状况", key: "marital" }, { label: "籍贯", key: "nativePlace" },
        { label: "身份证号码", key: "idNo" }, { label: "身份证有效期", key: "idValidUntil" }, { label: "个人社保号", key: "socialNo" },
        { label: "身份证地址", key: "idAddress" }, { label: "现居地址", key: "currentAddress" },
        { label: "紧急联系人", key: "emergencyName" }, { label: "紧急联系人电话", key: "emergencyPhone" },
        { label: "创建时间", key: "createTime" }, { label: "备注", key: "remark" }
      ]),
      tabs: [{ id: "base", label: "基本信息" }, { id: "job", label: "入职与合同" }, { id: "bank", label: "开户与学历" }, { id: "history", label: "操作日志" }],
      renderTab: function (r, tab) {
        if (tab === "history") return historyHtml(r, false);
        if (tab === "job") {
          var jobFields = [
            ["所属部门", r.department], ["担任岗位", r.position], ["员工类型", r.employeeType], ["人员状态", r.personStatus],
            ["入职日期", r.entryDate], ["计划转正日期", r.plannedRegularDate], ["实际转正日期", r.actualRegularDate],
            ["合同类型", r.contractType], ["合同开始日期", r.contractStart], ["合同结束日期", r.contractEnd],
            ["签署年限", r.contractYears], ["续签次数", r.renewalCount], ["合同薪资", r.contractSalary == null ? "" : "￥" + r.contractSalary + " 元/月"],
            ["实际薪资", r.actualSalary == null ? "" : "￥" + r.actualSalary + " 元/月"]
          ];
          return '<h3 class="pc-sec">入职与合同信息</h3><div class="pc-info-grid">' + jobFields.map(function (x) {
            return '<div class="pc-info-item"><label>' + x[0] + "</label><b>" + esc(x[1]) + "</b></div>";
          }).join("") + '</div><div class="se-form-note">合同续签、转正流程、考勤汇总与薪资计算规则未完整提供，本页仅维护档案字段，不自动计算。</div>';
        }
        var bankFields = [
          ["开户银行", r.bankName], ["银行卡号", r.bankAccount], ["开支支行", r.bankBranch], ["账户类型", r.bankType],
          ["学历", r.education], ["学历类型", r.educationType], ["所学专业", r.major], ["学校 / 学院", r.school]
        ];
        return '<h3 class="pc-sec">开户信息与学历记录</h3><div class="pc-info-grid">' + bankFields.map(function (x) {
          return '<div class="pc-info-item"><label>' + x[0] + "</label><b>" + esc(x[1]) + "</b></div>";
        }).join("") + '</div><div class="se-form-note">工作经历、家庭成员、学历证明、银行卡照片及合同附件的子表增删改尚未接入；文件选择后仅保留文件名，不上传。</div>';
      },
      formFields: [
        { name: "empNo", label: "工号", required: true, section: "基本信息" },
        { name: "name", label: "姓名", required: true },
        { name: "gender", label: "性别", type: "select", options: ["男", "女"] },
        { name: "phone", label: "手机号", required: true, validate: function (v) { return !/^1\d{10}$/.test(v) ? "请输入 11 位手机号码" : ""; } },
        { name: "ethnicity", label: "民族", type: "select", options: ["汉族", "壮族", "满族", "回族", "苗族", "维吾尔族", "土家族", "布依族"] },
        { name: "birthDate", label: "出生日期", type: "date" },
        { name: "marital", label: "婚姻状况", type: "select", options: ["未婚", "已婚"] },
        { name: "nativePlace", label: "籍贯" },
        { name: "idNo", label: "身份证号码", validate: function (v) { return v && !/(^\d{15}$)|(^\d{17}[\dXx]$)/.test(v) ? "请输入 15 或 18 位身份证号" : ""; } },
        { name: "idValidUntil", label: "身份证有效期", type: "date" },
        { name: "idAddress", label: "身份证地址" },
        { name: "currentAddress", label: "现居地址" },
        { name: "email", label: "邮箱", type: "email", validate: function (v) { return v && !/^[^\s@]+@[^\s@]+$/.test(v) ? "邮箱格式不正确" : ""; } },
        { name: "socialNo", label: "个人社保号" },
        { name: "department", label: "所属部门", type: "select", required: true, options: ["生产部 > 油压车间", "生产部 > 压光车间", "生产部 > 修蜡车间 > 注蜡组", "行政部"] },
        { name: "position", label: "担任岗位", type: "select", options: ["总经理", "经理", "主管", "组长", "技术员工", "普通员工", "临时工", "副总裁", "总裁", "领班", "文员"], section: "入职信息" },
        { name: "employeeType", label: "员工类型", type: "select", options: ["全职", "兼职", "临时工", "其他"], default: "全职" },
        { name: "personStatus", label: "人员状态", type: "select", options: ["在职", "试用期", "离职"], default: "在职" },
        { name: "entryDate", label: "入职日期", type: "date" },
        { name: "plannedRegularDate", label: "计划转正时间", type: "date" },
        { name: "actualRegularDate", label: "实际转正时间", type: "date" },
        { name: "contractType", label: "合同类型", type: "select", options: ["正式合同", "劳动合同", "临时用工合同", "实习生合同", "其他"], section: "合同与薪资" },
        { name: "contractStart", label: "合同开始日期", type: "date" },
        { name: "contractEnd", label: "合同结束日期", type: "date" },
        { name: "contractYears", label: "签署年限" },
        { name: "renewalCount", label: "续签次数", type: "number", min: 0 },
        { name: "contractSalary", label: "合同薪资（元/月）", type: "number", min: 0 },
        { name: "actualSalary", label: "实际薪资（元/月）", type: "number", min: 0 },
        { name: "bankName", label: "开户行", section: "开户与紧急联系" },
        { name: "bankAccount", label: "银行卡号" },
        { name: "bankBranch", label: "开支支行" },
        { name: "bankType", label: "账户类型", type: "select", options: ["I类卡", "II类卡", "III类卡", "IV类卡"] },
        { name: "emergencyName", label: "紧急联系人" },
        { name: "emergencyPhone", label: "紧急联系人电话" },
        { name: "education", label: "学历", type: "select", options: ["高中", "大专", "本科", "研究生", "博士"], section: "学历与附件" },
        { name: "educationType", label: "学历类型", type: "select", options: ["统招", "成人考试"] },
        { name: "school", label: "学校 / 学院" },
        { name: "major", label: "所学专业" },
        { name: "idFront", label: "身份证（人像面）", type: "file", side: true },
        { name: "idBack", label: "身份证（国徽面）", type: "file", side: true },
        { name: "facePhoto", label: "人脸照片", type: "file", side: true, accept: "image/*" },
        { name: "signature", label: "签名照片", type: "file", side: true, accept: "image/*" },
        { name: "remark", label: "备注", type: "textarea", full: true }
      ],
      formNote: "新增与编辑共用此空表单。组织、职位、合同与薪酬字典为原型示例；考勤、计件、社保及薪资核算规则待确认。",
      validateSave: function (data, old, list) {
        if (list.some(function (r) { return r.empNo === data.empNo && (!old || r.id !== old.id); })) return "工号已存在，请更换";
        if (data.entryDate && data.plannedRegularDate && data.plannedRegularDate < data.entryDate) return "计划转正日期不能早于入职日期";
        if (data.entryDate && data.actualRegularDate && data.actualRegularDate < data.entryDate) return "实际转正日期不能早于入职日期";
        if (data.contractStart && data.contractEnd && data.contractEnd < data.contractStart) return "合同结束日期不能早于开始日期";
        return "";
      },
      toggle: { field: "accountFrozen", inverse: true, enableText: "解冻", disableText: "冻结", confirm: "是否冻结/解冻该员工的系统账号？原型不执行真实账号禁用。" },
      extraActions: [
        { id: "unfreeze", label: "解冻", show: function (r) { return r.accountFrozen; } },
        { id: "freeze", label: "冻结", show: function (r) { return !r.accountFrozen; } },
        { id: "reset-password", label: "重置密码" },
        { id: "face", label: "录入人脸" }
      ],
      onAction: function (action, r, api) {
        if (action === "reset-password") {
          api.confirm({ title: "重置密码", content: '是否重置“' + r.name + '”的登录密码？原型不会修改真实账号或发送密码。', okText: "确定重置", onConfirm: function () { api.toast("重置密码仅作交互演示"); } });
        }
        if (action === "face") api.toast("人脸识别与摄像头接入待确认；原型不调用摄像设备", true);
      },
      toolbarActions: [{ id: "import", label: "导入" }],
      exportColumns: [
        exportColumn("工号", "empNo"), exportColumn("姓名", "name"), exportColumn("性别", "gender"),
        exportColumn("手机号", "phone"), exportColumn("部门", "department"), exportColumn("岗位", "position"),
        exportColumn("员工类型", "employeeType"), exportColumn("人员状态", "personStatus"),
        exportColumn("账号状态", null, function (r) { return r.accountFrozen ? "冻结" : "正常"; }),
        exportColumn("入职日期", "entryDate"), exportColumn("计划转正日期", "plannedRegularDate"),
        exportColumn("实际转正日期", "actualRegularDate"), exportColumn("合同类型", "contractType"),
        exportColumn("合同开始", "contractStart"), exportColumn("合同结束", "contractEnd"),
        exportColumn("合同薪资", "contractSalary"), exportColumn("实际薪资", "actualSalary"), exportColumn("邮箱", "email")
      ]
    });
    window.ProtoRecordPage.init(config);
  }

  /* ------------------------------ 其他公司 ------------------------------ */
  var COMPANY_KEY = "se-companies";
  var companySeed = [
    { id: "c-longqi", code: "QT001", name: "龙旗珠宝", shortName: "龙旗", creditCode: "910235652D21", legalPerson: "杨晓东", phone: "13765656563", email: "longqi@example.com", address: "深圳市龙华区赤岭路1号", businessStart: "2024-06-01", businessEnd: "2025-06-01", contactName: "卢锋", contactPhone: "13765656563", contactTitle: "总经理", contact2Name: "", contact2Phone: "", contact2Title: "", enabled: true, audit: "已审核", lastTradeAt: "2025-01-01 11:11:11", inboundCount: 1, outboundCount: 1, inboundQty: 20, inboundWeight: 20.66, outboundQty: 10, outboundWeight: 10.55, balanceWeight: 0.44, remark: "", createTime: "2024-05-05 14:22:12", creator: "系统管理员", logs: [{ time: "2024-05-06 10:00:00", action: "审核", from: "待审核", to: "已审核", opinion: "资料齐全", operator: "系统管理员" }], transactions: [
      { type: "对外收货", no: "SH20250101001", productCode: "P1001", productName: "镶嵌样板", spec: "18K金", qty: "10件", weight: "10.55克", time: "2025-01-01 11:11:11", receiver: "王小雷 / 13565656565" },
      { type: "对外发货", no: "FH20250101001", productCode: "P1002", productName: "镶嵌样板", spec: "足金999", qty: "20件", weight: "20.66克", time: "2025-01-01 12:11:11", receiver: "王大雷 / 15898989896" }
    ] },
    { id: "c-lianfeng", code: "QT002", name: "联丰珠宝", shortName: "联丰", creditCode: "91440300MA5F2A1B2C", legalPerson: "李宏毅", phone: "13756565656", email: "lianhf@example.com", address: "深圳市龙岗区南湾街道上李朗社区上李朗工业园", businessStart: "2023-01-01", businessEnd: "2028-12-31", contactName: "李宏毅", contactPhone: "13756565656", contactTitle: "联系人", contact2Name: "", contact2Phone: "", contact2Title: "", enabled: true, audit: "待审核", lastTradeAt: "", inboundCount: 0, outboundCount: 0, inboundQty: 0, inboundWeight: 0, outboundQty: 0, outboundWeight: 0, balanceWeight: 0, remark: "待审核示例", createTime: "2026-12-01 09:30:00", creator: "张三", logs: [], transactions: [] },
    { id: "c-jingzuan", code: "QT003", name: "深圳精钻", shortName: "精钻", creditCode: "91440300MA5G7C3D4E", legalPerson: "王毅至", phone: "13569898653", email: "jingzuan@example.com", address: "深圳市罗湖区水贝一路", businessStart: "2022-03-01", businessEnd: "2027-02-28", contactName: "王毅至", contactPhone: "13569898653", contactTitle: "厂长", contact2Name: "王小飞", contact2Phone: "13656598963", contact2Title: "交收人", enabled: false, audit: "不通过", lastTradeAt: "", inboundCount: 0, outboundCount: 0, inboundQty: 0, inboundWeight: 0, outboundQty: 0, outboundWeight: 0, balanceWeight: 0, remark: "审核资料待补充；冻结示例", createTime: "2026-11-22 15:10:00", creator: "周八", logs: [{ time: "2026-11-23 10:00:00", action: "审核", from: "待审核", to: "不通过", opinion: "营业执照待补充", operator: "系统管理员" }], transactions: [] }
  ];
  function companyStats(r) {
    var items = [
      ["入库笔数", r.inboundCount], ["出库笔数", r.outboundCount], ["最近交易时间", r.lastTradeAt], ["结余重量", (r.balanceWeight || 0) + " 克"],
      ["入库件数", r.inboundQty], ["入库重量", (r.inboundWeight || 0) + " 克"], ["出库件数", r.outboundQty], ["出库重量", (r.outboundWeight || 0) + " 克"]
    ];
    return '<div class="se-stats">' + items.map(function (x) {
      return '<div class="se-stat"><b>' + esc(x[1]) + "</b><span>" + x[0] + "</span></div>";
    }).join("") + "</div>";
  }
  function transactionTable(r) {
    var list = r.transactions || [];
    return '<h3 class="pc-sec">交易 / 交收记录</h3><div class="twrap"><table><thead><tr><th>类型</th><th>流水号</th><th>产品编码</th><th>产品名称</th><th>规格信息</th><th>数量</th><th>净重</th><th>交收时间</th><th>交收人</th></tr></thead><tbody>' +
      (list.length ? list.map(function (x) {
        return "<tr><td>" + esc(x.type) + "</td><td>" + esc(x.no) + "</td><td>" + esc(x.productCode) + "</td><td>" + esc(x.productName) +
          "</td><td>" + esc(x.spec) + "</td><td>" + esc(x.qty) + "</td><td>" + esc(x.weight) + "</td><td>" + esc(x.time) + "</td><td>" + esc(x.receiver) + "</td></tr>";
      }).join("") : '<tr><td colspan="9"><div class="se-empty">暂无交易记录；统计数据由业务单据汇总，原型不自动生成</div></td></tr>') +
      "</tbody></table></div>";
  }
  function initCompany() {
    var config = enhance({
      title: "其他公司", storageKey: COMPANY_KEY, seed: companySeed, idPrefix: "company-", audit: true, confirmCancelAudit: true,
      addTitle: "新增公司", editTitle: "编辑公司", addLabel: "+ 新增公司", formWide: true,
      filters: [
        { name: "keyword", label: "公司名称", placeholder: "公司名称 / 编码 / 联系人", match: combined(["name", "shortName", "code", "creditCode", "contactName", "phone"]) },
        { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"], match: exact("audit") },
        { name: "enabled", label: "启用状态", type: "select", options: ["启用", "冻结"], match: function (r) { return r.enabled ? "启用" : "冻结"; } }
      ],
      cardTitle: function (r) { return r.name; },
      cardLines: [
        { label: "编码", key: "code" },
        { label: "联系人", value: function (r) { return [r.contactName || r.legalPerson, r.contactPhone || r.phone].filter(Boolean).join(" / "); } },
        { label: "地址", key: "address" }
      ],
      statusValue: function (r) { return r.audit; },
      infoTitle: "公司信息",
      afterInfo: companyStats,
      infoFields: [
        { label: "公司编码", key: "code" }, { label: "公司名称", key: "name" }, { label: "公司简称", key: "shortName" },
        { label: "统一社会信用代码", key: "creditCode" }, { label: "公司法人", key: "legalPerson" },
        { label: "联系电话", key: "phone" }, { label: "邮箱号", key: "email" },
        { label: "营业期限", value: function (r) { return [r.businessStart, r.businessEnd].filter(Boolean).join(" 至 "); } },
        { label: "公司地址", key: "address" },
        { label: "联系人1", value: function (r) { return [r.contactName, r.contactTitle, r.contactPhone].filter(Boolean).join(" / "); } },
        { label: "联系人2", value: function (r) { return [r.contact2Name, r.contact2Title, r.contact2Phone].filter(Boolean).join(" / "); } },
        { label: "启用状态", value: function (r) { return r.enabled ? "启用" : "冻结"; } },
        { label: "审核状态", key: "audit" }, { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
        { label: "备注", key: "remark" }
      ],
      tabs: [{ id: "base", label: "基本信息" }, { id: "transactions", label: "交易记录" }, { id: "log", label: "操作日志" }],
      renderTab: function (r, tab) {
        if (tab === "transactions") return transactionTable(r);
        if (tab === "log") return historyHtml(r, true);
        return "";
      },
      formFields: [
        { name: "name", label: "公司名称", required: true, section: "基本信息" },
        { name: "shortName", label: "公司简称" },
        { name: "code", label: "公司编码", required: true },
        { name: "creditCode", label: "统一社会信用代码", required: true },
        { name: "legalPerson", label: "公司法人" }, { name: "phone", label: "联系电话" },
        { name: "email", label: "邮箱号", type: "email", validate: function (v) { return v && !/^[^\s@]+@[^\s@]+$/.test(v) ? "邮箱格式不正确" : ""; } },
        { name: "businessStart", label: "营业期限开始", type: "date" },
        { name: "businessEnd", label: "营业期限截止", type: "date" },
        { name: "address", label: "公司地址", full: true },
        { name: "contactName", label: "联系人1姓名", section: "联系人信息" },
        { name: "contactTitle", label: "联系人1职务" },
        { name: "contactPhone", label: "联系人1手机号" },
        { name: "contact2Name", label: "联系人2姓名" },
        { name: "contact2Title", label: "联系人2职务" },
        { name: "contact2Phone", label: "联系人2手机号" },
        { name: "businessLicense", label: "营业执照", type: "file", side: true },
        { name: "enabled", label: "启用状态", type: "switch", default: true, section: "附件与状态" },
        { name: "remark", label: "备注", type: "textarea", full: true }
      ],
      formNote: "审核、取消审核及批量审核走统一审核状态机；审核通过后发送系统地址、账号和密码的邮件流程未接入。",
      validateSave: function (data, old, list) {
        if (list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); })) return "公司编码已存在";
        if (list.some(function (r) { return r.name === data.name && (!old || r.id !== old.id); })) return "公司名称已存在";
        if (data.businessStart && data.businessEnd && data.businessEnd < data.businessStart) return "营业期限截止日期不能早于开始日期";
        if (data.contactPhone && !/^1\d{10}$|^0\d{2,3}-?\d{7,8}$/.test(data.contactPhone)) return "联系人1电话格式不正确";
        if (data.contact2Phone && !/^1\d{10}$|^0\d{2,3}-?\d{7,8}$/.test(data.contact2Phone)) return "联系人2电话格式不正确";
        return "";
      },
      toggle: { field: "enabled", enableText: "解冻", disableText: "冻结", confirm: "是否冻结/解冻该公司？冻结后的业务拦截与拉黑原因规则待确认。" },
      extraActions: [
        { id: "unfreeze", label: "解冻", show: function (r) { return !r.enabled; } },
        { id: "freeze", label: "冻结", show: function (r) { return r.enabled; } },
        { id: "qrcode", label: "二维码" }, { id: "reset-password", label: "重置密码" }
      ],
      onAction: function (action, r, api) {
        if (action === "qrcode") {
          UI.modal({ title: "扫码添加档案", body: '<div class="se-content" style="text-align:center">原型仅保留二维码入口，不生成真实可扫描二维码。<br>' + UI.esc(r.name) + "</div>", footer: '<button type="button" class="btn" data-pc-close>关闭</button>' });
        }
        if (action === "reset-password") {
          api.confirm({ title: "重置密码", content: '是否重置“' + r.name + '”的系统密码？原型不执行真实重置。', okText: "确定重置", onConfirm: function () { api.toast("重置密码仅作交互演示"); } });
        }
      },
      exportColumns: [
        exportColumn("公司编码", "code"), exportColumn("公司名称", "name"), exportColumn("公司简称", "shortName"),
        exportColumn("统一社会信用代码", "creditCode"), exportColumn("公司法人", "legalPerson"), exportColumn("联系电话", "phone"),
        exportColumn("邮箱", "email"), exportColumn("公司地址", "address"),
        exportColumn("营业期限", null, function (r) { return [r.businessStart, r.businessEnd].filter(Boolean).join(" 至 "); }),
        exportColumn("审核状态", "audit"), exportColumn("启用状态", null, function (r) { return r.enabled ? "启用" : "冻结"; }),
        exportColumn("最近交易时间", "lastTradeAt"), exportColumn("入库笔数", "inboundCount"), exportColumn("出库笔数", "outboundCount"),
        exportColumn("入库件数", "inboundQty"), exportColumn("入库重量", "inboundWeight"), exportColumn("出库件数", "outboundQty"),
        exportColumn("出库重量", "outboundWeight"), exportColumn("结余重量", "balanceWeight")
      ]
    });
    window.ProtoRecordPage.init(config);
  }

  /* ------------------------------ 工艺管理 ------------------------------ */
  var PROCESS_KEY = "se-processes";
  var processSeed = [
    { id: "gy-1001", code: "GY1001", name: "冲剪", processType: "素金", qualityCheck: false, stamp: false, enabled: true, remark: "", createTime: "2024-04-01 12:11:11", creator: "李红", updateTime: "2024-04-01 15:11:15", updater: "陈七" },
    { id: "gy-1002", code: "GY1002", name: "珐琅", processType: "硬金", qualityCheck: true, stamp: false, enabled: true, remark: "", createTime: "2024-04-02 09:20:11", creator: "李红", updateTime: "2024-04-02 09:20:11", updater: "李红" },
    { id: "gy-1003a", code: "GY1003", name: "熔金", processType: "素金", qualityCheck: false, stamp: false, enabled: true, remark: "", createTime: "2024-04-03 10:00:00", creator: "李红", updateTime: "2024-04-03 10:00:00", updater: "李红" },
    { id: "gy-1003b", code: "GY1004", name: "开料", processType: "素金", qualityCheck: false, stamp: true, enabled: true, remark: "原页面重复显示 GY1003，此处编码待确认", createTime: "2024-04-03 10:10:00", creator: "李红", updateTime: "2024-04-03 10:10:00", updater: "李红" },
    { id: "gy-1003c", code: "GY1005", name: "拉线", processType: "素金", qualityCheck: false, stamp: false, enabled: true, remark: "", createTime: "2024-04-03 10:20:00", creator: "李红", updateTime: "2024-04-03 10:20:00", updater: "李红" },
    { id: "gy-1003d", code: "GY1006", name: "飞边", processType: "硬金", qualityCheck: true, stamp: true, enabled: false, remark: "禁用示例", createTime: "2024-04-03 10:30:00", creator: "李红", updateTime: "2024-05-01 11:00:00", updater: "陈七" },
    { id: "gy-1003e", code: "GY1007", name: "过锉", processType: "素金", qualityCheck: false, stamp: false, enabled: true, remark: "", createTime: "2024-04-03 10:40:00", creator: "李红", updateTime: "2024-04-03 10:40:00", updater: "李红" }
  ];
  function initProcess() {
    var config = enhance({
      title: "工艺管理", storageKey: PROCESS_KEY, seed: processSeed, idPrefix: "gy-",
      addTitle: "添加/编辑工艺", editTitle: "添加/编辑工艺", addLabel: "+ 新增工艺",
      filters: [
        { name: "keyword", label: "工艺名称", placeholder: "工艺编码 / 工艺名称", match: combined(["code", "name", "remark"]) },
        { name: "processType", label: "工艺类型", type: "select", options: ["素金", "硬金"], match: exact("processType") },
        { name: "enabled", label: "工序状态", type: "select", options: ["启用", "禁用"], match: function (r) { return r.enabled ? "启用" : "禁用"; } },
        { name: "qualityCheck", label: "是否质检", type: "select", options: ["是", "否"], match: function (r) { return r.qualityCheck ? "是" : "否"; } }
      ],
      cardTitle: function (r) { return r.code + " - " + r.name; },
      cardLines: [
        { label: "工艺类型", key: "processType" },
        { label: "是否质检", value: function (r) { return boolText(r.qualityCheck); } },
        { label: "是否字印", value: function (r) { return boolText(r.stamp); } }
      ],
      statusValue: function (r) { return r.enabled ? "启用" : "禁用"; },
      infoTitle: "工艺信息",
      infoFields: [
        { label: "工艺编码", key: "code" }, { label: "工艺名称", key: "name" },
        { label: "工艺类型", key: "processType" }, { label: "是否字印", value: function (r) { return boolText(r.stamp); } },
        { label: "是否质检", value: function (r) { return boolText(r.qualityCheck); } },
        { label: "工序状态", value: function (r) { return r.enabled ? "启用" : "禁用"; } },
        { label: "创建时间", key: "createTime" }, { label: "创建人", key: "creator" },
        { label: "更新时间", key: "updateTime" }, { label: "更新人", key: "updater" },
        { label: "备注", key: "remark" }
      ],
      tabs: [{ id: "base", label: "基本信息" }, { id: "history", label: "操作日志" }],
      renderTab: function (r, tab) { if (tab === "history") return historyHtml(r, false); return ""; },
      formFields: [
        { name: "code", label: "工艺编码", required: true },
        { name: "name", label: "工艺名称", required: true },
        { name: "processType", label: "工艺类型", type: "select", options: ["素金", "硬金"], required: true },
        { name: "enabled", label: "启用状态", type: "switch", default: true },
        { name: "stamp", label: "字印工序", type: "switch", default: false },
        { name: "qualityCheck", label: "是否质检", type: "switch", default: false },
        { name: "remark", label: "备注", type: "textarea", full: true }
      ],
      formNote: "工艺类型、字印与质检的可选值及其与工序、报价、质检单的联动规则待业务确认。",
      validateSave: function (data, old, list) {
        if (list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); })) return "工艺编码已存在";
        if (list.some(function (r) { return r.name === data.name && (!old || r.id !== old.id); })) return "工艺名称已存在";
        return "";
      },
      toggle: { field: "enabled", enableText: "启用", disableText: "禁用", confirm: "是否启用/禁用该工艺？禁用后对既有工单的影响待确认。" },
      extraActions: toggleActions(),
      toolbarActions: [{ id: "import", label: "导入" }],
      exportColumns: [
        exportColumn("工艺编码", "code"), exportColumn("工艺名称", "name"), exportColumn("工艺类型", "processType"),
        exportColumn("是否字印", null, function (r) { return boolText(r.stamp); }),
        exportColumn("是否质检", null, function (r) { return boolText(r.qualityCheck); }),
        exportColumn("工序状态", null, function (r) { return r.enabled ? "启用" : "禁用"; }),
        exportColumn("创建时间", "createTime"), exportColumn("创建人", "creator"),
        exportColumn("更新时间", "updateTime"), exportColumn("更新人", "updater"), exportColumn("备注", "remark")
      ]
    });
    window.ProtoRecordPage.init(config);
  }

  /* ------------------------------ 公告设置 ------------------------------ */
  var NOTICE_KEY = "se-announcements";
  var noticeSeed = [
    { id: "n-version", title: "版本迭代更新", content: "通告内容如下：\n1. 本次版本更新优化生产流程与档案查询。\n2. 升级期间如有异常，请联系系统管理员。", audience: "自己平台", ports: "管理后台", scope: "全部用户", sendMode: "now", status: "已发", sendAt: "", sentAt: "2024-04-22 14:22:23", topScroll: true, creator: "系统管理员", createTime: "2024-04-22 14:20:00" },
    { id: "n-fix", title: "解决修复", content: "修复部分页面查询与分页问题。", audience: "自己平台", ports: "管理后台", scope: "全部用户", sendMode: "now", status: "已发", sendAt: "", sentAt: "2024-04-20 10:11:12", topScroll: false, creator: "周八", createTime: "2024-04-20 10:00:00" },
    { id: "n-hardware", title: "增加硬件供应商", content: "供应商档案新增硬件供应分类，具体启用时间以通知为准。", audience: "客户", ports: "小程序", scope: "全部客户", sendMode: "scheduled", status: "待发", sendAt: "2026-12-20 09:00", sentAt: "", topScroll: false, creator: "张三", createTime: "2026-12-10 09:30:00" },
    { id: "n-opt", title: "平台优化功能", content: "平台计划于近期进行体验优化，具体时间待确认。", audience: "加工商", ports: "管理后台", scope: "全部加工商", sendMode: "draft", status: "草稿", sendAt: "", sentAt: "", topScroll: false, creator: "张三", createTime: "2026-12-09 16:20:00" },
    { id: "n-version2", title: "标准版增加新功能", content: "新增人事档案与工艺管理原型页面。", audience: "自己平台", ports: "管理后台、iPad端、小程序、POS端", scope: "标准版", sendMode: "draft", status: "草稿", sendAt: "", sentAt: "", topScroll: true, creator: "系统管理员", createTime: "2026-12-08 11:00:00" }
  ];
  function noticeTime(r) {
    if (r.status === "待发") return (r.sendAt || "—") + "（定时发送）";
    if (r.status === "已发") return (r.sentAt || r.sendAt || "—") + "（立即发送）";
    return "草稿未发送";
  }
  function initAnnouncement() {
    var config = enhance({
      title: "公告设置", storageKey: NOTICE_KEY, seed: noticeSeed, idPrefix: "notice-",
      addTitle: "新增/编辑公告内容", editTitle: "新增/编辑公告内容", addLabel: "+ 添加",
      contentCounter: true,
      filters: [
        { name: "keyword", label: "标题名称", placeholder: "请输入公告标题", match: combined(["title", "content"]) },
        { name: "status", label: "发送状态", type: "select", options: ["已发", "待发", "草稿"], match: exact("status") },
        { name: "audience", label: "发送对象", type: "select", options: ["自己平台", "客户", "加工商"], match: exact("audience") }
      ],
      cardTitle: function (r) { return r.title; },
      cardLines: [
        { label: "发送对象", value: function (r) { return [r.audience, r.scope].filter(Boolean).join(" / "); } },
        { label: "发送时间", value: noticeTime }
      ],
      statusValue: function (r) { return r.status; },
      infoTitle: "公告信息",
      infoFields: [
        { label: "标题", key: "title" }, { label: "发送状态", key: "status" },
        { label: "发送对象", key: "audience" }, { label: "群体范围", key: "scope" },
        { label: "应用端口", key: "ports" }, { label: "顶部滚动显示", value: function (r) { return boolText(r.topScroll); } },
        { label: "发送时间", value: noticeTime }, { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" }
      ],
      afterInfo: function (r) {
        return '<h3 class="pc-sec">公告内容</h3><div class="se-content' + (r.content ? "" : " se-content-empty") + '">' + esc(r.content || "暂无公告内容") + "</div>";
      },
      tabs: [{ id: "base", label: "公告详情" }, { id: "history", label: "操作日志" }],
      renderTab: function (r, tab) { if (tab === "history") return historyHtml(r, false); return ""; },
      formFields: [
        { name: "title", label: "标题名称", required: true },
        { name: "audience", label: "发送对象", type: "select", options: ["自己平台", "客户", "加工商"], required: true },
        { name: "scope", label: "群体范围", placeholder: "如：全部用户 / 标准版 / 指定分组" },
        { name: "ports", label: "应用端口", placeholder: "多个端口请用逗号分隔", default: "管理后台" },
        { name: "topScroll", label: "顶部滚动显示", type: "switch", default: false },
        { name: "sendMode", label: "发送方式", type: "select", hidden: true, options: [{ value: "draft", label: "存草稿" }, { value: "now", label: "立即发送" }, { value: "scheduled", label: "定时发送" }], default: "now" },
        { name: "sendAt", label: "定时发送时间", type: "datetime-local" },
        { name: "content", label: "公告内容", type: "textarea", full: true, placeholder: "请输入公告内容（原型最多展示 300 字限制说明，不做富文本）" }
      ],
      formNote: "草稿允许内容暂空；立即/定时发送必须填写内容，定时发送还需选择时间。发送仅改变原型状态，不向客户、加工商或各端口真实推送。",
      formSubmitActions: [
        { value: "draft", label: "存草稿" },
        { value: "now", label: "立时发送", primary: true },
        { value: "scheduled", label: "定时发送" }
      ],
      validateSave: function (data, old, list) {
        if (data.content && data.content.length > 300) return "公告内容不能超过 300 字";
        if (data.sendMode !== "draft" && !data.content) return "发送前请填写公告内容";
        if (data.sendMode === "scheduled" && !data.sendAt) return "请选择定时发送时间";
        if (data.sendMode === "draft") data.status = "草稿";
        else if (data.sendMode === "scheduled") data.status = "待发";
        else {
          data.status = "已发";
          if (!old || old.status !== "已发" || !old.sentAt) data.sentAt = now();
          else data.sentAt = old.sentAt;
        }
        return "";
      },
      extraActions: [{ id: "view", label: "查看" }],
      onAction: function (action, r, api) {
        if (action === "view") {
          UI.modal({
            title: "查看公告内容", wide: false,
            body: '<div class="pc-info-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
              '<div class="pc-info-item"><label>标题</label><b>' + esc(r.title) + "</b></div>" +
              '<div class="pc-info-item"><label>发送状态</label><b>' + esc(r.status) + "</b></div>" +
              '<div class="pc-info-item"><label>发送对象</label><b>' + esc(r.audience) + "</b></div>" +
              '<div class="pc-info-item"><label>应用端口</label><b>' + esc(r.ports) + "</b></div></div>" +
              '<div class="se-content">' + esc(r.content || "暂无公告内容") + "</div>",
            footer: '<button type="button" class="btn primary" data-pc-close>关闭</button>'
          });
        }
      },
      exportColumns: [
        exportColumn("标题", "title"), exportColumn("公告内容", "content"), exportColumn("发送对象", "audience"),
        exportColumn("群体范围", "scope"), exportColumn("应用端口", "ports"),
        exportColumn("顶部滚动", null, function (r) { return boolText(r.topScroll); }),
        exportColumn("发送状态", "status"), exportColumn("发送时间", null, noticeTime), exportColumn("创建人", "creator")
      ]
    });
    window.ProtoRecordPage.init(config);
  }

  injectStyle();
  var page = document.body.getAttribute("data-setting");
  if (page === "department") initDepartment();
  else if (page === "hr") initHr();
  else if (page === "company") initCompany();
  else if (page === "process") initProcess();
  else if (page === "announcement") initAnnouncement();
})();
