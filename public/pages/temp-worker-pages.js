/* 临时工档案 / 派单 / 成本：仅由 sys-temp-worker-*.html 使用。
 * 数据为原型示例，保存在 ProtoStore 的独立 records 分组；不连接考勤、人事、薪酬或支付后端。
 */
(function () {
  "use strict";

  var UI = typeof window !== "undefined" ? window.ProtoUI : null;
  var Store = typeof window !== "undefined" ? window.ProtoStore : null;
  var RP = typeof window !== "undefined" ? window.ProtoRecordPage : null;
  var DOC = "temp-worker-pages";
  var ARCHIVE_PAGE = "tempWorkerArchives";
  var DISPATCH_PAGE = "tempWorkerDispatches";

  var FILE_FIELDS = [
    { name: "facePhoto", label: "人脸照片", type: "file", accept: "image/jpeg,image/png", hint: "单张小于 2M；JPG / JPEG / PNG，仅记录文件名" },
    { name: "idFront", label: "身份证(人脸面)", type: "file", accept: "image/jpeg,image/png" },
    { name: "idBack", label: "身份证(国徽面)", type: "file", accept: "image/jpeg,image/png" },
    { name: "bankCardPhoto", label: "银行卡照片", type: "file", accept: "image/jpeg,image/png" },
    { name: "agreementFile", label: "签字协议", type: "file", accept: "application/pdf,image/jpeg,image/png", hint: "签字协议支持 PDF；原型不上传文件内容" },
    { name: "signatureImage", label: "签名图片", type: "file", accept: "image/jpeg,image/png" }
  ];
  var FILE_KEYS = FILE_FIELDS.map(function (f) { return f.name; });

  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function now() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }
  function value(v) { return v == null ? "" : String(v); }
  function sum(values) {
    var total = 0;
    values.forEach(function (v) { var n = Number(v); if (v !== "" && Number.isFinite(n)) total += n; });
    return Math.round(total * 100) / 100;
  }
  function money(v) {
    if (v == null || v === "") return "—";
    var n = Number(v);
    return Number.isFinite(n) ? n.toFixed(2) : value(v);
  }
  function addBizLog(r, action, from, to, opinion) {
    r.bizLogs = Array.isArray(r.bizLogs) ? r.bizLogs : [];
    r.bizLogs.unshift({
      time: now(), action: action, from: from || "—", to: to || "—",
      opinion: opinion || "", operator: "演示用户"
    });
  }
  function saveRecord(page, r) {
    r.updatedAt = now();
    return Store.saveRecord(page, r);
  }
  function inRange(dateTime, start, end) {
    if (!start && !end) return true;
    var day = value(dateTime).slice(0, 10);
    if (!day) return false;
    if (start && day < start) return false;
    if (end && day > end) return false;
    return true;
  }
  function bindRangeQuery(root, target) {
    function sync() {
      root.querySelectorAll("[data-query]").forEach(function (el) {
        target[el.getAttribute("data-query")] = el.value;
      });
    }
    root.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-action");
      if (action === "reset") Object.keys(target).forEach(function (k) { delete target[k]; });
      else if (action === "search") sync();
    }, true);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches && e.target.matches("[data-query]")) sync();
    }, true);
  }
  function dateRangeFilter(name, label, startKey, endKey, readDate) {
    return {
      name: name, label: label, type: "date",
      match: function (r) {
        var q = currentRangeQuery[name] || "";
        if (!q) return "";
        var ok = inRange(readDate(r), currentRangeQuery[startKey], currentRangeQuery[endKey]);
        return ok ? q : "__range_mismatch__";
      }
    };
  }
  var currentRangeQuery = {};

  function injectStyle() {
    if (document.getElementById("tw-style")) return;
    var style = document.createElement("style");
    style.id = "tw-style";
    style.textContent =
      ".tw-note{margin:0 0 12px;padding:8px 12px;border:1px solid #f2d8a7;background:#fff8e8;color:#8a5a12;font-size:12px;line-height:1.7}" +
      ".tw-subnote{color:#8793a4;font-size:11px;line-height:1.7;margin:6px 0 10px}" +
      ".tw-files{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 18px}" +
      ".tw-file{padding:10px 12px;border:1px solid #e1e7ef;background:#fff;min-width:0}.tw-file label{display:block;color:#8793a4;font-size:11px;margin-bottom:4px}.tw-file b{display:block;font-weight:500;word-break:break-all}" +
      ".tw-stats{display:grid;grid-template-columns:repeat(4,minmax(130px,1fr));gap:10px;margin:0 0 14px}.tw-stat{padding:11px 14px;background:#fff;border:1px solid #e1e7ef}.tw-stat b{display:block;font-size:19px;color:#25364d}.tw-stat span{color:#8793a4;font-size:12px}" +
      ".tw-cost-head{display:flex;align-items:center;gap:12px;margin:12px 0 10px}.tw-cost-head h2{margin:0;font-size:16px}.tw-cost-head p{margin:3px 0 0;color:#8793a4;font-size:12px}.tw-cost-head .acts{margin-left:auto;display:flex;gap:8px}" +
      ".tw-tabs{display:flex;gap:6px;margin:10px 0}.tw-tab{height:32px;padding:0 16px;border:1px solid #dce3eb;background:#fff;color:#4f5d72}.tw-tab.on{background:#2f76cc;border-color:#2f76cc;color:#fff}" +
      ".tw-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin-bottom:14px}.tw-metric{padding:12px 14px;background:#fff;border:1px solid #e1e7ef}.tw-metric span{display:block;color:#8793a4;font-size:11px}.tw-metric b{display:block;margin-top:5px;color:#25364d;font-size:19px;word-break:break-all}" +
      ".tw-cost-grid{display:grid;grid-template-columns:repeat(3,minmax(280px,1fr));gap:12px;margin-bottom:16px}.tw-cost-card{padding:14px;background:#fff;border:1px solid #dce5ef}.tw-cost-card-head{display:flex;align-items:center;gap:8px}.tw-cost-card-head b{font-size:15px}.tw-cost-card-head .pc-chip{margin-left:auto}.tw-cost-code{color:#8793a4;font-size:11px;margin:5px 0 10px}.tw-cost-card-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}.tw-cost-card-grid span{display:block;color:#8793a4;font-size:11px}.tw-cost-card-grid b{display:block;color:#334258;font-size:13px;margin-top:2px}.tw-cost-card .btn{margin-top:12px}" +
      ".tw-dist{display:grid;grid-template-columns:minmax(280px,.8fr) minmax(0,1.2fr);gap:16px}.tw-dist-row{display:grid;grid-template-columns:100px minmax(100px,1fr) 120px 64px;gap:10px;align-items:center;padding:7px 0;border-bottom:1px solid #edf1f5;font-size:12px}.tw-dist-track{height:8px;background:#edf2f7}.tw-dist-track i{display:block;height:100%;background:#5b9bd5}.tw-dist-amount{text-align:right;font-variant-numeric:tabular-nums}.tw-dist-share{text-align:right;color:#657286}" +
      ".tw-detail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px 18px}.tw-detail-grid label{display:block;color:#8793a4;font-size:11px;margin-bottom:3px}.tw-detail-grid b{font-weight:500;word-break:break-all}" +
      "@media(max-width:1400px){.tw-cost-grid{grid-template-columns:repeat(2,minmax(260px,1fr))}.tw-files{grid-template-columns:repeat(2,minmax(0,1fr))}}";
    document.head.appendChild(style);
  }

  /* ---------------- 临时工档案 ---------------- */

  function archiveSeed() {
    return [
      {
        id: "tw-lsg0008", code: "LSG0008", name: "李金旺", phone: "13689257419", blacklist: "否",
        gender: "男", dept: "抛光车间", role: "临时抛光操作工", nation: "汉族", marriage: "未婚",
        birth: "1996-03-15", idNo: "440306199603152714", idValidity: "2018.05.12-2038.05.12",
        email: "lijinwang1996@163.com", currentAddress: "罗湖区珠宝产业园宿舍 3 栋 402 室",
        idAddress: "广东省揭阳市流沙镇东埔村 76 号", remark: "熟练玉石、K 金首饰抛光",
        accountName: "李金旺", bankName: "农行深圳罗湖珠宝园支行", bankBranch: "中国农业银行",
        bankCard: "6228480089125478963", creator: "张三", createTime: "2026-07-20 11:56:18",
        workTime: "2026-07-20 11:56:18", regularized: false, bizLogs: [],
        workRecords: [{
          id: "wr-1", date: "2026-07-20 11:56:18", workshop: "打砂车间",
          settleTime: "2026-07-20 11:56:18", method: "计时", hours: "0.22",
          amount: "24.42", passRate: "0"
        }]
      },
      {
        id: "tw-zhangsan", code: "LSG9527", name: "张三", phone: "13777777777", blacklist: "否",
        gender: "", dept: "压光车间", role: "", nation: "", marriage: "", birth: "", idNo: "",
        idValidity: "", email: "", currentAddress: "", idAddress: "", remark: "", accountName: "",
        bankName: "", bankBranch: "", bankCard: "", creator: "张三", createTime: "2026-07-22 09:00:00",
        workTime: "", regularized: false, bizLogs: [], workRecords: []
      },
      {
        id: "tw-lisi", code: "", name: "李四", phone: "13888888888", blacklist: "是",
        gender: "", dept: "打砂车间", role: "", nation: "", marriage: "", birth: "", idNo: "",
        idValidity: "", email: "", currentAddress: "", idAddress: "", remark: "原型示例：已拉黑",
        accountName: "", bankName: "", bankBranch: "", bankCard: "", creator: "张三",
        createTime: "2026-07-21 09:00:00", workTime: "", regularized: false, bizLogs: [], workRecords: []
      }
    ];
  }

  function archiveFormFields() {
    return [
      { name: "code", label: "临时工编号" },
      { name: "name", label: "姓名", required: true },
      { name: "phone", label: "手机号", required: true, validate: phoneValidation },
      { name: "gender", label: "性别" },
      { name: "birth", label: "出生日期", type: "date" },
      { name: "nation", label: "民族" },
      { name: "marriage", label: "婚姻状况" },
      { name: "idNo", label: "身份证号码", validate: idValidation },
      { name: "idValidity", label: "身份证有效期", placeholder: "如 2018.05.12-2038.05.12" },
      { name: "email", label: "邮箱", validate: emailValidation },
      { name: "dept", label: "所属部门" },
      { name: "role", label: "角色" },
      { name: "currentAddress", label: "现居地址" },
      { name: "idAddress", label: "身份证地址" },
      { name: "accountName", label: "账户名" },
      { name: "bankName", label: "开户银行" },
      { name: "bankBranch", label: "开户支行" },
      { name: "bankCard", label: "银行卡号" },
      { name: "remark", label: "备注", type: "textarea", full: true },
      { name: "facePhoto", label: "人脸照片", type: "file", accept: "image/jpeg,image/png", hint: "单张小于 2M；JPG / JPEG / PNG" },
      { name: "idFront", label: "身份证(人脸面)", type: "file", accept: "image/jpeg,image/png" },
      { name: "idBack", label: "身份证(国徽面)", type: "file", accept: "image/jpeg,image/png" },
      { name: "bankCardPhoto", label: "银行卡照片", type: "file", accept: "image/jpeg,image/png" },
      { name: "agreementFile", label: "签字协议", type: "file", accept: "application/pdf,image/jpeg,image/png" },
      { name: "signatureImage", label: "签名图片", type: "file", accept: "image/jpeg,image/png" }
    ];
  }
  function phoneValidation(v) {
    return v && !/^1\d{10}$|^0\d{2,3}-?\d{7,8}$/.test(v) ? "请输入正确的手机号或联系电话" : "";
  }
  function idValidation(v) {
    return v && !/(^\d{15}$)|(^\d{17}[\dXx]$)/.test(v) ? "请输入 15 或 18 位身份证号" : "";
  }
  function emailValidation(v) {
    return v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "请输入正确的邮箱地址" : "";
  }

  function archiveInfoFields() {
    return [
      { label: "临时工编号", key: "code" }, { label: "姓名", key: "name" },
      { label: "手机号", key: "phone" },
      { label: "拉黑状态", value: function (r) { return r.blacklist === "是" ? "已拉黑" : "正常"; } },
      { label: "性别", key: "gender" }, { label: "出生日期", key: "birth" },
      { label: "民族", key: "nation" }, { label: "婚姻状况", key: "marriage" },
      { label: "身份证号码", key: "idNo" }, { label: "身份证有效期", key: "idValidity" },
      { label: "邮箱", key: "email" }, { label: "所属部门", key: "dept" },
      { label: "角色", key: "role" }, { label: "现居地址", key: "currentAddress" },
      { label: "身份证地址", key: "idAddress" }, { label: "账户名", key: "accountName" },
      { label: "开户银行", key: "bankName" }, { label: "开户支行", key: "bankBranch" },
      { label: "银行卡号", key: "bankCard" }, { label: "创建人", key: "creator" },
      { label: "创建时间", key: "createTime" }, { label: "备注", key: "remark" }
    ];
  }

  function archiveHistory(r) {
    var logs = (r.bizLogs || []).concat(r.logs || []).slice().sort(function (a, b) {
      return value(b.time).localeCompare(value(a.time));
    });
    return '<h3 class="pc-sec">操作日志</h3><div class="pc-log-list">' +
      '<div class="pc-log-row head"><span>时间</span><span>操作</span><span>原状态</span><span>新状态</span><span>意见 / 操作人</span></div>' +
      (logs.length ? logs.map(function (l) {
        var to = l.to;
        if (l.action === "新增" && to === "待审核") to = "正常";
        return '<div class="pc-log-row"><span>' + UI.esc(l.time) + "</span><span>" + UI.esc(l.action) +
          "</span><span>" + UI.esc(l.from) + "</span><span>" + UI.esc(to) + "</span><span>" +
          UI.esc(l.opinion || "—") + " / " + UI.esc(l.operator) + "</span></div>";
      }).join("") : '<div class="pc-empty-detail">暂无操作日志</div>') + "</div>";
  }

  function workRecordTable(r) {
    var list = r.workRecords || [];
    var hours = sum(list.map(function (x) { return x.hours; }));
    var amount = sum(list.map(function (x) { return x.amount; }));
    return '<h3 class="pc-sec">工作记录</h3>' +
      '<div class="tw-stats">' +
      '<div class="tw-stat"><b>' + list.length + '</b><span>总次数</span></div>' +
      '<div class="tw-stat"><b>' + hours + '</b><span>总工时（按原稿字段求和）</span></div>' +
      '<div class="tw-stat"><b>' + money(amount) + '</b><span>工资金额（元，仅示例记录求和）</span></div>' +
      '<div class="tw-stat"><b>—</b><span>合格率（计算口径待确认）</span></div></div>' +
      '<div class="tw-subnote">工作记录及金额仅来自原稿示例，不代表真实考勤、工价或结算；“查看账单”不跳转支付或核销。</div>' +
      '<div class="twrap"><table><thead><tr><th>序号</th><th>日期</th><th>工作车间</th><th>结账时间</th>' +
      '<th>结账方式</th><th>工作时长</th><th>结算金额</th><th>合格率</th><th>操作</th></tr></thead><tbody>' +
      (list.length ? list.map(function (x, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(x.date) + "</td><td>" + UI.esc(x.workshop) +
          "</td><td>" + UI.esc(x.settleTime) + "</td><td>" + UI.esc(x.method) + "</td><td>" +
          UI.esc(x.hours) + "</td><td>" + UI.esc(x.amount) + "</td><td>" + UI.esc(x.passRate) +
          '</td><td><div class="pc-row-actions"><button type="button" data-bill="' + i + '">查看账单</button></div></td></tr>';
      }).join("") : '<tr><td colspan="9"><div class="empty">暂无工作记录</div></td></tr>') +
      "</tbody></table></div>";
  }

  function archiveAttachments(r) {
    return '<h3 class="pc-sec">资料附件</h3><div class="tw-files">' + FILE_FIELDS.map(function (f) {
      return '<div class="tw-file"><label>' + UI.esc(f.label) + "</label><b>" +
        UI.esc(r[f.name] || "未选择 / 未上传") + "</b></div>";
    }).join("") + '</div><div class="tw-subnote">文件选择只记录文件名，不保存、不上传，也不提供证件影像预览；正式环境需补充权限与脱敏规则。</div>';
  }

  function buildArchiveConfig() {
    currentRangeQuery = {};
    return {
      title: "临时工档案", storageKey: ARCHIVE_PAGE, seed: archiveSeed(), idPrefix: "TW-", audit: false,
      filters: [
        { name: "keyword", label: "人员信息", placeholder: "请输入临时工姓名、手机号或编号",
          match: function (r) { return [r.name, r.phone, r.code].join(" "); } },
        { name: "blacklist", label: "拉黑状态", type: "select", options: ["否", "是"],
          match: function (r) { return r.blacklist || "否"; } },
        dateRangeFilter("createStart", "创建时间（开始）", "createStart", "createEnd", function (r) { return r.createTime; }),
        dateRangeFilter("createEnd", "创建时间（结束）", "createStart", "createEnd", function (r) { return r.createTime; }),
        { name: "creator", label: "创建人", match: function (r) { return r.creator; } },
        { name: "dept", label: "所属部门", match: function (r) { return r.dept; } },
        { name: "marriage", label: "婚姻状态", type: "select", options: ["是", "否"],
          match: function (r) { return r.marriageQuery || ""; } },
        dateRangeFilter("workStart", "工作时间（开始）", "workStart", "workEnd", function (r) {
          return r.workTime || ((r.workRecords || [])[0] || {}).date;
        }),
        dateRangeFilter("workEnd", "工作时间（结束）", "workStart", "workEnd", function (r) {
          return r.workTime || ((r.workRecords || [])[0] || {}).date;
        })
      ],
      cardTitle: function (r) { return r.name || "未命名临时工"; },
      cardLines: [
        { value: function (r) { return (r.code || "无编号") + " / " + (r.phone || "无手机号"); } },
        { label: "所在部门", key: "dept" }
      ],
      statusValue: function (r) { return r.blacklist === "是" ? "已拉黑" : "正常"; },
      infoTitle: "基础信息", infoFields: archiveInfoFields(),
      tabs: [{ id: "base", label: "基本信息" }, { id: "work", label: "工作记录" }, { id: "history", label: "操作日志" }],
      renderTab: function (r, tab) {
        if (tab === "work") return workRecordTable(r);
        if (tab === "history") return archiveHistory(r);
        return "";
      },
      afterInfo: archiveAttachments,
      formWide: true, formColumns: 3, addTitle: "新增临时工档案", editTitle: "编辑临时工档案",
      formFields: archiveFormFields(),
      validateSave: function (data, old) {
        FILE_KEYS.forEach(function (k) { if (!data[k] && old) data[k] = old[k] || ""; });
        data.blacklist = old ? (old.blacklist || "否") : "否";
        data.regularized = old ? !!old.regularized : false;
        data.bizLogs = old && Array.isArray(old.bizLogs) ? old.bizLogs : [];
        data.workRecords = old && Array.isArray(old.workRecords) ? old.workRecords : [];
        data.creator = old ? (old.creator || "") : "演示用户";
        data.createTime = old ? (old.createTime || "") : now();
        data.workTime = old ? (old.workTime || "") : "";
        return "";
      },
      alwaysDelete: true,
      extraActions: [
        { id: "toggleBlacklist", label: "拉黑", show: function (r) { return r.blacklist !== "是"; } },
        { id: "unblacklist", label: "取消拉黑", show: function (r) { return r.blacklist === "是"; } },
        { id: "regular", label: "转正式", show: function (r) { return !r.regularized; } }
      ],
      onAction: function (action, r, api) {
        if (action === "toggleBlacklist" || action === "unblacklist") {
          var block = action === "toggleBlacklist";
          api.confirm({
            title: block ? "确认拉黑" : "取消拉黑", okText: "确定", danger: block,
            content: block ? "确定拉黑「" + r.name + "」吗？此操作仅修改当前原型状态，不同步小程序或派单限制。" : "确定取消「" + r.name + "」的拉黑状态吗？",
            onConfirm: function () {
              var from = r.blacklist === "是" ? "已拉黑" : "正常";
              r.blacklist = block ? "是" : "否";
              addBizLog(r, block ? "拉黑" : "取消拉黑", from, block ? "已拉黑" : "正常");
              saveRecord(ARCHIVE_PAGE, r); api.render(); api.toast(block ? "已拉黑（仅原型）" : "已取消拉黑");
            }
          });
        } else if (action === "regular") {
          api.confirm({
            title: "转正式", okText: "确认标记",
            content: "仅在当前原型记录“转正式”操作日志，不会创建正式员工档案或同步人事系统。是否继续？",
            onConfirm: function () {
              r.regularized = true;
              addBizLog(r, "转正式", "临时工", "已标记转正式");
              saveRecord(ARCHIVE_PAGE, r); api.render(); api.toast("已记录转正式（未同步人事系统）");
            }
          });
        }
      },
      onRender: function (root, r) {
        root.querySelectorAll("[data-bill]").forEach(function (btn) {
          btn.onclick = function () {
            var rec = (r.workRecords || [])[Number(btn.getAttribute("data-bill"))];
            if (!rec) return;
            UI.modal({
              title: "查看账单（原型示例）", wide: true,
              body: '<div class="tw-detail-grid">' + detailItem("日期", rec.date) +
                detailItem("工作车间", rec.workshop) + detailItem("结账时间", rec.settleTime) +
                detailItem("结账方式", rec.method) + detailItem("工作时长", rec.hours) +
                detailItem("结算金额", rec.amount) + detailItem("合格率", rec.passRate) + "</div>" +
                '<div class="tw-note" style="margin:16px 0 0">原稿未提供账单详情与结算来源，本弹层只只读展示当前工作记录，不生成真实账单或支付凭证。</div>'
            });
          };
        });
      },
      doc: DOC, showExport: true, exportName: "临时工档案.csv",
      exportColumns: [
        { label: "临时工编号", key: "code" }, { label: "姓名", key: "name" },
        { label: "手机号", key: "phone" }, { label: "性别", key: "gender" },
        { label: "所属部门", key: "dept" }, { label: "角色", key: "role" },
        { label: "拉黑状态", value: function (r) { return r.blacklist === "是" ? "已拉黑" : "正常"; } },
        { label: "婚姻状态", key: "marriage" }, { label: "创建人", key: "creator" },
        { label: "创建时间", key: "createTime" }
      ]
    };
  }

  /* ---------------- 临时工派单 ---------------- */

  function makeDispatch(id, no, audit, extra) {
    var r = {
      id: id, no: no, productionDate: "2026-07-22 00:00:00 ~ 2026-07-22 10:00:00",
      dispatcher: "张三", headcount: "12", dispatchDate: "2026-07-21 00:00:00",
      audit: audit, settleMethod: "计时", requirement: "原型示例：具体招工要求待业务确认",
      contact: "张三", contactPhone: "13777777777", workshop: "压光车间",
      creator: "张三", createTime: "2026-07-21 09:00:00", workTime: "2026-07-22 00:00:00",
      bizStatus: "", bizLogs: [],
      attendance: { expected: "6", actual: "4", absent: "2", passRate: "50%" },
      roster: [{
        id: "roster-" + id, name: "张三", phone: "13888888888",
        addedTime: "2026-07-20 11:56:18", workshop: "", historyCount: "2",
        arrivalTime: "", settleMethod: "计时", workHours: "1", settleTime: ""
      }]
    };
    if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
    return r;
  }

  function dispatchSeed() {
    return [
      makeDispatch("tw-pd-0001", "LSGPD202607220001", "待审核"),
      makeDispatch("tw-pd-0002", "LSGPD202607220002", "不通过"),
      makeDispatch("tw-pd-0003", "LSGPD202607220003", "已审核"),
      makeDispatch("tw-pd-0004", "LSGPD202607220004", "已取消", { bizStatus: "已取消" }),
      makeDispatch("tw-pd-0005", "LSGPD202607220005", "已完成", { bizStatus: "已完成" }),
      makeDispatch("tw-pd-0006", "LSGPD202607220006", "已失效", { bizStatus: "已失效" })
    ];
  }

  function dispatchStatus(r) { return r.bizStatus || r.audit; }
  function allowedDispatchActions(status) {
    var matrix = {
      "待审核": ["edit", "audit", "poster"],
      "不通过": ["audit", "del", "poster"],
      "已审核": ["cancelAudit", "roster", "cancelDispatch", "poster"],
      "已取消": ["del", "poster"],
      "已失效": ["del", "poster"],
      "已完成": ["poster"]
    };
    return matrix[status] || ["poster"];
  }

  function dispatchHistory(r) {
    var logs = (r.bizLogs || []).concat(r.logs || []).slice().sort(function (a, b) {
      return value(b.time).localeCompare(value(a.time));
    });
    return '<h3 class="pc-sec">操作日志</h3><div class="pc-log-list">' +
      '<div class="pc-log-row head"><span>时间</span><span>操作</span><span>原状态</span><span>新状态</span><span>意见 / 操作人</span></div>' +
      (logs.length ? logs.map(function (l) {
        return '<div class="pc-log-row"><span>' + UI.esc(l.time) + "</span><span>" + UI.esc(l.action) +
          "</span><span>" + UI.esc(l.from) + "</span><span>" + UI.esc(l.to) + "</span><span>" +
          UI.esc(l.opinion || "—") + " / " + UI.esc(l.operator) + "</span></div>";
      }).join("") : '<div class="pc-empty-detail">暂无操作日志</div>') + "</div>";
  }

  function attendanceStats(r) {
    var a = r.attendance || {};
    return '<div class="tw-stats">' +
      '<div class="tw-stat"><b>' + UI.esc(a.expected || "—") + '</b><span>应到人数</span></div>' +
      '<div class="tw-stat"><b>' + UI.esc(a.actual || "—") + '</b><span>实到人数</span></div>' +
      '<div class="tw-stat"><b>' + UI.esc(a.absent || "—") + '</b><span>未到人数</span></div>' +
      '<div class="tw-stat"><b>' + UI.esc(a.passRate || "—") + '</b><span>合格率</span></div></div>' +
      '<div class="tw-note">以上为原稿统计位置与示例值，不连接考勤、打卡或门禁；新增派单默认无统计值，也不自动计算到岗人数。</div>';
  }

  function rosterTable(r, refresh) {
    var list = r.roster || [];
    var canManage = dispatchStatus(r) === "已审核";
    return '<h3 class="pc-sec">临时工名单' +
      (canManage ? '<span class="grow"></span><button type="button" class="btn primary sm" data-roster-add>添加人员</button>' : "") + "</h3>" +
      attendanceStats(r) +
      '<div class="tw-subnote">名单字段来自原稿“临时工名单”和到岗明细。历史合作次数、到岗时间、工作时长均为原型记录，不同步考勤或历史业绩。</div>' +
      '<div class="twrap"><table><thead><tr><th>序号</th><th>姓名</th><th>手机号</th><th>添加时间</th>' +
      '<th>派工车间</th><th>历史合作次数</th><th>操作</th></tr></thead><tbody>' +
      (list.length ? list.map(function (x, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(x.name) + "</td><td>" + UI.esc(x.phone) +
          "</td><td>" + UI.esc(x.addedTime) + "</td><td>" + UI.esc(x.workshop) + "</td><td>" +
          UI.esc(x.historyCount) + "</td><td>" + (canManage ?
            '<div class="pc-row-actions"><button type="button" data-roster-edit="' + i + '">编辑</button>' +
            '<button type="button" class="danger" data-roster-del="' + i + '">移除</button></div>' :
            '<span class="muted">只读</span>') + "</td></tr>";
      }).join("") : '<tr><td colspan="7"><div class="empty">暂无名单人员</div></td></tr>') +
      "</tbody></table></div>";
  }

  function dispatchWorkTable(r) {
    var list = r.roster || [];
    return '<h3 class="pc-sec">到岗与工作记录</h3>' +
      '<div class="tw-subnote">只读展示原稿列；未接入打卡、工时、计件、工价或结账规则，不根据派单自动生成记录。</div>' +
      '<div class="twrap"><table><thead><tr><th>序号</th><th>姓名</th><th>手机号</th><th>到岗时间</th>' +
      '<th>派工车间</th><th>结账方式</th><th>工作时长（小时）</th><th>结账时间</th><th>操作</th></tr></thead><tbody>' +
      (list.length ? list.map(function (x, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(x.name) + "</td><td>" + UI.esc(x.phone) +
          "</td><td>" + UI.esc(x.arrivalTime) + "</td><td>" + UI.esc(x.workshop) + "</td><td>" +
          UI.esc(x.settleMethod) + "</td><td>" + UI.esc(x.workHours) + "</td><td>" + UI.esc(x.settleTime) +
          '</td><td><div class="pc-row-actions"><button type="button" data-work-detail="' + i + '">查看</button></div></td></tr>';
      }).join("") : '<tr><td colspan="9"><div class="empty">暂无到岗与工作记录</div></td></tr>') +
      "</tbody></table></div>";
  }

  function rosterFields() {
    return [
      { name: "name", label: "姓名", required: true },
      { name: "phone", label: "手机号", required: true, validate: phoneValidation },
      { name: "addedTime", label: "添加时间", placeholder: "YYYY-MM-DD HH:mm:ss" },
      { name: "workshop", label: "派工车间" },
      { name: "historyCount", label: "历史合作次数", type: "number", min: 0 },
      { name: "arrivalTime", label: "到岗时间", placeholder: "YYYY-MM-DD HH:mm:ss" },
      { name: "settleMethod", label: "结账方式", type: "select", options: ["计时", "计件"] },
      { name: "workHours", label: "工作时长（小时）", type: "number", min: 0 },
      { name: "settleTime", label: "结账时间", placeholder: "YYYY-MM-DD HH:mm:ss" }
    ];
  }

  function editRoster(r, index, refresh) {
    var old = index == null ? null : (r.roster || [])[index];
    UI.formModal({
      title: old ? "编辑名单人员" : "添加名单人员", wide: true, columns: 2,
      fields: rosterFields(), values: old || {}, mode: old ? "edit" : "add",
      onSubmit: function (data) {
        r.roster = Array.isArray(r.roster) ? r.roster : [];
        if (old) {
          Object.assign(old, data);
          addBizLog(r, "编辑名单人员", dispatchStatus(r), dispatchStatus(r), data.name);
        } else {
          data.id = uid("roster");
          r.roster.push(data);
          addBizLog(r, "添加名单人员", dispatchStatus(r), dispatchStatus(r), data.name);
        }
        saveRecord(DISPATCH_PAGE, r);
        refresh();
        UI.toast(old ? "名单已更新" : "名单已添加");
      }
    });
  }

  function bindRosterActions(root, r, refresh) {
    var add = root.querySelector("[data-roster-add]");
    if (add) add.onclick = function () { editRoster(r, null, refresh); };
    root.querySelectorAll("[data-roster-edit]").forEach(function (btn) {
      btn.onclick = function () { editRoster(r, Number(btn.getAttribute("data-roster-edit")), refresh); };
    });
    root.querySelectorAll("[data-roster-del]").forEach(function (btn) {
      btn.onclick = function () {
        var index = Number(btn.getAttribute("data-roster-del"));
        var person = (r.roster || [])[index];
        if (!person) return;
        UI.confirm({
          title: "移除名单人员", danger: true, okText: "移除",
          content: "确定将「" + person.name + "」移出本次派单名单吗？仅修改原型名单，不删除临时工档案。",
          onConfirm: function () {
            r.roster.splice(index, 1);
            addBizLog(r, "移除名单人员", dispatchStatus(r), dispatchStatus(r), person.name);
            saveRecord(DISPATCH_PAGE, r); refresh(); UI.toast("已移出名单");
          }
        });
      };
    });
    root.querySelectorAll("[data-work-detail]").forEach(function (btn) {
      btn.onclick = function () {
        var x = (r.roster || [])[Number(btn.getAttribute("data-work-detail"))];
        if (!x) return;
        UI.modal({
          title: "到岗与工作记录（只读示例）", wide: true,
          body: '<div class="tw-detail-grid">' + detailItem("姓名", x.name) + detailItem("手机号", x.phone) +
            detailItem("到岗时间", x.arrivalTime) + detailItem("派工车间", x.workshop) +
            detailItem("结账方式", x.settleMethod) + detailItem("工作时长（小时）", x.workHours) +
            detailItem("结账时间", x.settleTime) + "</div>" +
            '<div class="tw-note" style="margin-top:16px">未接入考勤、工时、工价或结算，本页不生成工资，也不执行核销。</div>'
        });
      };
    });
  }

  function buildDispatchConfig() {
    currentRangeQuery = {};
    return {
      title: "临时工派单", storageKey: DISPATCH_PAGE, seed: dispatchSeed(), idPrefix: "TW-PD-",
      filters: [
        { name: "name", label: "姓名", placeholder: "请输入临时工姓名",
          match: function (r) {
            return [r.contact].concat((r.roster || []).map(function (x) { return [x.name, x.phone].join(" "); })).join(" ");
          } },
        { name: "audit", label: "审核状态", type: "select",
          options: ["待审核", "已审核", { value: "不通过", label: "未通过" }, "已取消", "已失效", "已完成"],
          match: function (r) { return dispatchStatus(r); } },
        dateRangeFilter("workStart", "工作时间（开始）", "workStart", "workEnd", function (r) { return r.workTime || r.productionDate; }),
        dateRangeFilter("workEnd", "工作时间（结束）", "workStart", "workEnd", function (r) { return r.workTime || r.productionDate; }),
        { name: "creator", label: "制单人员", key: "creator" },
        { name: "no", label: "派发单号", key: "no" },
        { name: "workshop", label: "生产车间", key: "workshop" },
        { name: "settleMethod", label: "结账方式", type: "select", options: ["计时", "计件"], key: "settleMethod" }
      ],
      cardTitle: function (r) { return r.no || "未填写派发单号"; },
      cardLines: [
        { label: "派单人员", key: "dispatcher" },
        { label: "派单日期", key: "dispatchDate" },
        { label: "所在部门", key: "workshop" },
        { label: "招工人数", value: function (r) { return value(r.headcount) ? r.headcount + " 人" : "—"; } }
      ],
      statusValue: dispatchStatus,
      infoTitle: "派发信息",
      infoFields: [
        { label: "派单单号", key: "no" }, { label: "生产日期", key: "productionDate" },
        { label: "派发人", key: "dispatcher" }, { label: "招工人数（人）", key: "headcount" },
        { label: "派单日期", key: "dispatchDate" }, { label: "审核状态", value: dispatchStatus },
        { label: "结账方式", key: "settleMethod" }, { label: "联系人", key: "contact" },
        { label: "联系电话", key: "contactPhone" }, { label: "生产车间", key: "workshop" },
        { label: "制单人员", key: "creator" }, { label: "创建时间", key: "createTime" },
        { label: "招工要求", key: "requirement" }
      ],
      tabs: [{ id: "base", label: "基本信息" }, { id: "roster", label: "临时工名单" },
        { id: "work", label: "工作记录" }, { id: "history", label: "操作日志" }],
      renderTab: function (r, tab) {
        if (tab === "roster") return rosterTable(r);
        if (tab === "work") return dispatchWorkTable(r);
        if (tab === "history") return dispatchHistory(r);
        return "";
      },
      formWide: true, formColumns: 2, addTitle: "新增临时工派单", editTitle: "编辑临时工派单",
      formFields: [
        { name: "no", label: "派发单号" },
        { name: "productionDate", label: "生产日期", placeholder: "开始时间 ~ 结束时间" },
        { name: "dispatchDate", label: "派单日期", type: "date" },
        { name: "dispatcher", label: "派发人" },
        { name: "headcount", label: "招工人数（人）", type: "number", min: 1, required: true,
          validate: function (v) { return !/^\d+$/.test(v) || Number(v) < 1 ? "招工人数须为正整数" : ""; } },
        { name: "workshop", label: "生产车间" },
        { name: "settleMethod", label: "结账方式", type: "select", options: ["计时", "计件"] },
        { name: "contact", label: "联系人" },
        { name: "contactPhone", label: "联系电话", validate: phoneValidation },
        { name: "requirement", label: "招工要求", type: "textarea", full: true }
      ],
      validateSave: function (data, old, list) {
        if (data.no && list.some(function (r) { return r.no === data.no && r.id !== (old && old.id); })) return "派发单号已存在";
        data.roster = old && Array.isArray(old.roster) ? old.roster : [];
        data.attendance = old && old.attendance ? old.attendance : {};
        data.bizStatus = old ? (old.bizStatus || "") : "";
        data.bizLogs = old && Array.isArray(old.bizLogs) ? old.bizLogs : [];
        data.creator = old ? (old.creator || "") : "演示用户";
        data.createTime = old ? (old.createTime || "") : now();
        data.workTime = old ? (old.workTime || "") : "";
        return "";
      },
      deleteAllowed: function (r) { return ["已取消", "已失效"].indexOf(dispatchStatus(r)) >= 0; },
      extraActions: [
        { id: "roster", label: "名单管理", show: function (r) { return dispatchStatus(r) === "已审核"; } },
        { id: "cancelDispatch", label: "取消派发", show: function (r) { return dispatchStatus(r) === "已审核"; } },
        { id: "poster", label: "预览下载 / 转发", show: function () { return true; } }
      ],
      onAction: function (action, r, api) {
        if (action === "roster") {
          var tab = document.getElementById("pc-app").querySelector('[data-tab="roster"]');
          if (tab) tab.click();
        } else if (action === "cancelDispatch") {
          api.confirm({
            title: "取消派发", okText: "确认取消", danger: true,
            content: "确定取消派发单「" + (r.no || r.id) + "」吗？原型将状态改为“已取消”，不通知小程序、不撤回已发海报。",
            onConfirm: function () {
              var from = dispatchStatus(r);
              r.bizStatus = "已取消";
              addBizLog(r, "取消派发", from, "已取消");
              saveRecord(DISPATCH_PAGE, r); api.render(); api.toast("已取消派发（仅原型状态）");
            }
          });
        } else if (action === "poster") {
          UI.modal({
            title: "招工海报 / 二维码", wide: true,
            body: '<div style="display:grid;grid-template-columns:180px 1fr;gap:22px;align-items:center">' +
              '<div style="width:160px;height:160px;display:grid;place-items:center;border:1px solid #d9e1eb;background:repeating-linear-gradient(45deg,#f4f6f9,#f4f6f9 8px,#fff 8px,#fff 16px);color:#8a96a8">二维码占位</div>' +
              '<div><p><b>' + UI.esc(r.no || "未填写派发单号") + "</b></p><p>生产车间：" + UI.esc(r.workshop || "—") +
              '</p><p>招工人数：' + UI.esc(r.headcount || "—") + "</p></div></div>" +
              '<div class="tw-note" style="margin-top:18px">原稿要求使用企业 Logo 生成二维码，并支持预览下载和转发。当前仅还原入口与占位，不生成可扫描二维码，不下载图片，也不调用转发。</div>',
            footer: '<button type="button" class="btn" data-pc-close>关闭</button>' +
              '<button type="button" class="btn" disabled title="待接入企业海报与下载能力">预览下载（待接入）</button>' +
              '<button type="button" class="btn primary" disabled title="待接入转发能力">转发（待接入）</button>'
          });
        }
      },
      onRender: function (root, r, refresh) {
        var batch = root.querySelector('[data-action="batch-audit"]');
        if (batch) batch.remove();
        if (!r) return;
        var allowed = allowedDispatchActions(dispatchStatus(r));
        root.querySelectorAll("[data-record-action]").forEach(function (btn) {
          var action = btn.getAttribute("data-record-action");
          if (allowed.indexOf(action) < 0) btn.remove();
        });
        bindRosterActions(root, r, refresh);
      },
      doc: DOC, showExport: true, exportName: "临时工派单.csv",
      exportColumns: [
        { label: "派发单号", key: "no" }, { label: "生产日期", key: "productionDate" },
        { label: "派单日期", key: "dispatchDate" }, { label: "派发人", key: "dispatcher" },
        { label: "制单人员", key: "creator" }, { label: "生产车间", key: "workshop" },
        { label: "招工人数（人）", key: "headcount" }, { label: "结账方式", key: "settleMethod" },
        { label: "审核 / 业务状态", value: dispatchStatus }, { label: "联系人", key: "contact" },
        { label: "联系电话", key: "contactPhone" }, { label: "招工要求", key: "requirement" }
      ]
    };
  }

  /* ---------------- 临时工成本（只读） ---------------- */

  var DEPARTMENTS = ["压光车间", "抛光车间", "打砂车间", "喷砂车间", "修模车间"];
  var costQuery = { tab: "cost", dept: "", start: "", end: "", name: "", creator: "", createStart: "", createEnd: "", marriage: "", workStart: "", workEnd: "" };
  var costTabQueries = {};
  var costPage = { page: 1, pageSize: 15 };
  var distributionView = "product";

  var costRows = [
    { id: "cost-1", name: "张三", code: "20269527", archiveId: "tw-zhangsan", dept: "压光车间", date: "2026-07-20", status: "在岗", price: "12", output: "36", days: "3", hours: "20", verifiedWage: "0.00", totalWage: "240" },
    { id: "cost-2", name: "张三", code: "20269527", archiveId: "tw-zhangsan", dept: "压光车间", date: "2026-07-20", status: "离岗", price: "12", output: "12", days: "1", hours: "5", verifiedWage: "60.00", totalWage: "60" },
    { id: "cost-3", name: "李四", code: "20269527", archiveId: "tw-lisi", dept: "打砂车间", date: "2026-07-20", status: "离岗", price: "12", output: "12", days: "1", hours: "5", verifiedWage: "0.00", totalWage: "60" }
  ];

  var capacityRows = [
    { id: "cap-1", name: "张三", code: "20269527", archiveId: "tw-zhangsan", dept: "压光车间", qualified: "100", passRate: "90%", arrivalDuration: "05:56:18", leaveDuration: "00:56:18", date: "2026-07-20" }
  ];

  var writeoffRows = [
    { id: "write-1", serialNo: "JS20260729001", workDays: "3", period: "2026-07-29~2026-07-31", settlementAmount: "999.00", verifiedAmount: "999.00", status: "待核销", workerName: "张三", dept: "压光车间", creator: "", createTime: "", marriageQuery: "", workTime: "" },
    { id: "write-2", serialNo: "HX20260729001", workDays: "3", period: "2026-07-29~2026-07-31", settlementAmount: "999.00", verifiedAmount: "999.00", status: "已核销", workerName: "张三", dept: "压光车间", creator: "", createTime: "", marriageQuery: "", workTime: "" }
  ];

  var distribution = {
    product: [
      { name: "貔貅吊坠", amount: "5,904.00", share: "32.8%" },
      { name: "福字项链", amount: "3,240.00", share: "18.0%" },
      { name: "金戒指", amount: "1,116.00", share: "6.2%" },
      { name: "猪头吊坠", amount: "3,600.00", share: "20.0%" },
      { name: "平安锁", amount: "3,060.00", share: "17.0%" },
      { name: "金项链", amount: "1,080.00", share: "6.0%" }
    ],
    process: [
      { name: "抛光", amount: "12,600.00", share: "58.3%" },
      { name: "喷砂", amount: "52,00.00", share: "24.1%" },
      { name: "修模", amount: "3,800.00", share: "17.6%" }
    ]
  };

  function detailItem(label, val) {
    return "<div><label>" + UI.esc(label) + "</label><b>" + UI.esc(value(val) || "—") + "</b></div>";
  }
  function metric(label, val) {
    return '<div class="tw-metric"><span>' + UI.esc(label) + "</span><b>" + UI.esc(value(val) || "—") + "</b></div>";
  }
  function departmentOptions(selected) {
    return '<option value="">全部部门</option>' + DEPARTMENTS.map(function (d) {
      return '<option value="' + UI.esc(d) + '"' + (d === selected ? " selected" : "") + ">" + UI.esc(d) + "</option>";
    }).join("");
  }
  function queryField(label, control) {
    return '<div class="field"><span>' + UI.esc(label) + "</span>" + control + "</div>";
  }
  function textQuery(name, label, placeholder) {
    return queryField(label, '<input data-query="' + name + '" value="' + UI.esc(costQuery[name]) +
      '" placeholder="' + UI.esc(placeholder || "请输入") + '">');
  }
  function dateQuery(name, label) {
    return queryField(label, '<input class="pc-date" type="date" data-query="' + name + '" value="' + UI.esc(costQuery[name]) + '">');
  }
  function commonFilters() {
    return queryField("所属部门", '<select data-query="dept">' + departmentOptions(costQuery.dept) + "</select>" ) +
      dateQuery("start", "统计开始时间") + dateQuery("end", "统计结束时间") +
      textQuery("name", "姓名", "请输入姓名");
  }
  function writeoffFilters() {
    return textQuery("name", "姓名", "请输入姓名") +
      dateQuery("createStart", "创建开始时间") + dateQuery("createEnd", "创建结束时间") +
      textQuery("creator", "创建人", "请输入创建人") +
      queryField("所属部门", '<select data-query="dept">' + departmentOptions(costQuery.dept) + "</select>") +
      queryField("婚姻状态", '<select data-query="marriage"><option value="">请选择</option>' +
        ["是", "否"].map(function (v) { return '<option' + (costQuery.marriage === v ? " selected" : "") + ">" + v + "</option>"; }).join("") + "</select>") +
      dateQuery("workStart", "工作开始时间") + dateQuery("workEnd", "工作结束时间");
  }
  function filterCostRows(rows, q, tab) {
    q = q || costQuery;
    return rows.filter(function (r) {
      if (q.name && [r.name, r.code, r.workerName].join(" ").toLowerCase().indexOf(q.name.toLowerCase()) < 0) return false;
      if (q.dept && r.dept !== q.dept) return false;
      if (tab !== "writeoff" && (q.start || q.end)) {
        var date = r.date || (r.period || "").slice(0, 10) || r.createTime || r.workTime;
        if (!inRange(date, q.start, q.end)) return false;
      }
      if (tab === "writeoff" || !tab) {
        if (q.creator && value(r.creator).indexOf(q.creator) < 0) return false;
        if (q.createStart || q.createEnd) {
          if (!inRange(r.createTime, q.createStart, q.createEnd)) return false;
        }
        if (q.marriage && r.marriageQuery !== q.marriage) return false;
        if (q.workStart || q.workEnd) {
          if (!inRange(r.workTime, q.workStart, q.workEnd)) return false;
        }
      }
      return true;
    });
  }

  function costSummary() {
    return '<section class="card" style="margin:0 0 12px"><h3 class="sec">临时工成本</h3><div class="tw-metrics">' +
      metric("临时工总薪酬（元）", "10,000.00") + metric("用工单价（人/天/元）", "100.00") +
      metric("已核销金额（元）", "7,000.00") + metric("已核销工时（人/天）", "70") +
      metric("未结算金额（元）", "3,000.00") + metric("未结算工时（人/天）", "30") +
      '</div><div class="tw-subnote">以上为原稿汇总示例，不是由下方三条监控卡片求和，也不随筛选重算；正式计算口径、考勤单范围和核销状态待确认。</div></section>';
  }

  function costCards(rows) {
    if (!rows.length) return '<div class="empty">当前筛选条件下暂无成本监控明细</div>';
    return '<div class="tw-cost-grid">' + rows.map(function (r) {
      return '<article class="tw-cost-card"><div class="tw-cost-card-head"><b>' + UI.esc(r.name) + "</b>" +
        UI.chip(r.status) + '</div><div class="tw-cost-code">临时工编号：' + UI.esc(r.code) + "</div>" +
        '<div class="tw-cost-card-grid">' + costCardMetric("工价（元/小时）", r.price) +
        costCardMetric("产量（件）", r.output) + costCardMetric("上岗时长（天）", r.days) +
        costCardMetric("累计时长（小时）", r.hours) + costCardMetric("已核销工资（元）", r.verifiedWage) +
        costCardMetric("累计工资（元）", r.totalWage) + "</div>" +
        '<button type="button" class="btn sm" data-cost-detail="' + r.id + '">明细</button> ' +
        '<button type="button" class="btn sm" data-archive-id="' + r.archiveId + '">档案详情</button></article>';
    }).join("") + "</div>";
  }
  function costCardMetric(label, val) {
    return "<div><span>" + UI.esc(label) + "</span><b>" + UI.esc(val) + "</b></div>";
  }

  function costDetailTable(rows) {
    return '<h3 class="sec">成本监控明细<span class="grow"></span><span class="muted" style="font-weight:400">共 ' + rows.length + " 条</span></h3>" +
      '<div class="twrap"><table><thead><tr><th>序号</th><th>姓名</th><th>临时工编号</th><th>在岗状态</th>' +
      '<th>工价（元/小时）</th><th>产量（件）</th><th>上岗时长（天）</th><th>累计时长（小时）</th>' +
      '<th>已核销工资（元）</th><th>累计工资（元）</th><th>操作</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(r.name) + "</td><td>" + UI.esc(r.code) +
          "</td><td>" + UI.esc(r.status) + "</td><td>" + UI.esc(r.price) + "</td><td>" + UI.esc(r.output) +
          "</td><td>" + UI.esc(r.days) + "</td><td>" + UI.esc(r.hours) + "</td><td>" + UI.esc(r.verifiedWage) +
          "</td><td>" + UI.esc(r.totalWage) + '</td><td><button type="button" class="link" data-cost-detail="' +
          r.id + '">详情</button></td></tr>';
      }).join("") : '<tr><td colspan="11"><div class="empty">暂无数据</div></td></tr>') + "</tbody></table></div>";
  }

  function distributionPanel() {
    var list = distribution[distributionView];
    return '<section class="card"><h3 class="sec">费用分布统计<span class="grow"></span>' +
      '<button type="button" class="btn sm' + (distributionView === "product" ? " primary" : "") + '" data-dist="product">按产品</button> ' +
      '<button type="button" class="btn sm' + (distributionView === "process" ? " primary" : "") + '" data-dist="process">按工序</button></h3>' +
      '<div class="tw-dist"><div class="tw-subnote">按原稿保留名称、金额和占比；横条长度直接取自原占比，不重新计算。' +
      (distributionView === "process" ? '<br>原稿“喷砂”金额为“￥52,00.00”，本页不擅自改为 5,200.00，待确认。' : "") + "</div>" +
      "<div>" + list.map(function (x) {
        var pct = parseFloat(x.share) || 0;
        return '<div class="tw-dist-row"><span>' + UI.esc(x.name) + '</span><span class="tw-dist-track"><i style="width:' +
          Math.max(0, Math.min(100, pct)) + '%"></i></span><span class="tw-dist-amount">￥' + UI.esc(x.amount) +
          '</span><span class="tw-dist-share">' + UI.esc(x.share) + "</span></div>";
      }).join("") + "</div></div></section>";
  }

  function capacityPanel(rows) {
    return '<section class="card" style="margin:0 0 12px"><h3 class="sec">生产统计</h3><div class="tw-metrics">' +
      metric("临时工总支出", "4,000.00") + metric("总用工时（人/天）", "90") + metric("招聘人数", "5") +
      metric("产量（件）", "100") + metric("不良品（件）", "100") + metric("良品率", "90%") +
      metric("在岗人数（人）", "9") + metric("离岗人数（人）", "1") + metric("在岗率", "90%") +
      metric("时产能（件/时）", "8.3") + metric("工作时长（时）", "12") + metric("休息时长（时）", "12") +
      '</div><div class="tw-subnote">生产统计为原稿示例值；其中“产量 100、不良品 100、良品率 90%”等数值之间的口径需核对，本页不重算、不补造产量数据。</div></section>' +
      '<section class="card"><h3 class="sec">临时工名单<span class="grow"></span><span class="muted" style="font-weight:400">共 ' +
      rows.length + " 条</span></h3>" +
      '<div class="twrap"><table><thead><tr><th>序号</th><th>姓名</th><th>临时工编号</th><th>派工车间</th>' +
      '<th>合格产出</th><th>良品率</th><th>到岗时长</th><th>离岗时长</th><th>操作</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r, i) {
        return "<tr><td>" + (i + 1) + "</td><td>" + UI.esc(r.name) + "</td><td>" + UI.esc(r.code) +
          "</td><td>" + UI.esc(r.dept) + "</td><td>" + UI.esc(r.qualified) + "</td><td>" + UI.esc(r.passRate) +
          "</td><td>" + UI.esc(r.arrivalDuration) + "</td><td>" + UI.esc(r.leaveDuration) +
          '</td><td><button type="button" class="link" data-archive-id="' + r.archiveId + '">详情</button></td></tr>';
      }).join("") : '<tr><td colspan="9"><div class="empty">暂无数据</div></td></tr>') +
      "</tbody></table></div></section>";
  }

  function writeoffPanel(rows) {
    var start = (costPage.page - 1) * costPage.pageSize;
    var pageRows = rows.slice(start, start + costPage.pageSize);
    return '<section class="card" style="margin:0 0 12px"><h3 class="sec">结算统计（只读）</h3><div class="tw-metrics">' +
      metric("总结算金额（元）", "1,111.88") + metric("待结算金额（元）", "88,888.00") +
      metric("核销中金额（元）", "1,111.88") + metric("已核销金额（元）", "1,111.00") +
      '</div><div class="tw-subnote">结算统计与下方核销记录均为原稿示例；本页不提供新增、编辑、核销、删除或付款登记。</div></section>' +
      '<section class="card"><h3 class="sec">核销记录</h3><div class="twrap"><table><thead><tr><th>序号</th>' +
      '<th>流水号</th><th>总用工时（人/天）</th><th>核销周期</th><th>结算金额（元）</th>' +
      '<th>核销金额（元）</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
      (pageRows.length ? pageRows.map(function (r, i) {
        return "<tr><td>" + (start + i + 1) + "</td><td>" + UI.esc(r.serialNo) + "</td><td>" + UI.esc(r.workDays) +
          "</td><td>" + UI.esc(r.period) + "</td><td>" + UI.esc(r.settlementAmount) + "</td><td>" +
          UI.esc(r.verifiedAmount) + "</td><td>" + UI.chip(r.status) +
          '</td><td><div class="pc-row-actions"><button type="button" data-write-detail="' + r.id + '">详情</button>' +
          '<button type="button" data-write-export="' + r.id + '">导出</button></div></td></tr>';
      }).join("") : '<tr><td colspan="8"><div class="empty">暂无数据</div></td></tr>') +
      '</tbody></table></div><div class="pc-pager" id="tw-writeoff-pager"></div></section>';
  }

  function initCostPage() {
    var root = document.getElementById("pc-app");
    if (!root || !UI) return null;

    function readFilters() {
      root.querySelectorAll("[data-query]").forEach(function (el) {
        costQuery[el.getAttribute("data-query")] = el.value;
      });
      costPage.page = 1;
    }
    function currentRows() {
      if (costQuery.tab === "capacity") return filterCostRows(capacityRows, costQuery, "capacity");
      if (costQuery.tab === "writeoff") return filterCostRows(writeoffRows, costQuery, "writeoff");
      return filterCostRows(costRows, costQuery, "cost");
    }
    function exportRows() {
      var tab = costQuery.tab;
      if (tab === "capacity") {
        UI.downloadCsv("临时工产能明细.csv", [
          { label: "姓名", key: "name" }, { label: "临时工编号", key: "code" },
          { label: "派工车间", key: "dept" }, { label: "合格产出", key: "qualified" },
          { label: "良品率", key: "passRate" }, { label: "到岗时长", key: "arrivalDuration" },
          { label: "离岗时长", key: "leaveDuration" }
        ], currentRows());
      } else if (tab === "writeoff") {
        UI.downloadCsv("临时工核销记录.csv", [
          { label: "流水号", key: "serialNo" }, { label: "总用工时（人/天）", key: "workDays" },
          { label: "核销周期", key: "period" }, { label: "结算金额（元）", key: "settlementAmount" },
          { label: "核销金额（元）", key: "verifiedAmount" }, { label: "状态", key: "status" }
        ], currentRows());
      } else {
        UI.downloadCsv("临时工成本监控明细.csv", [
          { label: "姓名", key: "name" }, { label: "临时工编号", key: "code" },
          { label: "所属部门", key: "dept" }, { label: "在岗状态", key: "status" },
          { label: "工价（元/小时）", key: "price" }, { label: "产量（件）", key: "output" },
          { label: "上岗时长（天）", key: "days" }, { label: "累计时长（小时）", key: "hours" },
          { label: "已核销工资（元）", key: "verifiedWage" }, { label: "累计工资（元）", key: "totalWage" }
        ], currentRows());
      }
      UI.toast("已导出当前筛选明细（CSV，非正式财务模板）");
    }
    function openCost(id) {
      var r = costRows.filter(function (x) { return x.id === id; })[0];
      if (!r) return;
      UI.modal({
        title: "成本监控明细（只读）", wide: true,
        body: '<div class="tw-detail-grid">' + detailItem("姓名", r.name) + detailItem("临时工编号", r.code) +
          detailItem("所属部门", r.dept) + detailItem("在岗状态", r.status) + detailItem("工价（元/小时）", r.price) +
          detailItem("产量（件）", r.output) + detailItem("上岗时长（天）", r.days) +
          detailItem("累计时长（小时）", r.hours) + detailItem("已核销工资（元）", r.verifiedWage) +
          detailItem("累计工资（元）", r.totalWage) + "</div>" +
          '<div class="tw-note" style="margin-top:16px">工价、产量、上岗与累计时长均为原稿示例，未连接考勤或结算；本页不重新计算工资。</div>'
      });
    }
    function openWriteoff(id) {
      var r = writeoffRows.filter(function (x) { return x.id === id; })[0];
      if (!r) return;
      UI.modal({
        title: "核销记录详情（只读）", wide: true,
        body: '<div class="tw-detail-grid">' + detailItem("流水号", r.serialNo) +
          detailItem("总用工时（人/天）", r.workDays) + detailItem("核销周期", r.period) +
          detailItem("结算金额（元）", r.settlementAmount) + detailItem("核销金额（元）", r.verifiedAmount) +
          detailItem("状态", r.status) + "</div>" +
          '<div class="tw-note" style="margin-top:16px">原型不执行核销、付款、编辑或删除；正式结算单、核销单及凭证字段待财务确认。</div>'
      });
    }
    function render() {
      var tab = costQuery.tab;
      var rows = currentRows();
      var filterHtml = tab === "writeoff" ? writeoffFilters() : commonFilters();
      var panel = tab === "capacity" ? capacityPanel(rows) : tab === "writeoff" ? writeoffPanel(rows) :
        costSummary() + '<section class="card" style="margin:0 0 12px"><h3 class="sec">成本监控</h3>' +
        costCards(rows) + costDetailTable(rows) + "</section>" + distributionPanel() +
        '<section class="card" style="margin-top:12px"><h3 class="sec">费用趋势</h3><div class="tw-subnote">原稿趋势图的月份、金额、工时与双柱对应关系不足以可靠还原，本版不生成趋势或预测；待图表口径确认后补充。</div></section>';
      root.innerHTML = '<div class="tw-cost-head"><div><h2>临时工成本管理</h2>' +
        "<p>只读汇总与明细 · 原稿示例数据 · 不执行结算、核销或考勤同步</p></div><div class=\"acts\">" +
        '<button type="button" class="btn" data-doc="' + DOC + '">需求文档</button>' +
        '<button type="button" class="btn primary" data-cost-export>导出当前明细</button></div></div>' +
        '<div class="card pc-filter-card"><div class="pc-filters">' + filterHtml +
        '<button type="button" class="btn primary" data-cost-search>搜索</button>' +
        '<button type="button" class="btn" data-cost-reset>重置</button></div></div>' +
        '<div class="tw-tabs"><button type="button" class="tw-tab' + (tab === "capacity" ? " on" : "") + '" data-cost-tab="capacity">临时工产能</button>' +
        '<button type="button" class="tw-tab' + (tab === "cost" ? " on" : "") + '" data-cost-tab="cost">临时工成本</button>' +
        '<button type="button" class="tw-tab' + (tab === "writeoff" ? " on" : "") + '" data-cost-tab="writeoff">临时工核销（只读）</button></div>' +
        panel;
      if (tab === "writeoff") {
        UI.pager(document.getElementById("tw-writeoff-pager"), costPage, rows.length, render);
      }
    }

    root.addEventListener("click", function (e) {
      var tabBtn = e.target.closest("[data-cost-tab]");
      var search = e.target.closest("[data-cost-search]");
      var reset = e.target.closest("[data-cost-reset]");
      var exportBtn = e.target.closest("[data-cost-export]");
      var dist = e.target.closest("[data-dist]");
      var archive = e.target.closest("[data-archive-id]");
      var costDetailBtn = e.target.closest("[data-cost-detail]");
      var writeDetailBtn = e.target.closest("[data-write-detail]");
      var writeExportBtn = e.target.closest("[data-write-export]");
      if (tabBtn) {
        readFilters();
        costTabQueries[costQuery.tab] = Object.assign({}, costQuery);
        var nextTab = tabBtn.getAttribute("data-cost-tab");
        costQuery = Object.assign({ tab: nextTab }, costTabQueries[nextTab] || {});
        costQuery.tab = nextTab;
        costPage.page = 1;
        render();
      }
      else if (search) { readFilters(); render(); UI.toast("已筛选明细；顶部原稿汇总值不重算"); }
      else if (reset) {
        var tab = costQuery.tab;
        Object.keys(costQuery).forEach(function (k) { if (k !== "tab") costQuery[k] = ""; });
        costQuery.tab = tab; costPage.page = 1; render();
      } else if (exportBtn) { readFilters(); exportRows(); }
      else if (dist) { readFilters(); distributionView = dist.getAttribute("data-dist"); render(); }
      else if (archive) {
        var id = archive.getAttribute("data-archive-id");
        if (id) window.open("sys-temp-worker-archive.html?id=" + encodeURIComponent(id), "_blank");
      } else if (costDetailBtn) openCost(costDetailBtn.getAttribute("data-cost-detail"));
      else if (writeDetailBtn) openWriteoff(writeDetailBtn.getAttribute("data-write-detail"));
      else if (writeExportBtn) {
        var rec = writeoffRows.filter(function (x) { return x.id === writeExportBtn.getAttribute("data-write-export"); })[0];
        if (rec) {
          UI.downloadCsv(rec.serialNo + "-核销记录.csv", [
            { label: "流水号", key: "serialNo" }, { label: "总用工时（人/天）", key: "workDays" },
            { label: "核销周期", key: "period" }, { label: "结算金额（元）", key: "settlementAmount" },
            { label: "核销金额（元）", key: "verifiedAmount" }, { label: "状态", key: "status" }
          ], [rec]);
          UI.toast("已导出该条记录（CSV）");
        }
      }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-query]")) { readFilters(); render(); }
    });
    render();
    return { render: render, rows: currentRows };
  }

  /* ---------------- 启动 / 可测试接口 ---------------- */

  var archiveConfig = null;
  var dispatchConfig = null;

  function initArchive() {
    archiveConfig = buildArchiveConfig();
    var root = document.getElementById("pc-app");
    bindRangeQuery(root, currentRangeQuery);
    var api = RP.init(archiveConfig);
    var wanted = "";
    try { wanted = new URLSearchParams(window.location.search).get("id") || ""; } catch (e) { wanted = ""; }
    if (wanted && api.records().some(function (r) { return r.id === wanted; })) api.select(wanted);
    return api;
  }
  function initDispatch() {
    dispatchConfig = buildDispatchConfig();
    var root = document.getElementById("pc-app");
    bindRangeQuery(root, currentRangeQuery);
    return RP.init(dispatchConfig);
  }

  if (typeof document !== "undefined") {
    injectStyle();
    var page = document.body.getAttribute("data-tw-page");
    if (page === "archive") initArchive();
    else if (page === "dispatch") initDispatch();
    else if (page === "cost") initCostPage();
  }

  var api = {
    allowedDispatchActions: allowedDispatchActions,
    inRange: inRange,
    filterCostRows: filterCostRows,
    archiveSeed: archiveSeed,
    dispatchSeed: dispatchSeed,
    getArchiveConfig: function () { return archiveConfig || (archiveConfig = buildArchiveConfig()); },
    getDispatchConfig: function () { return dispatchConfig || (dispatchConfig = buildDispatchConfig()); }
  };
  if (typeof window !== "undefined") window.TempWorkerPages = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
