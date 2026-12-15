/* 生产订单：读取共享数据层里「已审核」的客户订单
 *          支持取消审核（复用审核提示弹窗）；已派发订单支持撤回派发 */
(function () {
  "use strict";
  var store = window.ProtoStore;
  var list = document.getElementById("poList");
  var cardList = document.getElementById("poCardList") || list;
  var detail = document.getElementById("poDetail");
  if (!store || !list || !detail) return;

  var activeNo = null;

  var toastEl = null;

  var esc = window.RecordCard.esc;

  function toast(msg, ok) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);background:rgba(0,0,0,.78);color:#fff;padding:8px 16px;border-radius:4px;font-size:13px;z-index:9999;opacity:0;transition:opacity .2s";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = "1";
    clearTimeout(toastEl.__t);
    toastEl.__t = setTimeout(function () { toastEl.style.opacity = "0"; }, 1800);
  }

  var qtyOf = window.RecordCard.qtyOf;

  /* 与车间排产双向关联：读取 ws_sched_v1 中「来源订单」含本单号的排产单 */
  function linkedScheduleTasks(no) {
    var raw = null;
    try { raw = window.localStorage ? window.localStorage.getItem("ws_sched_v1") : null; } catch (e) { raw = null; }
    if (!raw) return [];
    var data;
    try { data = JSON.parse(raw); } catch (e) { return []; }
    if (!data) return [];
    var all = [].concat(data.today || [], data.balances || [], data.history || []);
    return all.filter(function (r) {
      if (!r || r.cleared || r.status === "已清除") return false;
      return (r.sourceOrders || []).map(String).indexOf(String(no)) >= 0;
    }).map(function (r) {
      var qty = Number(r.total) || 0;
      return {
        no: r.no,
        type: r.balance ? "结存排产" : "内部排产",
        partner: r.workshop || (r.products && r.products[0] && r.products[0].workshop) || "内部车间",
        qty: qty,
        done: Math.min(qty, Number(r.done) || 0),
        time: r.date,
        due: String(r.due || "").slice(0, 10)
      };
    }).sort(function (a, b) { return String(a.no).localeCompare(String(b.no)); });
  }

  /* 排产任务：优先取车间排产中已关联的排产单，再补齐委外（工序派发）任务；
   * 无关联数据时取订单上的排产任务，最后按派发路径推导 */
  function scheduleTasksOf(o) {
    var base = linkedScheduleTasks(o.no);
    if (!base.length) base = Array.isArray(o.scheduleTasks) ? o.scheduleTasks.slice() : [];
    if (base.length) {
      /* 车间排产是实时数据，委外任务来自订单上的工序派发关联，二者按排产单号去重合并 */
      (o.scheduleTasks || []).forEach(function (t) {
        if (!base.some(function (x) { return String(x.no || "") === String(t.no || ""); })) base.push(t);
      });
      return base;
    }
    var prod = o.production && o.production.status === "已派发" ? o.production : null;
    if (!prod) return [];
    var inside = prod.route === "workshop";
    var shops = ["打钉车间", "执模车间", "压光车间"];
    return (o.rows || []).map(function (r, i) {
      return {
        type: inside ? "内部排产" : "委外排产",
        partner: inside ? shops[i % shops.length] : "深圳市金宝盈珠宝首饰有限公司",
        qty: Number(r.qty) || 0,
        done: Math.min(Number(r.qty) || 0, Number(r.done) || 0),
        time: prod.dispatchedAt || o.date,
        due: r.due || o.due
      };
    });
  }

  function cardHtml(o) {
    var rows = o.rows || [];
    var total = qtyOf(o);
    var tasks = scheduleTasksOf(o);
    var scheduled = tasks.reduce(function (a, t) { return a + t.qty; }, 0);
    var finished = tasks.reduce(function (a, t) { return a + t.done; }, 0);
    var pending = Math.max(0, total - scheduled);
    var rate = scheduled > 0 ? Math.min(100, Math.round(finished * 100 / scheduled)) : 0;
    var prod = o.production && o.production.status === "已派发" ? o.production : null;
    var paused = rows.some(function (r) { return r.paused; });
    var completed = scheduled > 0 && finished >= scheduled;
    var state = paused ? "暂停生产" : completed ? "已完成" : prod ? "生产中" : "待派发";
    var tone = paused ? "orange" : state === "已完成" ? "green" : prod ? "blue" : "orange";
    var route = prod ? (prod.route === "workshop" ? "内部生产 · 车间排产" : "委外生产 · 工序派发") : "尚未派发";
    var specs = new Set(rows.map(function (r) { return r.spec || "无"; })).size;
    var overdue = 0;
    if (o.due && state !== "已完成") {
      var d0 = new Date(String(o.due).slice(0, 10) + "T00:00:00");
      if (!isNaN(d0.getTime())) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        overdue = Math.round((today.getTime() - d0.getTime()) / 86400000);
      }
    }
    var risks = [];
    if (overdue > 0) risks.push("逾期 " + overdue + " 天");
    if (paused) risks.push("暂停生产");
    if (!prod) risks.push("待派发 " + total + " 件");
    function num(label, value, received) {
      return '<div class="pd-task-number' + (received ? " pd-task-received" : "") + '"><span>' + esc(label) + "</span><b>" + esc(value) + "</b></div>";
    }
    /* 生产订单以生产过程为主体：系统单号 + 派发去向 + 生产进度 + 预交时间 */
    return '<div class="pd-card-head"><div class="pd-code-line"><span class="pd-label">系统单号: </span>' +
        '<span class="pd-code po-orderno" title="' + esc(o.no) + '">' + esc(o.no) + "</span></div>" +
        '<span class="pd-status pd-status-' + esc(tone) + '">' + esc(state) + "</span></div>" +
      '<div class="po-route-line"><span class="pd-label">派发去向: </span><b class="pd-value">' + esc(route) + "</b>" +
        (prod && prod.process
          ? '<span class="po-proc"><span class="pd-label">当前工序: </span><b class="pd-value">' + esc(prod.process) + "</b></span>"
          : "") + "</div>" +
      '<div class="po-task-line"><span class="pd-label">排产任务: </span>' +
        (tasks.length
          ? '<a href="javascript:;" class="po-task-link" data-po-tasks="' + esc(o.no) + '" title="查看排产任务明细">' + tasks.length + " 个</a>"
          : '<b class="pd-value po-task-empty">0 个</b>') + "</div>" +
      '<div class="pd-task-panel pd-task-' + esc(tone) + '">' +
        '<div class="pd-task-numbers">' +
          num("订单量", total) + num("待排量", pending) + num("排产量", scheduled, true) + num("成品量", finished, true) +
        "</div>" +
        '<div class="pd-task-progress-row"><span class="pd-task-state">' + esc(state) + "</span>" +
          '<div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + rate +
            '" aria-label="' + esc(state) + '，完成率"><i style="width:' + rate + '%"></i></div></div>' +
      "</div>" +
      '<div class="pd-info-grid pd-meta-grid">' +
        '<div class="pd-field"><span class="pd-label">规格数: </span><b class="pd-value">' + specs + " 个</b></div>" +
        '<div class="pd-field"><span class="pd-label">派发人: </span><b class="pd-value">' +
          esc(prod && prod.dispatcher ? prod.dispatcher : (o.person || "—")) + "</b></div>" +
        '<div class="pd-field"><span class="pd-label">预交时间: </span><b class="pd-value">' + esc(o.due || "—") + "</b></div>" +
      "</div>" +
      (risks.length ? '<div class="po-risk">' + risks.map(function (t) {
        return '<span class="po-risk-tag">' + esc(t) + "</span>";
      }).join("") + "</div>" : "");
  }

  function logTable(o) {
    var logs = (o && Array.isArray(o.logs)) ? o.logs : [];
    if (!logs.length) return '<div class="empty">暂无操作日志</div>';
    return '<table style="width:100%;font-size:12px;border-collapse:collapse;margin-top:8px">' +
      '<thead><tr style="background:#f6f8fb;color:#666;text-align:left">' +
      '<th style="padding:6px 8px;width:160px">操作时间</th><th style="padding:6px 8px;width:100px">操作</th>' +
      '<th style="padding:6px 8px;width:200px">状态变化</th><th style="padding:6px 8px">意见/说明</th>' +
      '<th style="padding:6px 8px;width:90px">操作人</th></tr></thead><tbody>' +
      logs.map(function (l) {
        return '<tr style="border-bottom:1px solid #eef1f5">' +
          '<td style="padding:6px 8px">' + esc(l.time) + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.action) + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.from) + ' → ' + esc(l.to) + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.opinion || "—") + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.operator) + '</td></tr>';
      }).join("") +
      "</tbody></table>";
  }

  function S(o, i) {
    var s = o && o.stats;
    return s && s[i] != null ? Number(s[i]) : 0;
  }

  function detailHtml(o) {
    var rows = o.rows || [];
    var total = qtyOf(o);
    var dispatched = o.production && o.production.status === "已派发";
    // 还原系统截图：列头锁图标 + 产品名称行内操作图标
    var LOCK = '<svg viewBox="0 0 24 24" width="10" height="10" fill="#8a909c" style="vertical-align:-1px;margin-left:3px"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>';
    var ACT = '<span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;background:#2f76cc;border-radius:3px;margin-left:5px;vertical-align:middle"><svg viewBox="0 0 24 24" width="10" height="10" fill="#fff"><path d="M3 3v8h8V3H3zm10 0v8h8V3h-8zM3 13v8h8v-8H3zm10 0v8h8v-8h-8z"/></svg></span>';
    var rowsHtml = rows.map(function (r, i) {
      return "<tr><td>" + (i + 1) + '</td><td class="blue">' + esc(r.code) + "</td><td>" + esc(r.name) +
        '</td><td class="order-img">' + window.RecordCard.productImage(r.code, r.name) + "</td><td>" +
        esc(r.spec || "无") + "</td><td>" + esc(r.custCode || "/") + "</td><td>" + r.qty + "</td><td>" + esc(r.due || o.due) + "</td></tr>";
    }).join("");
    var infos = [
      ["系统单号", o.no], ["客户名称", o.customer], ["审核状态", o.audit], ["订单来源", o.audit === "已审核" ? "客户订单审核通过" : "—"],
      ["发单日期", o.date], ["预计交货日期", o.due], ["发单对接人", o.contact || "—"], ["备注", o.note || "—"]
    ].map(function (f) {
      return '<div><label>' + f[0] + "</label><b>" + esc(f[1]) + "</b></div>";
    }).join("");

    /* 通用审核动作来自 UiStandard；「撤回派发」为生产订单扩展。
     * 本页没有编辑/删除入口，通过 capabilities 显式关闭，避免出现无处理按钮。 */
    var acts = window.UiStandard ? window.UiStandard.actionsFor(o.audit, {
      capabilities: { edit: false, del: false },
      extra: dispatched ? [{ id: "cancelDispatch", label: "撤回派发", tone: "default", order: 60 }] : []
    }) : [];
    var ACTION_HTML = {
      audit: '<button type="button" class="btn sm" onclick="event.stopPropagation();window.__po.open(\'dlg-audit\')">审核</button>',
      cancelAudit: '<button type="button" class="btn sm" onclick="event.stopPropagation();window.__po.open(\'dlg-cancel-audit\')">取消审核</button>',
      cancelDispatch: '<button type="button" class="btn sm" onclick="event.stopPropagation();window.__po.submit(\'cancelDispatch\')">撤回派发</button>'
    };
    var actions = acts.map(function (a) { return ACTION_HTML[a.id] || ""; }).join("");

    // 关联客户订单的统计：stats = [订单件数, 取消件数, 派发件数, 已交件数, 未交件数, 超交件数, 退货件数, 补货未交件数]
    var s0 = S(o, 0), s1 = S(o, 1), s3 = S(o, 3), s4 = S(o, 4), s6 = S(o, 6), s7 = S(o, 7);
    function prodRow(r, i) {
      return "<tr><td>" + (i + 1) + '</td><td class="blue">' + esc(r.code) + "</td><td>" + esc(r.name) +
        '</td><td class="order-img">' + window.RecordCard.productImage(r.code, r.name) +
        "</td><td>" + esc(r.spec || "无") + "</td>";
    }
    var deliveryBody = rows.length ? rows.map(function (r, i) {
      return prodRow(r, i) + '<td></td><td></td><td>' + r.qty + '</td><td class="blue">0</td><td>' + r.qty + "</td></tr>";
    }).join("") : '<tr><td colspan="10"><div class="empty">暂无数据</div></td></tr>';
    var cancelBody = rows.length ? rows.map(function (r, i) {
      return prodRow(r, i) + '<td></td><td></td><td>' + r.qty + '</td><td>0</td></tr>';
    }).join("") : '<tr><td colspan="9"><div class="empty">暂无数据</div></td></tr>';
    var returnBody = rows.length ? rows.map(function (r, i) {
      return prodRow(r, i) + '<td>' + r.qty + '</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td><a class="link" href="javascript:;">处理</a></td></tr>';
    }).join("") : '<tr><td colspan="12"><div class="empty">暂无数据</div></td></tr>';

    return '<div class="tabs" style="padding-left:0;padding-right:0">' +
      '<button class="tab on" data-pane="base">基本信息</button>' +
      '<button class="tab" data-pane="dispatch">派单信息</button>' +
      '<button class="tab" data-pane="delivery">交货信息</button>' +
      '<button class="tab" data-pane="cancel">取消订单</button>' +
      '<button class="tab" data-pane="return">退货信息</button>' +
      '<button class="tab" data-pane="log">操作日志</button>' +
      '<div class="acts" style="margin-left:auto;padding-bottom:6px">' + actions + "</div></div>" +

      '<div class="pane on" data-pane="base">' +
      '<div class="sec" style="margin-top:16px">订单信息<span class="subacts">' +
      (dispatched ? '<span style="font-size:12px;color:#1a9d5a">已派发到' + esc(o.production.routeLabel) + '</span>'
                  : '<span style="font-size:12px;color:#f08a24">等待派发</span>') +
      "</span></div>" +
      '<div class="info">' + infos + "</div>" +
      '<div class="sec" style="margin-top:18px">产品明细</div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + total + '</b><span>订单件数</span></div>' +
      '<div class="stat"><b>' + (dispatched ? total : 0) + '</b><span>已派件数</span></div>' +
      '<div class="stat"><b>' + (dispatched ? 0 : total) + '</b><span>待派件数</span></div>' +
      "</div>" +
      '<div class="twrap"><table><thead><tr><th>序号</th><th>产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th><th>规格信息</th>' +
      "<th>客户产品编码</th><th>订单件数</th><th>预计交货日期</th></tr></thead><tbody>" + rowsHtml + "</tbody></table></div>" +
      "</div>" +

      '<div class="pane" data-pane="dispatch">' +
      '<div class="sec" style="margin-top:16px">派发订单</div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + total + '</b><span>产品总数</span></div>' +
      '<div class="stat"><b>' + (dispatched ? total : 0) + '</b><span>派单数量</span></div>' +
      '<div class="stat" style="flex:0 0 150px"><b>' + (dispatched ? total : 0) + '/0</b><span>内部加工/外部加工</span></div>' +
      '<div class="stat"><b>' + (dispatched ? 0 : total) + '</b><span>未派数量</span></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><span class="link">自定义列</span></div>' +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:110px">产品编码 ' + LOCK + '</th><th>产品名称 ' + LOCK + '</th>' +
      '<th style="width:64px">产品图片</th>' +
      '<th style="width:140px">规格信息 ' + LOCK + '</th><th style="width:130px">最近派单日期 ' + LOCK + '</th>' +
      '<th style="width:100px">订单数量 ' + LOCK + '</th><th style="width:110px">待派单数量 ' + LOCK + '</th><th style="width:110px">已派单数量 ' + LOCK + '</th>' +
      '</tr></thead><tbody>' + (rows.length ? rows.map(function (r, i) {
        var dq = Number(r.qty) || 0;
        var dd = dispatched && o.production && o.production.dispatchedAt ? String(o.production.dispatchedAt).slice(0, 10) : "";
        return "<tr><td>" + (i + 1) + '</td><td class="blue">' + esc(r.code) + '</td><td class="blue">' + esc(r.name) + ACT + '</td>' +
          '<td class="order-img">' + window.RecordCard.productImage(r.code, r.name) + "</td>" +
          "<td>" + esc(r.spec || "无") + "</td><td>" + dd + "</td><td>" + r.qty + "</td>" +
          "<td>" + (dispatched ? 0 : dq) + '</td><td class="blue">' + (dispatched ? dq : 0) + "</td></tr>";
      }).join("") : '<tr><td colspan="9"><div class="empty">暂无数据</div></td></tr>') + '</tbody></table></div>' +
      "</div>" +

      '<div class="pane" data-pane="delivery">' +
      '<div class="sec" style="margin-top:16px">交货出库</div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + s0 + '</b><span>订单件数</span></div>' +
      '<div class="stat"><b>' + s3 + '</b><span>已交件数</span></div>' +
      '<div class="stat"><b>' + s4 + '</b><span>未交件数</span></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><span class="link">自定义列</span></div>' +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th>' +
      '<th style="width:64px">产品图片</th>' +
      '<th style="width:140px">规格信息</th><th style="width:130px">最近出货日期</th><th style="width:100px">出货人</th>' +
      '<th style="width:100px">订单件数</th><th style="width:100px">交货数量</th><th style="width:110px">待交货数量</th>' +
      '</tr></thead><tbody>' + deliveryBody + '</tbody></table></div>' +
      '</div>' +

      '<div class="pane" data-pane="cancel">' +
      '<div class="sec" style="margin-top:16px">取消信息</div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + s0 + '</b><span>订单总数</span></div>' +
      '<div class="stat"><b>' + s1 + '</b><span>取消数量</span></div>' +
      '<div class="stat"><b>' + (s0 - s1) + '</b><span>取消后数量</span></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><span class="link">自定义列</span></div>' +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th>' +
      '<th style="width:64px">产品图片</th>' +
      '<th style="width:140px">规格信息</th><th style="width:130px">最近取消日期</th><th style="width:100px">操作人</th>' +
      '<th style="width:100px">订单数量</th><th style="width:100px">取消数量</th>' +
      '</tr></thead><tbody>' + cancelBody + '</tbody></table></div>' +
      '</div>' +

      '<div class="pane" data-pane="return">' +
      '<div class="sec" style="margin-top:16px">退货信息</div>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + s6 + '</b><span>退货件数</span></div>' +
      '<div class="stat"><b>' + s6 + '</b><span>需要补货数</span></div>' +
      '<div class="stat" style="flex:0 0 150px"><b>0/' + s7 + '</b><span>已补件数/未补件数</span></div>' +
      '<div class="stat"><b>0</b><span>不补货</span></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end;margin-bottom:8px"><span class="link">自定义列</span></div>' +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th>' +
      '<th style="width:64px">产品图片</th>' +
      '<th style="width:130px">规格信息</th><th style="width:90px">订单数量</th><th style="width:90px">交货件数</th>' +
      '<th style="width:90px">退货数量</th><th style="width:90px">需补件数</th><th style="width:90px">已补件数</th>' +
      '<th style="width:100px">不补货数量</th><th style="width:70px">操作</th>' +
      '</tr></thead><tbody>' + returnBody + '</tbody></table></div>' +
      '</div>' +

      '<div class="pane" data-pane="log"><div class="sec" style="margin-top:16px">操作日志</div>' + logTable(o) + "</div>";
  }

  function showOrder(o) {
    activeNo = o && o.no ? o.no : null;
    Array.prototype.forEach.call(cardList.querySelectorAll(".po-sync"), function (n) {
      n.classList.remove("on");
    });
    var card = cardList.querySelector('.po-sync[data-no="' + o.no.replace(/"/g, "") + '"]');
    if (card) card.classList.add("on");
    detail.innerHTML = detailHtml(o);
  }

  function render() {
    Array.prototype.forEach.call(cardList.querySelectorAll(".po-sync, .po-hint"), function (n) { n.remove(); });
    var all = store.orders().filter(function (o) {
      // 与客户订单共用同一套审核状态机：展示 待审核/已审核/不通过 全部状态，
      // 在此页即可完成 审核→已审核→取消审核→不通过→重新审核 的完整流转
      return o.audit === "待审核" || o.audit === "已审核" || o.audit === "不通过";
    });
    var countEl = document.getElementById("poCount");
    if (countEl) countEl.textContent = "共" + all.length + "条数据";
    if (!all.length) {
      var hint = document.createElement("div");
      hint.className = "po-hint";
      hint.style.cssText = "color:#8a909c;font-size:12px;padding:2px 2px 10px";
      hint.textContent = "客户订单审核通过后，会在这里生成待派单记录";
      cardList.appendChild(hint);
      detail.innerHTML = '<div class="empty" style="padding:60px 20px;text-align:center">客户订单审核通过后，会在这里生成待派单记录</div>';
      return;
    }
    // 排序：待审核/不通过（待处理）→ 已审核待派单 → 已派发（底部）
    function rank(o) {
      if (o.production && o.production.status === "已派发") return 3;
      if (o.audit === "已审核") return 2;
      if (o.audit === "不通过") return 1;
      return 0;
    }
    all.sort(function (a, b) { return rank(a) - rank(b); });
    all.forEach(function (o) {
      var el = document.createElement("div");
      el.className = "po-sync po-order-card";
      el.setAttribute("data-no", o.no);
      el.innerHTML = cardHtml(o);
      cardList.appendChild(el);
    });
    showOrder(all[0]);
  }

  /* 排产任务明细弹窗：基础信息 + 对内/对外排产任务表 */
  function openTasks(no) {
    var o = findOrder(no);
    var body = document.getElementById("poTasksBody");
    if (!o || !body) return;
    var tasks = scheduleTasksOf(o);
    var total = qtyOf(o);
    var scheduled = tasks.reduce(function (a, t) { return a + t.qty; }, 0);
    var finished = tasks.reduce(function (a, t) { return a + t.done; }, 0);
    var base = '<div class="po-task-base">' +
      "<span><i>系统单号</i><b>" + esc(o.no) + "</b></span>" +
      "<span><i>订单件数</i><b>" + total + " 件</b></span>" +
      "<span><i>预交货日期</i><b>" + esc(o.due || "—") + "</b></span>" +
      "</div>";
    var rows = tasks.length ? tasks.map(function (t, i) {
      return "<tr><td>" + (t.no ? '<span class="blue">' + esc(t.no) + "</span>" : "—") + "</td><td>" + esc(t.type) + "</td><td>" + esc(t.partner) + "</td><td>" + t.qty +
        "</td><td>" + t.done + "</td><td>" + esc(t.time) + "</td><td>" + esc(t.due || "—") + "</td></tr>";
    }).join("") : '<tr><td colspan="7" class="muted" style="text-align:center;padding:18px 0">暂无排产任务</td></tr>';
    body.innerHTML =
      '<div class="dlg-sec">排产任务<span class="subacts"><span class="muted">共 ' + tasks.length +
        " 个任务 · 排产 " + scheduled + " 件 · 已完成 " + finished + " 件</span></span></div>" +
      base +
      '<div class="twrap"><table class="po-task-table"><thead><tr>' +
        "<th>排产单号</th><th>排产类型</th><th>加工商名称</th><th>排产数</th><th>已完成数</th><th>排产时间</th><th>预交货时间</th>" +
      "</tr></thead><tbody>" + rows + "</tbody></table></div>";
    openDlg("dlg-po-tasks");
  }

  function findOrder(no) {
    return store.orders().filter(function (o) { return o.no === no; })[0];
  }

  list.addEventListener("click", function (e) {
    var taskLink = e.target.closest("[data-po-tasks]");
    if (taskLink) {
      var tno = taskLink.getAttribute("data-po-tasks");
      var t = findOrder(tno);
      if (t) showOrder(t);
      openTasks(tno);
      return;
    }
    var synced = e.target.closest(".po-sync");
    if (synced) {
      var no = synced.getAttribute("data-no");
      var o = findOrder(no);
      if (o) showOrder(o);
      return;
    }
  });

  // 详情区按钮已改行内 onclick（window.__po），此处仅保留页签切换
  detail.addEventListener("click", function (e) {
    var tab = e.target.closest(".tab[data-pane]");
    if (!tab) return;
    Array.prototype.forEach.call(detail.querySelectorAll(".tab"), function (t) { t.classList.remove("on"); });
    Array.prototype.forEach.call(detail.querySelectorAll(".pane"), function (p) { p.classList.remove("on"); });
    tab.classList.add("on");
    var pane = detail.querySelector('.pane[data-pane="' + tab.getAttribute("data-pane") + '"]');
    if (pane) pane.classList.add("on");
  });

  /* ===== 与产品档案一致：window.__po 全局对象 + 行内 onclick ===== */
  function closeAll() {
    Array.prototype.forEach.call(document.querySelectorAll(".dlg-mask"), function (m) { m.classList.remove("open"); });
  }
  function openDlg(id) {
    closeAll();
    var m = document.getElementById(id);
    if (!m) return;
    // 打开时重置：默认「通过」+ 清空意见
    var pass = m.querySelector('input[name="poAuditResult"][value="pass"], input[name="poCancelResult"][value="pass"]');
    if (pass) pass.checked = true;
    var ta = m.querySelector("textarea");
    if (ta) ta.value = "";
    m.classList.add("open");
  }
  function refresh(no) {
    render();
    var f = no ? findOrder(no) : null;
    if (f) showOrder(f);
  }
  function submit(kind) {
    var no = activeNo;
    if (!no) { toast("请先在左侧选择订单"); return; }
    if (kind === "audit") {
      var m = document.getElementById("dlg-audit");
      var checked = m && m.querySelector('input[name="poAuditResult"]:checked');
      var pass = !checked || checked.value === "pass";
      var ta = m && m.querySelector("textarea");
      var res = store.transition("audit", no, { pass: pass, opinion: ta ? ta.value : "" });
      if (!res.ok) { toast(res.message); return; }
      closeAll(); refresh(no);
      toast("审核" + (pass ? "通过" : "不通过") + "完成");
    } else if (kind === "cancelAudit") {
      var res2 = store.transition("cancelAudit", no, {});
      if (!res2.ok) { toast(res2.message); return; }
      closeAll(); refresh(no);
      toast("已取消审核，订单变为不通过");
    } else if (kind === "cancelDispatch") {
      var res3 = store.transition("cancelDispatch", no, { reason: "原型演示撤回" });
      if (!res3.ok) { toast(res3.message); return; }
      closeAll(); refresh(no);
      toast(res3.message);
    }
  }
  window.__po = { open: openDlg, close: closeAll, submit: submit, openTasks: openTasks };

  // 遮罩点击关闭（仅点遮罩本身，点弹窗内不关闭）—— 与产品档案一致
  Array.prototype.forEach.call(document.querySelectorAll(".dlg-mask"), function (m) {
    m.addEventListener("click", function (e) { if (e.target === m) closeAll(); });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });

  render();
  store.subscribe(function () {
    var prev = activeNo;
    render();
    var o = prev ? findOrder(prev) : null;
    if (o) showOrder(o);
  });
})();
