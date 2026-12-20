/* 订单/生产截图版原型通用交互：卡片选择、全选、详情页签、查询/重置提示 */
(function () {
  "use strict";

  var toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "__toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl.__timer);
    toastEl.__timer = setTimeout(function () { toastEl.classList.remove("show"); }, 1800);
  }
  window.protoToast = toast;

  var cardsWrap = document.getElementById("cards");
  var selCount = document.getElementById("selCount");
  function allCards() {
    return cardsWrap ? Array.prototype.slice.call(cardsWrap.querySelectorAll(".card-item")) : [];
  }
  function syncCount() {
    var n = allCards().filter(function (c) { return c.querySelector(".ck").checked; }).length;
    if (selCount) selCount.textContent = n;
  }

  if (cardsWrap) {
    cardsWrap.addEventListener("click", function (e) {
      var c = e.target.closest(".card-item");
      if (!c || e.target.classList.contains("ck")) return;
      allCards().forEach(function (x) { x.classList.remove("on"); });
      c.classList.add("on");
      if (window.protoShowCard) window.protoShowCard(allCards().indexOf(c));
    });
    cardsWrap.addEventListener("change", function (e) {
      if (e.target.classList.contains("ck")) syncCount();
    });
  }

  var checkAll = document.getElementById("checkAll");
  if (checkAll) {
    checkAll.addEventListener("change", function (e) {
      allCards().forEach(function (c) { c.querySelector(".ck").checked = e.target.checked; });
      syncCount();
    });
  }
  var clearSel = document.getElementById("clearSel");
  if (clearSel) {
    clearSel.addEventListener("click", function () {
      allCards().forEach(function (c) {
        c.querySelector(".ck").checked = false;
        c.classList.remove("on");
      });
      if (checkAll) checkAll.checked = false;
      syncCount();
      toast("已清空选项");
    });
  }

  /* 详情页签（委托，详情内容为动态渲染） */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".detail .dtab");
    if (!btn) return;
    var pane = btn.getAttribute("data-panel");
    document.querySelectorAll(".detail .dtab").forEach(function (x) {
      x.classList.toggle("on", x === btn);
    });
    document.querySelectorAll(".detail .panel").forEach(function (p) {
      p.classList.toggle("on", p.getAttribute("data-panel") === pane);
    });
  });

  /* 页面级页签 */
  document.querySelectorAll(".ptab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      if (tab.classList.contains("on")) return;
      toast("切换到「" + tab.textContent.trim() + "」（原型演示）");
    });
  });

  /* 查询 / 重置 */
  var btnSearch = document.getElementById("btnSearch");
  if (btnSearch) btnSearch.addEventListener("click", function () { toast("模拟查询：已应用筛选条件（原型演示）"); });
  var btnReset = document.getElementById("btnReset");
  if (btnReset) {
    btnReset.addEventListener("click", function () {
      document.querySelectorAll(".filters input").forEach(function (i) { i.value = ""; });
      document.querySelectorAll(".filters select").forEach(function (s) { s.selectedIndex = 0; });
      toast("模拟重置：已清空查询条件（原型演示）");
    });
  }

  /* 操作按钮提示（委托，详情内容为动态渲染） */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-toast]");
    if (!el) return;
    toast(el.getAttribute("data-toast") + "（原型演示）");
  });

  /* 按BOM / 按车间（委托） */
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".detail .seg button");
    if (!b) return;
    b.parentNode.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
    toast(b.textContent.trim() === "按BOM" ? "已切换为按BOM查看（原型演示）" : "已切换为按车间查看（原型演示）");
  });
})();
