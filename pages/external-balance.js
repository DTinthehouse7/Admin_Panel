(function () {
  "use strict";
  var UI = window.ProtoUI;
  function range() {
    var s = document.getElementById("balance-start").value || "—";
    var e = document.getElementById("balance-end").value || "—";
    document.getElementById("balance-range").textContent = s + " 00:00 至 " + e + " 23:59";
  }
  document.getElementById("balance-search").onclick = function () {
    var s = document.getElementById("balance-start").value;
    var e = document.getElementById("balance-end").value;
    if (s && e && s > e) { UI.toast("开始日期不能晚于结束日期", true); return; }
    range(); UI.toast("已按所选日期刷新报表（原型数据不随日期变化）");
  };
  document.getElementById("balance-reset").onclick = function () {
    document.getElementById("balance-start").value = "2026-11-07";
    document.getElementById("balance-end").value = "2026-11-07";
    range(); UI.toast("已重置为截图日期");
  };
  document.getElementById("balance-print").onclick = function () { window.print(); };
  document.getElementById("balance-export").onclick = function () {
    var columns = [
      { label: "分类", key: "type" }, { label: "单位", key: "name" },
      { label: "承上结余", key: "opening" }, { label: "入库", key: "inbound" },
      { label: "出库", key: "outbound" }, { label: "实时结余", key: "balance" }
    ];
    var rows = [
      { type: "总计", name: "", opening: -1008.17, inbound: 31.32, outbound: 5.46, balance: -1034.03 },
      { type: "客户", name: "英皇珠宝（江苏）有限公司", opening: -0.8, inbound: 0, outbound: 0, balance: -0.8 },
      { type: "客户", name: "香港高德", opening: 455.87, inbound: 0, outbound: 0, balance: 455.87 },
      { type: "客户", name: "小计", opening: 455.07, inbound: 0, outbound: 0, balance: 455.07 },
      { type: "加工商", name: "深圳市安盛华首饰制造有限公司", opening: -1273.94, inbound: 0, outbound: 0, balance: -1273.94 },
      { type: "加工商", name: "深圳市顺誉珠宝有限公司", opening: -189.3, inbound: 31.32, outbound: 5.46, balance: -215.16 },
      { type: "加工商", name: "小计", opening: -1463.24, inbound: 31.32, outbound: 5.46, balance: -1489.10 }
    ];
    UI.downloadCsv("外部往来结余表.csv", columns, rows);
  };
  range();
})();
