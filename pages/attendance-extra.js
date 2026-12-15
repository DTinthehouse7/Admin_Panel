/* 排班管理 + 打卡流水：依据 setting-attendance.html / flow-clock-in.html
 * 仅用于原型演示：本地存储、CSV 导出，不连接考勤设备、定位、人脸或审核接口。 */
(function () {
  "use strict";

  var UI = window.ProtoUI;
  var STORE_KEY = "mes_attendance_schedule_proto_v1";

  function esc(value) { return UI.esc(value); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function now() {
    var d = new Date();
    return today() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i];
    return null;
  }
  function includes(value, keyword) {
    return String(value == null ? "" : value).toLowerCase().indexOf(String(keyword || "").trim().toLowerCase()) >= 0;
  }
  function inDateRange(value, start, end) {
    var match = String(value || "").match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (!match) return !start && !end;
    var day = match[1] + "-" + pad(Number(match[2])) + "-" + pad(Number(match[3]));
    if (start && day < start) return false;
    if (end && day > end) return false;
    return true;
  }
  function validRange(query) {
    return !(query.startDate && query.endDate && query.startDate > query.endDate);
  }
  function matchAdvanced(record, condition) {
    if (!condition || !condition.field || !condition.value) return true;
    var actual = record[condition.field];
    if (condition.op === "equals") return String(actual == null ? "" : actual) === condition.value;
    return includes(actual, condition.value);
  }
  function setText(root, selector, text) {
    var el = root.querySelector(selector);
    if (el) el.textContent = text;
  }
  function downloadName(prefix) { return prefix + "_" + today() + ".csv"; }

  var people = [
    { id: "p01", name: "黄炳炽", account: "", phone: "13568989899", department: "压光车间" },
    { id: "p02", name: "钟海燕", account: "", phone: "13656565658", department: "压光车间" },
    { id: "p03", name: "向柳", account: "", phone: "13413123113", department: "压光车间" },
    { id: "p04", name: "陈旺", account: "", phone: "13119523995", department: "压光车间" },
    { id: "p05", name: "曾庆邦", account: "", phone: "15706617976", department: "压光车间" },
    { id: "p06", name: "黄锦灵", account: "", phone: "13555555565", department: "压光车间" },
    { id: "p07", name: "徐忠敏", account: "", phone: "13699999999", department: "收发组" },
    { id: "p08", name: "丘泽峰", account: "", phone: "13789898985", department: "收发组" },
    { id: "p09", name: "陈七", account: "", phone: "13665656565", department: "收发组" },
    { id: "p10", name: "周八", account: "", phone: "13555555656", department: "收发组" },
    { id: "p11", name: "钟世军", account: "ASHGC0011", phone: "", department: "打砂车间" },
    { id: "p12", name: "黎建飞", account: "ASHGC0012", phone: "", department: "打砂车间" },
    { id: "p13", name: "彭金连", account: "ASHGC0013", phone: "", department: "打砂车间" },
    { id: "p14", name: "王小琴", account: "ASHGC0014", phone: "", department: "打砂车间" },
    { id: "p15", name: "蔡燕仪", account: "ASHGC0015", phone: "", department: "管理部" }
  ];

  function member(person, attended) {
    return {
      id: person.id,
      name: person.name,
      account: person.account || "",
      phone: person.phone,
      department: person.department,
      firstClock: attended === false ? "" : "2025/9/19 8:30:00",
      workHours: attended === false ? "" : "6.5",
      leaveHours: attended === false ? "" : "2.5",
      lastClock: attended === false ? "" : "2025/9/19 17:30:00",
      remark: ""
    };
  }

  function seedSchedules() {
    var statuses = ["已审核", "待审核", "未通过", "已审核", "已审核", "已审核", "已审核", "已审核", "待审核", "已审核", "已审核", "已审核"];
    var list = [];
    for (var i = 0; i < 12; i++) {
      var members = [];
      for (var j = 0; j < 10; j++) members.push(member(people[j], j < 8));
      list.push({
        id: "s" + (i + 1),
        no: "PB20250919" + String(i + 1).padStart(3, "0"),
        audit: statuses[i],
        date: "2025-09-19",
        note: i === 0 ? "示例：压光车间与收发组排班" : "",
        enabled: i !== 2,
        creator: "赵六",
        createdAt: "2024/3/29",
        members: i < 10 ? members : members.slice(0, 4),
        products: [],
        attachments: [],
        updatedAt: ""
      });
    }
    return list;
  }

  var memorySchedules = null;
  function readSchedules() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) { memorySchedules = parsed; return parsed; }
      }
    } catch (e) { /* 存储不可用时使用内存示例 */ }
    if (memorySchedules) return memorySchedules;
    memorySchedules = seedSchedules();
    writeSchedules(memorySchedules);
    return memorySchedules;
  }
  function writeSchedules(list) {
    memorySchedules = list;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* 原型不阻断操作 */ }
  }

  var scheduleState = {
    page: 1, pageSize: 8, query: {}, advanced: null, selected: {}, currentId: "s1"
  };

  function scheduleFiltered(list) {
    var q = scheduleState.query;
    return list.filter(function (r) {
      if (q.no && !includes(r.no, q.no)) return false;
      if (q.audit && r.audit !== q.audit) return false;
      if (!inDateRange(r.date, q.startDate, q.endDate)) return false;
      if (!matchAdvanced(r, scheduleState.advanced)) return false;
      return true;
    });
  }

  function selectedScheduleIds() {
    return Object.keys(scheduleState.selected).filter(function (id) { return scheduleState.selected[id]; });
  }

  function scheduleStats(r) {
    var members = r.members || [];
    var actual = members.filter(function (m) { return m.firstClock && m.lastClock; }).length;
    return { total: members.length, actual: actual, absent: Math.max(0, members.length - actual) };
  }

  function renderScheduleList(allFiltered) {
    var total = allFiltered.length;
    var pages = Math.max(1, Math.ceil(total / scheduleState.pageSize));
    if (scheduleState.page > pages) scheduleState.page = pages;
    var start = (scheduleState.page - 1) * scheduleState.pageSize;
    var rows = allFiltered.slice(start, start + scheduleState.pageSize);
    var listEl = document.getElementById("schedule-list");
    listEl.innerHTML = rows.length ? rows.map(function (r) {
      var stats = scheduleStats(r);
      return '<article class="attendance-record' + (r.id === scheduleState.currentId ? " on" : "") + '" data-schedule-id="' + esc(r.id) + '">' +
        '<label class="attendance-record-check"><input type="checkbox" data-schedule-select="' + esc(r.id) + '"' + (scheduleState.selected[r.id] ? " checked" : "") + ' aria-label="选择 ' + esc(r.no) + '"></label>' +
        '<div class="attendance-record-main"><div class="attendance-record-title">' + esc(r.no) + "</div>" +
        '<div class="attendance-record-line">排班日期：' + esc(r.date || "待选择") + "</div>" +
        '<div class="attendance-record-line">排班人数：' + stats.total + ' 人　实到：' + stats.actual + " 人</div></div>" +
        '<div class="attendance-record-chips">' + UI.chip(r.audit || "待确认") + UI.chip(r.enabled === false ? "停用" : "启用") + "</div></article>";
    }).join("") : '<div class="empty">暂无符合条件的排班</div>';

    document.getElementById("schedule-count").innerHTML = '<span>共 ' + total + ' 条</span>' +
      '<button type="button" class="btn sm" data-schedule-page="prev"' + (scheduleState.page <= 1 ? " disabled" : "") + '>上一页</button>' +
      '<span>' + scheduleState.page + " / " + pages + "</span>" +
      '<button type="button" class="btn sm" data-schedule-page="next"' + (scheduleState.page >= pages ? " disabled" : "") + '>下一页</button>';
    var selectedCount = selectedScheduleIds().length;
    setText(document, "#schedule-selected", selectedCount ? "已选 " + selectedCount + " 条" : "");
    var checkAll = document.getElementById("schedule-check-all");
    checkAll.checked = rows.length > 0 && rows.every(function (r) { return scheduleState.selected[r.id]; });
    checkAll.indeterminate = rows.some(function (r) { return scheduleState.selected[r.id]; }) && !checkAll.checked;
  }

  function infoItem(label, value) {
    return '<div class="pc-info-item"><label>' + esc(label) + "</label><b>" + esc(value == null || value === "" ? "—" : value) + "</b></div>";
  }

  function renderScheduleDetail(list) {
    var el = document.getElementById("schedule-detail");
    var r = byId(list, scheduleState.currentId) || scheduleFiltered(readSchedules())[0];
    if (!r) {
      el.innerHTML = '<div class="pc-empty-detail">请选择或创建排班</div>';
      return;
    }
    scheduleState.currentId = r.id;
    var stats = scheduleStats(r);
    var members = r.members || [];
    var products = r.products || [];
    el.innerHTML = '<div class="attendance-detail-head"><div><h2>' + esc(r.no) + "</h2><div class=\"attendance-detail-sub\">" +
      UI.chip(r.audit || "待确认") + " " + UI.chip(r.enabled === false ? "停用" : "启用") + "</div></div>" +
      '<div class="pc-row-actions"><button data-schedule-action="edit" data-id="' + esc(r.id) + '">编辑</button>' +
      '<button data-schedule-action="toggle" data-id="' + esc(r.id) + '">' + (r.enabled === false ? "启用" : "停用") + "</button>" +
      '<button class="danger" data-schedule-action="delete" data-id="' + esc(r.id) + '">删除</button></div></div>' +
      '<div class="attendance-detail-body">' +
      '<div class="pc-info-grid">' + infoItem("排班单号", r.no) + infoItem("审核状态", r.audit || "待确认") +
      infoItem("排班日期", r.date) + infoItem("人数", stats.total) + infoItem("创建人", r.creator) +
      infoItem("创建时间", r.createdAt) + infoItem("启用状态", r.enabled === false ? "停用" : "启用") + infoItem("备注", r.note) + "</div>" +
      '<div class="stats"><div class="stat"><b>' + stats.total + '</b><span>排班人数</span></div>' +
      '<div class="stat"><b>' + stats.actual + '</b><span>实到人数</span></div>' +
      '<div class="stat"><b>' + stats.absent + '</b><span>未到人数</span></div></div>' +
      '<h3 class="pc-sec">排班信息 · 产品明细</h3>' +
      (products.length ? '<div class="pc-table-wrap attendance-product-wrap"><table class="pc-table"><thead><tr>' +
        ["选择产品", "规格信息", "客户产品编码", "预计交货日期", "合作方式", "工值", "预计金重", "发单形式", "来源", "子单号"].map(function (h) { return "<th>" + h + "</th>"; }).join("") +
        "</tr></thead><tbody>" + products.map(function (p) {
          return "<tr>" + ["product", "spec", "customerCode", "deliveryDate", "cooperation", "laborValue", "expectedWeight", "dispatchForm", "source", "subOrderNo"].map(function (k) {
            return "<td>" + esc(p[k]) + "</td>";
          }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>" : '<div class="attendance-inline-empty">未添加产品明细</div>') +
      '<div class="attendance-attachments"><b>产品附件：</b>' + ((r.attachments || []).length ? r.attachments.map(esc).join("、") : '<span class="muted">未选择文件</span>') + "</div>" +
      '<h3 class="pc-sec">排班人员</h3><div class="pc-table-wrap attendance-person-wrap"><table class="pc-table attendance-person-table"><thead><tr>' +
      ["序号", "姓名", "照片", "手机号", "所在部门", "上班打卡时间", "工作时长/小时", "离岗时长/小时", "下班打卡时间", "备注"].map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + (members.length ? members.map(function (m, i) {
        return "<tr><td>" + (i + 1) + '</td><td class="pc-main-text">' + esc(m.name) + '</td><td><span class="attendance-avatar">' + esc(String(m.name || "?").slice(0, 1)) + "</span></td>" +
          ["phone", "department", "firstClock", "workHours", "leaveHours", "lastClock", "remark"].map(function (k) {
            return "<td>" + esc(m[k]) + "</td>";
          }).join("") + "</tr>";
      }).join("") : '<tr><td colspan="10"><div class="empty">暂未选择排班人员</div></td></tr>') + "</tbody></table></div>" +
      '<div class="attendance-filter-note">实到/未到：本原型按同时存在上班、下班打卡时间统计；工作时长、离岗时长仅展示原稿示例值，计算规则待确认。头像位置使用姓名首字，不是照片。</div>' +
      "</div>";
  }

  function renderSchedule() {
    var all = readSchedules();
    var filtered = scheduleFiltered(all);
    renderScheduleList(filtered);
    renderScheduleDetail(filtered);
  }

  function scheduleQueryFromForm() {
    document.querySelectorAll("#schedule-filters [data-query]").forEach(function (el) {
      scheduleState.query[el.getAttribute("data-query")] = el.value;
    });
  }

  var productFields = [
    { key: "source", label: "来源", type: "text", placeholder: "请输入来源；选项待确认" },
    { key: "subOrderNo", label: "子单号", type: "text", placeholder: "自动填充规则待确认" },
    { key: "product", label: "选择产品", type: "text", list: "attendance-product-options", placeholder: "请选择或输入产品" },
    { key: "spec", label: "规格信息", type: "text", list: "attendance-spec-options", placeholder: "请选择或输入规格" },
    { key: "customerCode", label: "客户产品编码", type: "text", required: true },
    { key: "deliveryDate", label: "预计交货日期", type: "date", required: true },
    { key: "cooperation", label: "合作方式", type: "select", options: ["来料加工", "委托加工", "成品销售"] },
    { key: "laborValue", label: "工值", type: "number", required: true, unit: "元", min: "0", step: "0.01" },
    { key: "expectedWeight", label: "预计金重", type: "number", required: true, unit: "克", min: "0", step: "0.001" },
    { key: "dispatchForm", label: "发单形式", type: "select", options: ["一子单多件制", "一子单一件制"] },
    { key: "minWeight", label: "最小成品克重", type: "number", unit: "克", min: "0", step: "0.001" },
    { key: "maxWeight", label: "最大成品克重", type: "number", unit: "克", min: "0", step: "0.001" },
    { key: "avgWeight", label: "成品均重", type: "number", unit: "克", min: "0", step: "0.001" },
    { key: "hallmark", label: "货品字印", type: "text" },
    { key: "remark", label: "备注", type: "textarea", full: true }
  ];

  function productControl(field, value) {
    var v = esc(value == null ? "" : value);
    var required = field.required ? '<i>*</i>' : "";
    var control;
    if (field.type === "select") {
      control = '<select data-pf="' + field.key + '"><option value="">请选择...</option>' + field.options.map(function (o) {
        return '<option value="' + esc(o) + '"' + (o === value ? " selected" : "") + ">" + esc(o) + "</option>";
      }).join("") + "</select>";
    } else if (field.type === "textarea") {
      control = '<textarea data-pf="' + field.key + '" placeholder="请输入' + esc(field.label) + '">' + v + "</textarea>";
    } else {
      control = '<input type="' + field.type + '" data-pf="' + field.key + '" value="' + v + '"' +
        (field.list ? ' list="' + field.list + '"' : "") + (field.min ? ' min="' + field.min + '"' : "") +
        (field.step ? ' step="' + field.step + '"' : "") + ' placeholder="请输入' + esc(field.label) + '">';
    }
    return '<div class="pc-form-item' + (field.full ? " full" : "") + '"><label>' + required + esc(field.label) + "</label>" +
      '<div class="attendance-control">' + control + (field.unit ? '<span>' + field.unit + "</span>" : "") + "</div></div>";
  }

  function openProductEditor(root, product, index, onSaved) {
    var editing = product ? clone(product) : {};
    var layer = document.createElement("div");
    layer.className = "attendance-submask";
    layer.innerHTML = '<div class="attendance-subdialog" role="dialog" aria-modal="true" aria-label="' + (product ? "编辑产品" : "添加/编辑产品") + '">' +
      '<div class="pc-dialog-head"><span>' + (product ? "编辑产品" : "添加/编辑产品") + '</span><button type="button" class="pc-dialog-close" data-pf-cancel>×</button></div>' +
      '<div class="pc-dialog-body"><datalist id="attendance-product-options">' +
      ["花形挂坠", "长命百岁车花锁包", "福字挂坠", "多边菱形转运珠", "小心形钥匙", "心形钥匙挂坠"].map(function (p) { return '<option value="' + p + '">'; }).join("") +
      '</datalist><datalist id="attendance-spec-options"><option value="长：10mm 宽：5mm 高：8mm"><option value="长：10mm 宽：2mm 高：9mm"></datalist>' +
      '<div class="pc-form-grid three attendance-product-form">' + productFields.map(function (f) { return productControl(f, editing[f.key]); }).join("") + "</div>" +
      '<div class="attendance-filter-note">产品字段来自原稿“添加/编辑产品”。红星按原稿可识别位置保留；完整必填规则、自动填充与产品档案联动待确认。</div></div>' +
      '<div class="pc-dialog-foot right"><button type="button" class="btn" data-pf-cancel>取消</button><button type="button" class="btn primary" data-pf-save>确定</button></div></div>';
    root.appendChild(layer);
    function close() { layer.remove(); }
    layer.addEventListener("click", function (e) {
      if (e.target === layer || e.target.closest("[data-pf-cancel]")) close();
    });
    layer.querySelector("[data-pf-save]").onclick = function () {
      var data = {};
      for (var i = 0; i < productFields.length; i++) {
        var f = productFields[i];
        var input = layer.querySelector('[data-pf="' + f.key + '"]');
        data[f.key] = input.value.trim();
        if (f.required && !data[f.key]) {
          UI.toast("请填写" + f.label, true);
          input.focus();
          return;
        }
        if (f.type === "number" && data[f.key] !== "" && (!isFinite(Number(data[f.key])) || Number(data[f.key]) < 0)) {
          UI.toast(f.label + "必须为不小于 0 的数字", true);
          input.focus();
          return;
        }
      }
      if (data.minWeight && data.maxWeight && Number(data.minWeight) > Number(data.maxWeight)) {
        UI.toast("最小成品克重不能大于最大成品克重", true);
        return;
      }
      onSaved(data, index);
      close();
    };
  }

  function openScheduleForm(record) {
    var mode = record ? "edit" : "add";
    var draft = record ? clone(record) : {
      no: "", audit: "", date: "", note: "", enabled: true, members: [], memberIds: [], products: [], attachments: []
    };
    draft.memberIds = draft.memberIds || (draft.members || []).map(function (m) { return m.id; });
    draft.originalMemberIds = draft.memberIds.slice();
    draft.products = draft.products || [];
    draft.attachments = draft.attachments || [];
    var availableChecked = {};
    var selectedChecked = {};
    var department = "";

    var body = '<div class="attendance-schedule-form">' +
      '<div class="pc-form-grid three attendance-basic-form">' +
      '<div class="pc-form-item"><label><i>*</i>排班日期</label><input type="date" data-sf="date" value="' + esc(draft.date) + '"></div>' +
      '<div class="pc-form-item"><label>启用状态</label><label class="pc-switch"><input type="checkbox" data-sf="enabled"' + (draft.enabled === false ? "" : " checked") + '><i></i></label></div>' +
      '<div class="pc-form-item"><label>排班单号</label><input value="' + esc(draft.no || "保存后自动生成") + '" readonly></div>' +
      '<div class="pc-form-item full"><label>排班说明</label><textarea data-sf="note" placeholder="请输入排班说明">' + esc(draft.note) + "</textarea></div></div>" +
      '<h3 class="pc-sec">排班信息 <span class="attendance-section-note">产品明细与附件均来自原稿</span></h3>' +
      '<div class="attendance-toolbar"><button type="button" class="btn primary sm" data-sp-add>添加/编辑产品</button><span class="muted" id="attendance-product-count"></span></div>' +
      '<div class="pc-table-wrap attendance-product-edit-wrap"><table class="pc-table"><thead><tr><th>选择产品</th><th>规格信息</th><th>客户产品编码</th><th>预计交货日期</th><th>合作方式</th><th>工值</th><th>预计金重</th><th>发单形式</th><th>操作</th></tr></thead><tbody id="attendance-product-rows"></tbody></table></div>' +
      '<div class="attendance-upload"><label>产品附件</label><input type="file" multiple data-sf-files><div class="pc-sub-text">仅记录所选文件名，不会上传；附件类型、大小和数量限制待确认。</div><div id="attendance-file-names">' +
      draft.attachments.map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("") + "</div></div>" +
      '<h3 class="pc-sec">排班人员</h3>' +
      '<div class="attendance-person-picker"><div class="attendance-picker-panel"><div class="attendance-picker-head"><span>可选部门人员</span><select data-sf-department><option value="">全部部门</option>' +
      ["打砂车间", "压光车间", "生产部", "管理部", "信息部", "收发组"].map(function (d) { return '<option value="' + d + '">' + d + "</option>"; }).join("") +
      '</select></div><div class="attendance-check-list" id="attendance-available"></div></div>' +
      '<div class="attendance-picker-actions"><button type="button" class="btn sm" data-sp-add-people title="添加所选人员">&gt;</button><button type="button" class="btn sm" data-sp-remove-people title="移除所选人员">&lt;</button></div>' +
      '<div class="attendance-picker-panel"><div class="attendance-picker-head"><span>已选部门人员</span><span id="attendance-person-count"></span></div><div class="attendance-check-list" id="attendance-selected"></div></div></div>' +
      "</div>";

    var mask = UI.modal({
      title: mode === "add" ? "新增/编辑排班表 · 创建排班" : "新增/编辑排班表 · " + record.no,
      wide: true, right: true, body: body, maskClose: false,
      footer: '<button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="attendance-schedule-save">确定</button>',
      onMount: function (modal) {
        var dialog = modal.querySelector(".pc-dialog");
        dialog.classList.add("attendance-schedule-dialog");
        var bodyEl = modal.querySelector(".pc-dialog-body");
        function syncBasic() {
          draft.date = bodyEl.querySelector('[data-sf="date"]').value;
          draft.note = bodyEl.querySelector('[data-sf="note"]').value;
          draft.enabled = bodyEl.querySelector('[data-sf="enabled"]').checked;
        }
        bodyEl.querySelector('[data-sf="date"]').oninput = syncBasic;
        bodyEl.querySelector('[data-sf="note"]').oninput = syncBasic;
        bodyEl.querySelector('[data-sf="enabled"]').onchange = syncBasic;
        bodyEl.querySelector('[data-sf-files]').onchange = function (e) {
          draft.attachments = Array.prototype.map.call(e.target.files || [], function (f) { return f.name; });
          document.getElementById("attendance-file-names").innerHTML = draft.attachments.map(function (n) { return "<span>" + esc(n) + "</span>"; }).join("");
        };

        function renderProducts() {
          var tbody = bodyEl.querySelector("#attendance-product-rows");
          tbody.innerHTML = draft.products.length ? draft.products.map(function (p, i) {
            return "<tr><td>" + esc(p.product) + "</td><td>" + esc(p.spec) + "</td><td>" + esc(p.customerCode) + "</td><td>" + esc(p.deliveryDate) + "</td>" +
              "<td>" + esc(p.cooperation) + "</td><td>" + esc(p.laborValue) + "</td><td>" + esc(p.expectedWeight) + "</td><td>" + esc(p.dispatchForm) +
              '</td><td><div class="pc-row-actions"><button data-sp-edit-product="' + i + '">编辑</button><button class="danger" data-sp-del-product="' + i + '">移除</button></div></td></tr>';
          }).join("") : '<tr><td colspan="9"><div class="attendance-inline-empty">未添加产品；可点击“添加/编辑产品”</div></td></tr>';
          bodyEl.querySelector("#attendance-product-count").textContent = "已添加 " + draft.products.length + " 条产品";
        }

        function renderAvailable() {
          var list = bodyEl.querySelector("#attendance-available");
          var available = people.filter(function (p) { return !department || p.department === department; });
          list.innerHTML = available.map(function (p) {
            var selected = draft.memberIds.indexOf(p.id) >= 0;
            return '<label class="' + (selected ? "is-selected" : "") + '"><input type="checkbox" data-available-person="' + p.id + '"' +
              (availableChecked[p.id] ? " checked" : "") + (selected ? " disabled" : "") + "> " + esc(p.name + "（" + (p.account || p.phone) + "）") +
              '<em>' + esc(p.department) + "</em></label>";
          }).join("") || '<div class="empty">该部门暂无可选人员</div>';
        }
        function renderSelected() {
          var list = bodyEl.querySelector("#attendance-selected");
          list.innerHTML = draft.memberIds.map(function (id) {
            var p = byId(people, id) || { name: id, department: "未知部门", account: "" };
            return '<label><input type="checkbox" data-selected-person="' + esc(id) + '"' + (selectedChecked[id] ? " checked" : "") + "> " +
              esc(p.name + (p.account ? "（" + p.account + "）" : "")) + "<em>" + esc(p.department) + "</em></label>";
          }).join("") || '<div class="empty">请选择部门人员后点击 > 添加</div>';
          bodyEl.querySelector("#attendance-person-count").textContent = draft.memberIds.length + " 人";
        }
        function renderPeople() { renderAvailable(); renderSelected(); }

        bodyEl.querySelector('[data-sf-department]').onchange = function (e) {
          department = e.target.value;
          availableChecked = {};
          renderAvailable();
        };
        bodyEl.querySelector('[data-sp-add-people]').onclick = function () {
          var added = false;
          Object.keys(availableChecked).forEach(function (id) {
            if (availableChecked[id] && draft.memberIds.indexOf(id) < 0) { draft.memberIds.push(id); added = true; }
          });
          availableChecked = {};
          if (!added) UI.toast("请先勾选未选人员", true);
          renderPeople();
        };
        bodyEl.querySelector('[data-sp-remove-people]').onclick = function () {
          var before = draft.memberIds.length;
          var removedIds = Object.keys(selectedChecked).filter(function (id) { return selectedChecked[id]; });
          draft.memberIds = draft.memberIds.filter(function (id) { return !selectedChecked[id]; });
          draft.originalMemberIds = draft.originalMemberIds.filter(function (id) { return removedIds.indexOf(id) < 0; });
          selectedChecked = {};
          if (before === draft.memberIds.length) UI.toast("请先在右侧勾选要移除的人员", true);
          renderPeople();
        };

        bodyEl.addEventListener("change", function (e) {
          var cb = e.target.closest("[data-available-person]");
          if (cb) availableChecked[cb.getAttribute("data-available-person")] = cb.checked;
          var sc = e.target.closest("[data-selected-person]");
          if (sc) selectedChecked[sc.getAttribute("data-selected-person")] = sc.checked;
        });
        bodyEl.addEventListener("click", function (e) {
          if (e.target.closest("[data-sp-add]")) {
            syncBasic();
            openProductEditor(mask, null, -1, function (p) { draft.products.push(p); renderProducts(); });
            return;
          }
          var editProduct = e.target.closest("[data-sp-edit-product]");
          if (editProduct) {
            var ei = Number(editProduct.getAttribute("data-sp-edit-product"));
            openProductEditor(mask, draft.products[ei], ei, function (p, index) { draft.products[index] = p; renderProducts(); });
            return;
          }
          var delProduct = e.target.closest("[data-sp-del-product]");
          if (delProduct) {
            var di = Number(delProduct.getAttribute("data-sp-del-product"));
            draft.products.splice(di, 1);
            renderProducts();
          }
        });

        modal.querySelector("#attendance-schedule-save").onclick = function () {
          syncBasic();
          if (!draft.date) { UI.toast("请填写排班日期", true); bodyEl.querySelector('[data-sf="date"]').focus(); return; }
          var all = readSchedules();
          var oldMembers = {};
          (record && record.members || []).forEach(function (m) { oldMembers[m.id] = m; });
          var members = draft.memberIds.map(function (id) {
            var p = byId(people, id);
            if (!p) return oldMembers[id] || { id: id, name: id };
            if (oldMembers[id] && draft.originalMemberIds.indexOf(id) >= 0) return oldMembers[id];
            return member(p, false);
          });
          if (record) {
            var current = byId(all, record.id);
            if (!current) { UI.toast("排班不存在或已删除", true); UI.closeModal(); renderSchedule(); return; }
            current.date = draft.date;
            current.note = draft.note;
            current.enabled = draft.enabled;
            current.products = draft.products;
            current.attachments = draft.attachments;
            current.members = members;
            current.updatedAt = now();
          } else {
            var datePart = draft.date.replace(/-/g, "");
            var seq = all.length + 1;
            var no;
            do {
              no = "PB" + datePart + String(seq).padStart(3, "0");
              seq++;
            } while (all.some(function (r) { return r.no === no; }));
            var rec = {
              id: "s" + Date.now(), no: no, audit: "待确认", date: draft.date, note: draft.note,
              enabled: draft.enabled, creator: "演示用户", createdAt: now(), members: members,
              products: draft.products, attachments: draft.attachments, updatedAt: ""
            };
            all.unshift(rec);
            scheduleState.currentId = rec.id;
            scheduleState.page = 1;
          }
          writeSchedules(all);
          UI.closeModal();
          renderSchedule();
          UI.toast("排班已保存到当前浏览器（原型演示）");
        };
        renderProducts();
        renderPeople();
      }
    });
  }

  function scheduleExport(action) {
    var all = readSchedules();
    var rows;
    if (action === "export-selected") {
      var ids = selectedScheduleIds();
      if (!ids.length) { UI.toast("请先勾选要导出的排班", true); return; }
      rows = all.filter(function (r) { return ids.indexOf(r.id) >= 0; });
    } else {
      rows = scheduleFiltered(all);
    }
    if (!rows.length) { UI.toast("没有可导出的排班", true); return; }
    var columns = [
      { label: "排班单号", value: function (r) { return r.no; } },
      { label: "审核状态", value: function (r) { return r.audit; } },
      { label: "排班日期", value: function (r) { return r.date; } },
      { label: "人数", value: function (r) { return scheduleStats(r).total; } },
      { label: "实到人数", value: function (r) { return scheduleStats(r).actual; } },
      { label: "未到人数", value: function (r) { return scheduleStats(r).absent; } },
      { label: "创建人", value: function (r) { return r.creator; } },
      { label: "创建时间", value: function (r) { return r.createdAt; } },
      { label: "启用状态", value: function (r) { return r.enabled === false ? "停用" : "启用"; } },
      { label: "排班说明", value: function (r) { return r.note; } },
      { label: "排班人员", value: function (r) { return (r.members || []).map(function (m) { return m.name; }).join("、"); } },
      { label: "产品数", value: function (r) { return (r.products || []).length; } }
    ];
    UI.downloadCsv(downloadName(action === "export-selected" ? "排班_勾选" : "排班_筛选结果"), columns, rows);
    UI.toast("已生成 CSV，共 " + rows.length + " 条排班");
  }

  var advancedFields = {
    schedule: [
      { value: "no", label: "系统单号" }, { value: "audit", label: "审核状态" },
      { value: "date", label: "排班日期" }, { value: "creator", label: "创建人" }, { value: "note", label: "排班说明" }
    ],
    clock: [
      { value: "flowNo", label: "流水号" }, { value: "device", label: "打卡设备" },
      { value: "type", label: "打卡类型" }, { value: "name", label: "打卡人姓名" },
      { value: "account", label: "打卡人账号" }, { value: "department", label: "打卡人部门" }, { value: "time", label: "打卡时间" }
    ]
  };

  function openAdvanced(kind, current, onApply) {
    var fields = advancedFields[kind];
    var c = current || { field: fields[0].value, op: "contains", value: "" };
    var body = '<div class="attendance-advanced"><div class="pc-form-grid three">' +
      '<div class="pc-form-item"><label>查询字段</label><select data-adv="field">' + fields.map(function (f) {
        return '<option value="' + f.value + '"' + (f.value === c.field ? " selected" : "") + ">" + f.label + "</option>";
      }).join("") + '</select></div><div class="pc-form-item"><label>匹配方式</label><select data-adv="op">' +
      '<option value="contains"' + (c.op !== "equals" ? " selected" : "") + ">包含</option>" +
      '<option value="equals"' + (c.op === "equals" ? " selected" : "") + ">等于</option></select></div>" +
      '<div class="pc-form-item"><label>条件值</label><input data-adv="value" value="' + esc(c.value) + '" placeholder="请输入条件值"></div></div>' +
      '<div class="attendance-filter-note">组合查询当前提供一个附加条件，并与主筛选区按“同时满足”处理。原稿通用查询器中的公司、手机号等条件不属于本页已确认字段，未照搬。</div></div>';
    UI.modal({
      title: "组合查询", body: body, right: true,
      footer: '<button class="btn" data-adv-clear>清空条件</button><button class="btn" data-pc-close>取消</button><button class="btn primary" data-adv-apply>确定</button>',
      onMount: function (mask) {
        mask.querySelector("[data-adv-apply]").onclick = function () {
          var condition = {
            field: mask.querySelector('[data-adv="field"]').value,
            op: mask.querySelector('[data-adv="op"]').value,
            value: mask.querySelector('[data-adv="value"]').value.trim()
          };
          onApply(condition.value ? condition : null);
          UI.closeModal();
        };
        mask.querySelector("[data-adv-clear]").onclick = function () {
          onApply(null);
          UI.closeModal();
        };
      }
    });
  }

  function initSchedule() {
    renderSchedule();
    document.addEventListener("click", function (e) {
      var page = document.body.getAttribute("data-attendance-page");
      if (page !== "schedule") return;
      var actionEl = e.target.closest("[data-schedule-action]");
      if (actionEl) {
        var action = actionEl.getAttribute("data-schedule-action");
        var all = readSchedules();
        var id = actionEl.getAttribute("data-id");
        var record = id ? byId(all, id) : null;
        if (action === "search") {
          scheduleQueryFromForm();
          if (!validRange(scheduleState.query)) { UI.toast("开始日期不能晚于结束日期", true); return; }
          scheduleState.page = 1;
          renderSchedule();
        } else if (action === "reset") {
          document.querySelectorAll("#schedule-filters [data-query]").forEach(function (el) { el.value = ""; });
          scheduleState.query = {};
          scheduleState.advanced = null;
          scheduleState.page = 1;
          renderSchedule();
        } else if (action === "add") {
          openScheduleForm(null);
        } else if (action === "edit" && record) {
          openScheduleForm(record);
        } else if (action === "toggle" && record) {
          record.enabled = record.enabled === false;
          record.updatedAt = now();
          writeSchedules(all);
          renderSchedule();
          UI.toast(record.enabled === false ? "已停用该排班（原型本地状态）" : "已启用该排班（原型本地状态）");
        } else if (action === "delete" && record) {
          UI.confirm({
            title: "删除提醒", content: "是否确定删除排班 " + record.no + "？此操作仅影响当前浏览器中的原型数据。", danger: true, okText: "确定",
            onConfirm: function () {
              writeSchedules(all.filter(function (r) { return r.id !== record.id; }));
              delete scheduleState.selected[record.id];
              if (scheduleState.currentId === record.id) scheduleState.currentId = "";
              renderSchedule();
              UI.toast("已删除排班");
            }
          });
        } else if (action === "export") {
          UI.modal({
            title: "排班导出", right: true,
            body: '<div class="pc-audit-count">按选项导出：仅导出已勾选的排班。<br>按条件导出：导出当前查询条件下的全部排班，不受分页限制。<br><span class="skip">原型生成 CSV；正式 Excel 模板、字段和权限待确认。</span></div>',
            footer: '<button class="btn" data-pc-close>取消</button><button class="btn" id="schedule-export-query">按条件导出</button><button class="btn primary" id="schedule-export-selected">按选项导出</button>',
            onMount: function (mask) {
              mask.querySelector("#schedule-export-query").onclick = function () { scheduleExport("export-query"); };
              mask.querySelector("#schedule-export-selected").onclick = function () { scheduleExport("export-selected"); };
            }
          });
        } else if (action === "export-selected" || action === "export-query") {
          scheduleExport(action);
        } else if (action === "advanced") {
          openAdvanced("schedule", scheduleState.advanced, function (condition) {
            scheduleState.advanced = condition;
            scheduleState.page = 1;
            renderSchedule();
          });
        }
        return;
      }
      var pageBtn = e.target.closest("[data-schedule-page]");
      if (pageBtn && !pageBtn.disabled) {
        scheduleState.page += pageBtn.getAttribute("data-schedule-page") === "next" ? 1 : -1;
        renderSchedule();
        return;
      }
      var select = e.target.closest("[data-schedule-select]");
      if (select) {
        scheduleState.selected[select.getAttribute("data-schedule-select")] = select.checked;
        renderScheduleList(scheduleFiltered(readSchedules()));
        return;
      }
      var card = e.target.closest("[data-schedule-id]");
      if (card && !e.target.closest("label,input,button")) {
        scheduleState.currentId = card.getAttribute("data-schedule-id");
        renderScheduleDetail(readSchedules());
        renderScheduleList(scheduleFiltered(readSchedules()));
      }
    });
    document.getElementById("schedule-check-all").onchange = function (e) {
      var start = (scheduleState.page - 1) * scheduleState.pageSize;
      scheduleFiltered(readSchedules()).slice(start, start + scheduleState.pageSize).forEach(function (r) {
        scheduleState.selected[r.id] = e.target.checked;
      });
      renderScheduleList(scheduleFiltered(readSchedules()));
    };
  }

  /* ---------------- 打卡流水 ---------------- */
  var clockPeople = [
    { name: "陈摇", account: "ASHGC00002", department: "压光车间" },
    { name: "黄炳炽", account: "ASHGC00021", department: "压光车间" },
    { name: "徐忠敏", account: "ASHGC00027", department: "收发组" }
  ];
  var clockKinds = [
    { no: "RY20250921001", device: "大门口出入门1", type: "入厂", time: "2025/9/15 9:00:00" },
    { no: "CY20250921002", device: "大门口出入门1", type: "出厂", time: "2025/9/15 10:00:00" },
    { no: "SB20250921002", device: "上下班考勤机1", type: "上班", time: "2025/9/15 11:00:00" },
    { no: "SG20250921002", device: "上离岗考勤机1", type: "上岗", time: "2025/9/15 12:00:00" },
    { no: "LG20250921002", device: "上离岗考勤机1", type: "离岗", time: "2025/9/15 13:00:00" },
    { no: "XB20250921002", device: "上下班考勤机1", type: "下班", time: "2025/9/15 14:00:00" }
  ];
  function seedClocks() {
    var rows = [];
    for (var day = 0; day < 4; day++) {
      for (var i = 0; i < clockKinds.length; i++) {
        var source = clockKinds[i];
        var person = day === 0 ? clockPeople[0] : clockPeople[(day + i) % clockPeople.length];
        var time = source.time.replace("2025/9/15", "2025/9/" + (15 + day));
        var no = day === 0 ? source.no : "LS202509" + String(15 + day) + String(i + 1).padStart(3, "0");
        rows.push({
          id: "c" + (day * 6 + i + 1), flowNo: no, device: source.device, type: source.type,
          name: person.name, account: person.account, department: person.department, time: time
        });
      }
    }
    return rows;
  }
  var clocks = seedClocks();
  var clockColumns = [
    { key: "flowNo", label: "流水号" }, { key: "device", label: "打卡设备" },
    { key: "type", label: "打卡类型" }, { key: "name", label: "打卡人姓名" },
    { key: "account", label: "打卡人账号" }, { key: "department", label: "打卡人部门" },
    { key: "time", label: "打卡时间" }
  ];
  var clockState = { page: 1, pageSize: 20, query: {}, advanced: null, selected: {}, hidden: {} };

  function clockFiltered() {
    var q = clockState.query;
    return clocks.filter(function (r) {
      if (q.name && !includes(r.name, q.name)) return false;
      if (q.department && r.department !== q.department) return false;
      if (q.type && r.type !== q.type) return false;
      if (!inDateRange(r.time, q.startDate, q.endDate)) return false;
      if (!matchAdvanced(r, clockState.advanced)) return false;
      return true;
    });
  }
  function clockSelectedIds() {
    return Object.keys(clockState.selected).filter(function (id) { return clockState.selected[id]; });
  }
  function clockVisibleColumns() {
    return clockColumns.filter(function (c) { return !clockState.hidden[c.key]; });
  }
  function renderClock() {
    var filtered = clockFiltered();
    var start = (clockState.page - 1) * clockState.pageSize;
    var rows = filtered.slice(start, start + clockState.pageSize);
    var cols = clockVisibleColumns();
    var head = "<tr><th class=\"pc-check\"></th>" + cols.map(function (c) { return "<th>" + c.label + "</th>"; }).join("") + "<th>操作</th></tr>";
    document.getElementById("clock-head").innerHTML = head;
    document.getElementById("clock-body").innerHTML = rows.length ? rows.map(function (r) {
      return "<tr><td class=\"pc-check\"><input type=\"checkbox\" data-clock-select=\"" + r.id + "\"" + (clockState.selected[r.id] ? " checked" : "") + " aria-label=\"选择 " + esc(r.flowNo) + "\"></td>" +
        cols.map(function (c) {
          var cls = c.key === "flowNo" ? ' class="pc-no"' : c.key === "name" ? ' class="pc-main-text"' : "";
          return "<td" + cls + ">" + esc(r[c.key]) + "</td>";
        }).join("") + '<td><button class="link" data-clock-detail="' + r.id + '" style="border:0;background:transparent">详情</button></td></tr>';
    }).join("") : '<tr><td colspan="' + (cols.length + 2) + '"><div class="empty">暂无数据</div></td></tr>';
    var selectedCount = clockSelectedIds().length;
    document.getElementById("clock-selected").textContent = selectedCount ? "已选 " + selectedCount + " 条" : "";
    var checkAll = document.getElementById("clock-check-all");
    checkAll.checked = rows.length > 0 && rows.every(function (r) { return clockState.selected[r.id]; });
    checkAll.indeterminate = rows.some(function (r) { return clockState.selected[r.id]; }) && !checkAll.checked;
    UI.pager(document.getElementById("clock-pager"), clockState, filtered.length, renderClock);
  }
  function saveClockQuery() {
    document.querySelectorAll("#clock-filters [data-query]").forEach(function (el) {
      clockState.query[el.getAttribute("data-query")] = el.value;
    });
  }
  function clockDetail(id) {
    var r = byId(clocks, id);
    if (!r) return;
    UI.modal({
      title: "打卡流水详情", wide: true, right: true,
      body: '<div class="pc-info-grid">' + clockColumns.map(function (c) { return infoItem(c.label, r[c.key]); }).join("") + "</div>" +
        '<h3 class="pc-sec">记录说明</h3><div class="pc-audit-count">本详情仅只读展开列表已有字段。原稿未提供独立详情页，也未提供打卡位置、现场照片、人脸识别结果、设备原始报文或补卡审核信息，因此不展示、不采集这些内容。</div>',
      footer: '<button class="btn primary" data-pc-close>关闭</button>'
    });
  }
  function clockExport(action) {
    var rows;
    if (action === "export-selected") {
      var ids = clockSelectedIds();
      if (!ids.length) { UI.toast("请先勾选要导出的流水", true); return; }
      rows = clocks.filter(function (r) { return ids.indexOf(r.id) >= 0; });
    } else {
      rows = clockFiltered();
    }
    if (!rows.length) { UI.toast("没有可导出的打卡流水", true); return; }
    var cols = clockVisibleColumns();
    UI.downloadCsv(downloadName(action === "export-selected" ? "打卡流水_勾选" : "打卡流水_筛选结果"), cols, rows);
    UI.toast("已生成 CSV，共 " + rows.length + " 条流水");
  }
  function initClock() {
    renderClock();
    document.addEventListener("click", function (e) {
      if (document.body.getAttribute("data-attendance-page") !== "clock") return;
      var detail = e.target.closest("[data-clock-detail]");
      if (detail) { clockDetail(detail.getAttribute("data-clock-detail")); return; }
      var actionEl = e.target.closest("[data-clock-action]");
      if (actionEl) {
        var action = actionEl.getAttribute("data-clock-action");
        if (action === "search") {
          saveClockQuery();
          if (!validRange(clockState.query)) { UI.toast("开始日期不能晚于结束日期", true); return; }
          clockState.page = 1;
          renderClock();
        } else if (action === "reset") {
          document.querySelectorAll("#clock-filters [data-query]").forEach(function (el) { el.value = ""; });
          clockState.query = {};
          clockState.advanced = null;
          clockState.page = 1;
          renderClock();
        } else if (action === "advanced") {
          openAdvanced("clock", clockState.advanced, function (condition) {
            clockState.advanced = condition;
            clockState.page = 1;
            renderClock();
          });
        } else if (action === "export-selected" || action === "export-query") {
          clockExport(action);
        } else if (action === "columns") {
          UI.modal({
            title: "自定义列", right: true,
            body: '<div class="pc-column-list">' + clockColumns.map(function (c) {
              return '<label><input type="checkbox" data-clock-column="' + c.key + '"' + (clockState.hidden[c.key] ? "" : " checked") + ">" + c.label + "</label>";
            }).join("") + "</div>",
            footer: '<button class="btn" data-pc-close>取消</button><button class="btn primary" id="clock-columns-save">确定</button>',
            onMount: function (mask) {
              mask.querySelector("#clock-columns-save").onclick = function () {
                mask.querySelectorAll("[data-clock-column]").forEach(function (cb) {
                  clockState.hidden[cb.getAttribute("data-clock-column")] = !cb.checked;
                });
                UI.closeModal();
                renderClock();
              };
            }
          });
        }
        return;
      }
      var select = e.target.closest("[data-clock-select]");
      if (select) {
        clockState.selected[select.getAttribute("data-clock-select")] = select.checked;
        renderClock();
      }
    });
    document.getElementById("clock-check-all").onchange = function (e) {
      var start = (clockState.page - 1) * clockState.pageSize;
      clockFiltered().slice(start, start + clockState.pageSize).forEach(function (r) {
        clockState.selected[r.id] = e.target.checked;
      });
      renderClock();
    };
  }

  function injectStyle() {
    var style = document.createElement("style");
    style.setAttribute("data-attendance-style", "1");
    style.textContent =
      ".attendance-page .pc-filters input,.attendance-page .pc-filters select{min-width:130px}.attendance-page .pc-filters .pc-date{min-width:138px}.attendance-page .pc-filter-actions{margin-left:auto}" +
      ".attendance-filter-note{margin-top:8px;color:#8a7350;font-size:11px;line-height:1.7}" +
      ".attendance-master{display:grid;grid-template-columns:350px minmax(0,1fr);gap:10px;align-items:start}" +
      ".attendance-list-card{padding:0;overflow:hidden}.attendance-list-head{display:flex;align-items:center;gap:8px;min-height:42px;padding:8px 12px;border-bottom:1px solid #edf0f4;color:#758196}.attendance-list-head input,.attendance-record-check input{min-width:0;width:14px;height:14px;padding:0}.attendance-record-list{max-height:calc(100vh - 300px);min-height:300px;overflow:auto;padding:8px;background:#f7f9fc}" +
      ".attendance-record{position:relative;display:flex;gap:9px;margin-bottom:8px;padding:11px 10px;border:1px solid #e1e7ef;border-radius:3px;background:#fff;cursor:pointer}.attendance-record.on{border-color:#2f76cc;background:#edf5ff}.attendance-record-check{padding-top:3px}.attendance-record-main{min-width:0;flex:1;padding-right:56px}.attendance-record-title{color:#25364d;font-weight:600;font-size:13px;word-break:break-all}.attendance-record-line{margin-top:5px;color:#758196;font-size:11.5px}.attendance-record-chips{position:absolute;right:8px;top:9px;display:flex;flex-direction:column;gap:4px;align-items:flex-end}.attendance-record-chips .pc-chip{min-width:42px;padding:1px 5px;font-size:10px;line-height:16px}.attendance-list-foot{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:7px;border-top:1px solid #edf0f4;color:#758196;font-size:11px}.attendance-list-foot .btn[disabled]{color:#b1b8c3;background:#f7f8fa}" +
      ".attendance-detail-card{min-width:0;min-height:560px;padding:0;overflow:hidden}.attendance-detail-head{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid #e7ecf2}.attendance-detail-head h2{margin:0;color:#25364d;font-size:15px}.attendance-detail-sub{display:flex;gap:6px;margin-top:5px}.attendance-detail-sub .pc-chip{font-size:10px;line-height:16px;padding:1px 6px}.attendance-detail-head .pc-row-actions{margin-left:auto}.attendance-detail-body{padding:16px 18px}.attendance-detail-body .pc-sec{margin:18px 0 10px}.attendance-detail-body .stats{max-width:480px}.attendance-product-wrap{max-height:260px}.attendance-product-wrap table{min-width:1120px}.attendance-person-wrap{max-height:390px}.attendance-person-table{min-width:1120px}.attendance-avatar{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#dfeefc;color:#4779aa;font-size:11px}.attendance-inline-empty{padding:18px;text-align:center;color:#8a96a8;border:1px dashed #dfe5ed;background:#fafbfd}.attendance-attachments{margin-top:9px;color:#5f6d81;word-break:break-all}.attendance-attachments>span{margin-right:10px}" +
      ".attendance-schedule-dialog{width:1120px;max-width:96vw;height:88vh}.attendance-schedule-dialog .pc-dialog-body{padding:16px 20px}.attendance-basic-form{margin-bottom:8px}.attendance-basic-form textarea{min-height:34px;height:54px}.attendance-section-note{font-weight:400;color:#8a96a8;font-size:11px}.attendance-toolbar{display:flex;align-items:center;gap:10px;margin-bottom:8px}.attendance-product-edit-wrap{max-height:210px}.attendance-product-edit-wrap table{min-width:1040px}.attendance-upload{display:grid;grid-template-columns:90px minmax(0,1fr);gap:4px 10px;margin:12px 0;color:#555}.attendance-upload>label{grid-row:1}.attendance-upload input[type=file]{min-height:30px;padding:2px}.attendance-upload .pc-sub-text{grid-column:2;color:#8a96a8;font-size:11px;line-height:1.6}.attendance-upload #attendance-file-names{grid-column:2;display:flex;flex-wrap:wrap;gap:5px 12px;color:#52677f;font-size:11px}.attendance-person-picker{display:grid;grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr);gap:10px;align-items:center}.attendance-picker-panel{border:1px solid #dfe5ed;min-width:0}.attendance-picker-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;background:#f7f9fc;font-weight:600}.attendance-picker-head select{min-width:118px;height:26px}.attendance-check-list{height:190px;overflow:auto;padding:6px 8px}.attendance-check-list label{display:flex;align-items:center;gap:6px;padding:5px 4px;cursor:pointer}.attendance-check-list label:hover{background:#f2f7fd}.attendance-check-list label.is-selected{color:#8a96a8}.attendance-check-list input{min-width:0;width:14px;height:14px;padding:0}.attendance-check-list em{margin-left:auto;color:#8a96a8;font-style:normal;font-size:11px}.attendance-picker-actions{display:flex;flex-direction:column;gap:10px;align-items:center}.attendance-picker-actions .btn{width:38px;padding:0}" +
      ".attendance-submask{position:absolute;inset:0;z-index:120;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.38)}.attendance-subdialog{display:flex;flex-direction:column;width:980px;max-width:94%;max-height:90%;background:#fff;border-radius:3px;box-shadow:0 12px 40px rgba(0,0,0,.22)}.attendance-subdialog .pc-dialog-body{overflow:auto}.attendance-product-form{grid-template-columns:repeat(3,minmax(0,1fr))}.attendance-control{position:relative;display:flex;align-items:center;min-width:0}.attendance-control input,.attendance-control select{width:100%;min-width:0}.attendance-control>span{position:absolute;right:8px;color:#8a96a8;pointer-events:none}.attendance-control input[type=number]{padding-right:30px}" +
      ".pc-table-meta input[type=checkbox]{min-width:0;width:14px;height:14px;margin:0;padding:0}.attendance-clock-wrap{max-height:calc(100vh - 270px)}.attendance-clock-wrap table{min-width:1080px}.attendance-advanced{padding:4px 0}.attendance-advanced .pc-form-item{grid-template-columns:82px minmax(0,1fr)}" +
      "@media(max-width:1280px){.attendance-master{grid-template-columns:320px minmax(0,1fr)}.attendance-detail-body{padding:12px}.attendance-person-picker{grid-template-columns:minmax(0,1fr) 54px minmax(0,1fr)}.attendance-product-form{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
      "@media(max-width:900px){.attendance-master{grid-template-columns:1fr}.attendance-record-list{max-height:320px}.attendance-person-picker{grid-template-columns:1fr}.attendance-picker-actions{flex-direction:row;justify-content:center}.attendance-product-form{grid-template-columns:1fr}}";
    document.head.appendChild(style);
  }

  var api = {
    filterSchedule: function (list, query, advanced) {
      var oldQ = scheduleState.query;
      var oldA = scheduleState.advanced;
      scheduleState.query = query || {};
      scheduleState.advanced = advanced || null;
      var result = scheduleFiltered(list || []);
      scheduleState.query = oldQ;
      scheduleState.advanced = oldA;
      return result;
    },
    filterClock: function (list, query, advanced) {
      var oldClocks = clocks;
      var oldQ = clockState.query;
      var oldA = clockState.advanced;
      clocks = list || [];
      clockState.query = query || {};
      clockState.advanced = advanced || null;
      var result = clockFiltered();
      clocks = oldClocks;
      clockState.query = oldQ;
      clockState.advanced = oldA;
      return result;
    },
    scheduleStats: scheduleStats,
    seedClocks: seedClocks,
    validRange: validRange,
    STORE_KEY: STORE_KEY
  };
  window.AttendanceExtra = api;

  var page = document.body && document.body.getAttribute("data-attendance-page");
  if (page) injectStyle();
  if (page === "schedule") initSchedule();
  if (page === "clock") initClock();
})();
