/* 发邮件记录：依据 0_5、发送记录 / u1238 */
(function () {
  "use strict";
  var UI = window.ProtoUI;
  var companies = ["深圳市粤泰华首饰有限公司", "深圳市顺誉珠宝有限公司", "深圳市安盛华首饰制造有限公司"];
  var mails = [];
  for (var i = 0; i < 23; i++) {
    var day = i < 4 ? "2026-05-07" : "2026-04-30";
    var no = i < 4 ? "YJ20260507000" + (4 - i) : "YJ2026043000" + (20 - i);
    var related = i < 2 ? "JGSPC202605060002" : "JGSPC202603300002";
    mails.push({
      id: i + 1, bizType: "派发订单", flowNo: no, relatedNo: related,
      target: companies[i % companies.length],
      receiver: i === 2 ? "14" : i === 3 ? "1@qq.com" : i === 10 ? "12341567" : i >= 11 ? "XX@XX.com" : "1470876970@qq.com",
      sendTime: day + " " + (i < 4 ? ["12:00:03", "11:58:52", "11:58:23", "11:38:41"][i] : "1" + (7 - i % 6) + ":0" + (i % 6) + ":22"),
      senderMail: i >= 10 ? "wdldxgb@163.com" : "1470876970@qq.com",
      sender: i >= 9 ? "王五" : "xz", status: i % 8 === 0 ? "发送失败" : "发送成功",
      error: i % 8 === 0 ? "原型示例：邮箱地址格式异常" : ""
    });
  }
  var columns = [
    { key: "index", label: "序号", locked: true }, { key: "bizType", label: "业务类型" },
    { key: "flowNo", label: "发送流水号" }, { key: "relatedNo", label: "关联单号" },
    { key: "target", label: "发送对象" }, { key: "receiver", label: "接收邮箱号" },
    { key: "sendTime", label: "发送时间" }, { key: "senderMail", label: "发送邮箱号" },
    { key: "sender", label: "发送人" }, { key: "status", label: "发送状态" }, { key: "actions", label: "操作", locked: true }
  ];
  var state = { page: 1, pageSize: 30, query: {}, hidden: {} };
  function value(r, key, index) {
    if (key === "index") return (state.page - 1) * state.pageSize + index + 1;
    if (key === "flowNo") return '<span class="pc-no">' + UI.esc(r.flowNo) + "</span>";
    if (key === "status") return UI.chip(r.status);
    if (key === "actions") return '<button class="link" data-mail-detail="' + r.id + '" style="border:0;background:transparent">详情</button>';
    return UI.esc(r[key]);
  }
  function filtered() {
    return mails.filter(function (r) {
      var q = state.query;
      if (q.flowNo && r.flowNo.indexOf(q.flowNo.trim()) < 0) return false;
      if (q.bizType && r.bizType !== q.bizType) return false;
      if (q.relatedNo && r.relatedNo.indexOf(q.relatedNo.trim()) < 0) return false;
      if (q.startDate && r.sendTime.slice(0, 10) < q.startDate) return false;
      if (q.endDate && r.sendTime.slice(0, 10) > q.endDate) return false;
      return true;
    });
  }
  function render() {
    var list = filtered();
    var start = (state.page - 1) * state.pageSize;
    var rows = list.slice(start, start + state.pageSize);
    document.getElementById("mail-count").textContent = "共 " + list.length + " 条发送记录";
    document.getElementById("mail-head").innerHTML = "<tr>" + columns.map(function (c) {
      return state.hidden[c.key] ? "" : "<th>" + c.label + "</th>";
    }).join("") + "</tr>";
    document.getElementById("mail-body").innerHTML = rows.length ? rows.map(function (r, i) {
      return "<tr>" + columns.map(function (c) {
        return state.hidden[c.key] ? "" : "<td" + (c.key === "target" ? ' title="' + UI.esc(r.target) + '"' : "") + ">" + value(r, c.key, i) + "</td>";
      }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="10"><div class="empty">暂无数据</div></td></tr>';
    UI.pager(document.getElementById("mail-pager"), state, list.length, render);
  }
  function saveFilters() {
    document.querySelectorAll("[data-query]").forEach(function (el) { state.query[el.getAttribute("data-query")] = el.value; });
    state.page = 1;
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-mail-action]");
    if (btn) {
      var action = btn.getAttribute("data-mail-action");
      if (action === "search") {
        saveFilters();
        var q = state.query;
        if (q.startDate && q.endDate && q.startDate > q.endDate) { UI.toast("开始日期不能晚于结束日期", true); return; }
        render();
      }
      if (action === "reset") {
        document.querySelectorAll("[data-query]").forEach(function (el) { el.value = ""; });
        state.query = {}; state.page = 1; render();
      }
      if (action === "export") {
        var exportRows = filtered();
        UI.downloadCsv("发邮件记录.csv", columns.filter(function (c) { return c.key !== "index" && c.key !== "actions"; }).map(function (c) {
          return { label: c.label, value: function (r) { return c.key === "status" ? r.status : r[c.key]; } };
        }), exportRows);
        UI.toast("已导出当前筛选结果");
      }
      if (action === "columns") {
        UI.modal({ title: "自定义列", body: '<div class="pc-column-list">' + columns.filter(function (c) { return !c.locked; }).map(function (c) {
          return "<label><input type=\"checkbox\" data-column=\"" + c.key + "\"" + (state.hidden[c.key] ? "" : " checked") + ">" + c.label + "</label>";
        }).join("") + "</div>", right: true, footer: '<button class="btn" data-pc-close>取消</button><button class="btn primary" id="mail-columns-save">确定</button>',
          onMount: function (mask) {
            mask.querySelector("#mail-columns-save").onclick = function () {
              mask.querySelectorAll("[data-column]").forEach(function (cb) { state.hidden[cb.getAttribute("data-column")] = !cb.checked; });
              render(); UI.closeModal();
            };
          }
        });
      }
      return;
    }
    var detail = e.target.closest("[data-mail-detail]");
    if (detail) {
      var r = mails.filter(function (x) { return x.id === Number(detail.getAttribute("data-mail-detail")); })[0];
      UI.modal({
        title: "邮件发送详情", wide: true, right: true,
        body: '<div class="pc-info-grid">' + [["业务类型", r.bizType], ["发送流水号", r.flowNo], ["关联单号", r.relatedNo], ["发送对象", r.target], ["接收邮箱", r.receiver], ["发送邮箱", r.senderMail], ["发送时间", r.sendTime], ["发送人", r.sender], ["发送状态", r.status]].map(function (x) {
          return '<div class="pc-info-item"><label>' + x[0] + "</label><b>" + UI.esc(x[1]) + "</b></div>";
        }).join("") + '</div><h3 class="pc-sec">邮件内容</h3><div class="pc-audit-count">原型仅保留发送记录结构；邮件正文、附件及真实发送接口尚未提供。</div>' +
        (r.error ? '<div class="pc-audit-count"><span class="skip">' + UI.esc(r.error) + "</span></div>" : ""),
        footer: '<button class="btn primary" data-pc-close>关闭</button>'
      });
    }
  });
  render();
})();
