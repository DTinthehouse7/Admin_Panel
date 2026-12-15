(function () {
  "use strict";
  var UI = window.ProtoUI;
  var materialRows = [
    { name: "承上结余", values: [5408.55, 1590.68, 1500.02, 100.01, 1007.25, 50.78, 205.8, 0.35, 9863.44], cls: "opening" },
    { name: "账面结余", values: [6718.62, 1590.68, 1500.14, 100.01, 1007.25, 50.78, 205.8, 0.35, 11173.63], cls: "" },
    { name: "实盘库存", values: [0, 0, 0, 0, 0, 0, 0, 0, 0], cls: "" },
    { name: "盘点差异", values: [6718.62, 1590.68, 1500.14, 100.01, 1007.25, 50.78, 205.8, 0.35, 11173.63], cls: "subtotal" }
  ];
  function num(v) { return Number(v).toFixed(2); }
  document.getElementById("daily-material-body").innerHTML = materialRows.map(function (row) {
    return '<tr class="' + row.cls + '"><td>' + row.name + "</td>" + row.values.map(function (v) {
      return '<td class="num">' + num(v) + "</td>";
    }).join("") + "</tr>";
  }).join("");

  var shorts = [
    { period: "日", values: [0.120, 0, 0, 0, 0, 0, 0, 0] },
    { period: "月", values: [0.120, 0, 0, 0, 0, 0, 0, 0] },
    { period: "年", values: [9.560, -7.381, 0.045, 0.010, -0.020, -0.610, -24.500, null] }
  ];
  shorts.forEach(function (r) {
    if (r.values[7] == null) r.values[7] = r.values.slice(0, 7).reduce(function (a, b) { return a + b; }, 0);
  });
  document.getElementById("daily-short-body").innerHTML = shorts.map(function (r) {
    return "<tr><td>" + r.period + "</td>" + r.values.map(function (v) { return '<td class="num">' + v.toFixed(3) + "</td>"; }).join("") + "</tr>";
  }).join("");
  var losses = [["日", 0, 0, 0, 0], ["月", -1.120, 0, 0, 0], ["年", -576.624, 0, 0, 15000.000]];
  document.getElementById("daily-loss-body").innerHTML = losses.map(function (r) {
    return "<tr><td>" + r[0] + "</td>" + r.slice(1).map(function (v) { return '<td class="num">' + v.toFixed(3) + "</td>"; }).join("") + "</tr>";
  }).join("");
  var gold = [
    ["客户总金料结余", "加工商总金料结余", "个人总金料结余", "其他总金料结余"],
    [-289526.200, 5986.650, 0.000, 5.250],
    ["初始库存", "需补仓数据", "公司总金料", "实际库存"],
    [0, 287360.67, 15599.61, -272360.67]
  ];
  document.getElementById("daily-gold-body").innerHTML = gold.map(function (row, i) {
    if (i % 2 === 0) return "<tr>" + row.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr>";
    return "<tr>" + row.map(function (x) { return '<td class="num">' + (i === 1 ? x.toFixed(3) : Number(x).toFixed(2)) + "</td>"; }).join("") + "</tr>";
  }).join("");

  function updateRange() {
    var date = document.getElementById("daily-date").value || "—";
    var count = document.getElementById("daily-count").value;
    document.getElementById("daily-range").textContent = "盘点日期：" + date + "　" + count + "盘点";
  }
  document.getElementById("daily-search").onclick = function () { updateRange(); UI.toast("已按所选条件刷新（原型数据不随条件变化）"); };
  document.getElementById("daily-reset").onclick = function () {
    document.getElementById("daily-date").value = "2026-08-17";
    document.getElementById("daily-count").selectedIndex = 0;
    updateRange(); UI.toast("已重置为截图条件");
  };
  document.getElementById("daily-print").onclick = function () { window.print(); };
  document.getElementById("daily-export").onclick = function () {
    var columns = [
      { label: "区块", key: "section" }, { label: "项目", key: "item" },
      { label: "产品/内部短差", key: "v1" }, { label: "配件/客户短差", key: "v2" },
      { label: "板料/加工商短差", key: "v3" }, { label: "余料/个人短差", key: "v4" },
      { label: "次料/其他短差", key: "v5" }, { label: "焊料/盘点短差", key: "v6" },
      { label: "废料/异常短差", key: "v7" }, { label: "金粉/合计", key: "v8" }, { label: "合计/备注", key: "v9" }
    ];
    var rows = [];
    materialRows.forEach(function (r) {
      var row = { section: "料类库存", item: r.name };
      r.values.forEach(function (v, i) { row["v" + (i + 1)] = v; });
      rows.push(row);
    });
    shorts.forEach(function (r) {
      var row = { section: "短差统计", item: r.period };
      r.values.forEach(function (v, i) { row["v" + (i + 1)] = v; });
      rows.push(row);
    });
    UI.downloadCsv("日结表.csv", columns, rows);
  };
  updateRange();
})();
