/* 工序派发：读取共享数据层里已派发且 route=process 的客户订单，展示为待派发卡片 */
(function () {
  "use strict";
  var store = window.ProtoStore;
  var cardsWrap = document.getElementById("cards");
  var detail = document.getElementById("detail");
  if (!store || !cardsWrap || !detail) return;

  var esc = window.RecordCard.esc;

  var qtyOf = window.RecordCard.qtyOf;

  function logSection(o) {
    var logs = (o && Array.isArray(o.logs)) ? o.logs : [];
    if (!logs.length) return '<div class="empty">暂无操作日志</div>';
    return '<table style="width:100%;font-size:12px;border-collapse:collapse;margin-top:8px">' +
      '<thead><tr style="background:#f6f8fb;color:#666;text-align:left">' +
      '<th style="padding:6px 8px;width:150px">操作时间</th><th style="padding:6px 8px;width:100px">操作</th>' +
      '<th style="padding:6px 8px;width:200px">状态变化</th><th style="padding:6px 8px">意见</th></tr></thead><tbody>' +
      logs.map(function (l) {
        return '<tr style="border-bottom:1px solid #eef1f5">' +
          '<td style="padding:6px 8px">' + esc(l.time) + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.action) + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.from) + ' → ' + esc(l.to) + '</td>' +
          '<td style="padding:6px 8px">' + esc(l.opinion || "—") + '</td></tr>';
      }).join("") + "</tbody></table>";
  }

  function cardHtml(o) {
    var rows = o.rows || [];
    var first = rows[0] || {};
    var total = qtyOf(o);
    var returned = rows.reduce(function (a, r) { return a + (Number(r.returned) || 0); }, 0);
    var outstanding = Math.max(0, total - returned);
    var rate = total > 0 ? Math.min(100, Math.round(returned * 100 / total)) : 0;
    return window.RecordCard.productCard({
      code: first.code || o.no,
      name: first.name || "—",
      image: window.RecordCard.productImage(first.code, first.name),
      status: "待派发",
      tone: "orange",
      no: "GXPF-" + o.no,
      noLabel: "派发单号: ",
      numbers: [["未交回", outstanding], ["派发数", total], ["已交回", returned, true], ["交回率", rate + "%"]],
      state: outstanding === 0 ? "已交清" : "待派发",
      rate: rate,
      meta: [
        ["规格数", new Set(rows.map(function (r) { return r.spec || "无"; })).size + " 个"],
        ["客户名称", o.customer],
        ["派发日期", o.production.dispatchedAt]
      ],
      checkbox: true
    });
  }

  function detailHtml(o) {
    var rows = o.rows || [];
    var total = qtyOf(o);
    var rowsHtml = rows.map(function (r, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(r.code) + "</td><td>" + esc(r.name) +
        '</td><td class="order-img">' + window.RecordCard.productImage(r.code, r.name) + "</td><td>" +
        esc(r.spec || "无") + "</td><td>" + r.qty + "</td><td>" + esc(r.due || o.due) + "</td></tr>";
    }).join("");

    return '<div class="dhead"><div class="dtabs">' +
      '<button type="button" class="dtab on" data-panel="basic">基本信息</button>' +
      '<button type="button" class="dtab" data-panel="ship">发货信息</button>' +
      '<button type="button" class="dtab" data-panel="receive">收货信息</button>' +
      '<button type="button" class="dtab" data-panel="logs">操作日志</button>' +
      '</div><div class="dacts">' +
      '<button type="button" class="btn" data-action="cancelDispatch">撤回派发</button>' +
      '<button type="button" class="btn primary">编辑派发单</button>' +
      "</div></div>" +

      '<div class="panel on" data-panel="basic">' +
      '<h3 class="sec">派发信息<span class="subacts"><span style="font-size:12px;color:#f08a24">来源：客户订单已派发到工序</span></span></h3>' +
      '<div class="info" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + [
        ["派发单号", "GXPF-" + o.no], ["派发状态", "待审核"], ["派发时间", o.production.dispatchedAt],
        ["客户名称", o.customer], ["派发件数", total], ["预计交期", o.due]
      ].map(function (f) {
        return '<div><label>' + f[0] + '</label><b>' + esc(f[1]) + "</b></div>";
      }).join("") + "</div>" +
      '<h3 class="sec">待派发明细</h3>' +
      '<div class="stats compact">' +
      '<div class="stat"><b>' + total + '</b><span>派发数量</span></div>' +
      '<div class="stat"><b>0</b><span>已交回</span></div>' +
      '<div class="stat"><b>' + total + '</b><span>待交回</span></div>' +
      "</div>" +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th>' +
      '<th style="width:64px">产品图片</th>' +
      '<th style="width:180px">规格信息</th><th style="width:100px">派发数量</th><th style="width:140px">预计交期</th></tr></thead><tbody>' +
      rowsHtml + "</tbody></table></div>" +
      "</div>" +

      '<div class="panel" data-panel="ship"><div class="empty">暂无发货记录</div></div>' +
      '<div class="panel" data-panel="receive"><div class="empty">暂无收货记录</div></div>' +
      '<div class="panel" data-panel="logs"><h3 class="sec" style="margin-top:4px">操作日志</h3>' + logSection(o) + "</div>";
  }

  function render() {
    Array.prototype.forEach.call(cardsWrap.querySelectorAll(".pd-sync"), function (n) { n.remove(); });
    var firstDemo = cardsWrap.querySelector(".card-item");

    var all = store.dispatched().filter(function (o) {
      return o.production && o.production.route === "process";
    });

    all.forEach(function (o) {
      var el = document.createElement("div");
      el.className = "card-item pd-sync";
      el.setAttribute("data-no", o.no);
      el.innerHTML = cardHtml(o);
      cardsWrap.insertBefore(el, firstDemo);
    });
  }

  function findOrder(no) {
    return store.dispatched().filter(function (o) {
      return o.production && o.production.route === "process" && o.no === no;
    })[0];
  }

  function toast(msg) {
    if (!window.__pdToast) {
      window.__pdToast = document.createElement("div");
      window.__pdToast.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);background:rgba(0,0,0,.78);color:#fff;padding:8px 16px;border-radius:4px;font-size:13px;z-index:9999";
      document.body.appendChild(window.__pdToast);
    }
    window.__pdToast.textContent = msg;
    window.__pdToast.style.opacity = "1";
    clearTimeout(window.__pdToast.__t);
    window.__pdToast.__t = setTimeout(function () { window.__pdToast.style.opacity = "0"; }, 1800);
  }

  cardsWrap.addEventListener("click", function (e) {
    var cardItem = e.target.closest(".card-item");
    if (!cardItem) return;
    var isSynced = cardItem.classList.contains("pd-sync");
    Array.prototype.forEach.call(cardsWrap.querySelectorAll(".card-item"), function (c) {
      c.classList.remove("on");
    });
    cardItem.classList.add("on");
    if (isSynced) {
      var no = cardItem.getAttribute("data-no");
      var o = findOrder(no);
      if (o) detail.innerHTML = detailHtml(o);
    }
  });

  detail.addEventListener("click", function (e) {
    var tab = e.target.closest(".detail .dtab, .detail .tabs .tab");
    if (tab && tab.getAttribute("data-panel")) {
      Array.prototype.forEach.call(detail.querySelectorAll(".dtab, .tab"), function (t) { t.classList.remove("on"); });
      Array.prototype.forEach.call(detail.querySelectorAll(".panel, .pane"), function (p) { p.classList.remove("on"); });
      tab.classList.add("on");
      var pane = detail.querySelector('.panel[data-panel="' + tab.getAttribute("data-panel") + '"], .pane[data-panel="' + tab.getAttribute("data-panel") + '"]');
      if (pane) pane.classList.add("on");
      return;
    }
    var btnCancel = e.target.closest("[data-action='cancelDispatch']");
    if (btnCancel) {
      var active = cardsWrap.querySelector(".card-item.pd-sync.on");
      if (!active) { toast("请先选择已派发的订单"); return; }
      var no2 = active.getAttribute("data-no");
      var r = store.transition("cancelDispatch", no2, { reason: "工序派发撤回" });
      if (!r.ok) { toast(r.message); return; }
      toast(r.message);
      render();
      detail.innerHTML = '<div class="muted" style="padding:40px;text-align:center">暂无选中记录</div>';
    }
  });

  render();
  store.subscribe(render);
})();
