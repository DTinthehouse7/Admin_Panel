/* 新增车间排产：查询条件切换左侧卡片列。
 * u516 = 按订单（界面内）；u604 = 按客户（界面外左下）；u692 = 按产品（界面外右下）。
 * 三列统一归位到界面内同一位置，任何时候只显示当前查询条件对应的一列，
 * 其余 display:none（不计入弹窗的内容尺寸测量）。
 */
(function () {
  "use strict";

  function init() {
    var home = document.getElementById("u516");
    var byCustomer = document.getElementById("u604");
    var byProduct = document.getElementById("u692");
    if (!home || !byCustomer || !byProduct) return;

    var columns = { order: home, customer: byCustomer, product: byProduct };
    var buttons = [
      { id: "u815", key: "order" },
      { id: "u816", key: "product" },
      { id: "u817", key: "customer" }
    ];

    /* 归位：与界面内「按订单」列同一位置（left 22 / top 135） */
    Object.keys(columns).forEach(function (k) {
      var el = columns[k];
      el.style.left = "22px";
      el.style.top = "135px";
      el.style.visibility = "visible";
    });

    function show(key) {
      Object.keys(columns).forEach(function (k) {
        columns[k].style.display = k === key ? "" : "none";
      });
      buttons.forEach(function (b) {
        var t = document.getElementById(b.id + "_text");
        if (!t) return;
        var on = b.key === key;
        t.style.color = on ? "#2f76cc" : "";
        t.style.fontWeight = on ? "600" : "";
      });
    }

    buttons.forEach(function (b) {
      var el = document.getElementById(b.id);
      if (!el || el.__viewBound) return;
      el.__viewBound = true;
      el.style.cursor = "pointer";
      el.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        show(b.key);
      }, true);
    });

    show("order");
  }

  init();
  window.addEventListener("load", init);
})();
