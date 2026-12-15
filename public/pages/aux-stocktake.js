/* 辅料库存盘点入口：说明与盘点记录；实际下载/导入复用库存页同一弹窗 */
(function () {
  "use strict";
  var UI = window.ProtoUI, store = window.ProtoStore;
  function records() {
    var d = JSON.parse(localStorage.getItem("mes_proto_v1") || "{}");
    return d.records && Array.isArray(d.records["aux-stocktakes"]) ? d.records["aux-stocktakes"] : [];
  }
  function render() {
    var root = document.getElementById("pc-app"), list = records();
    root.innerHTML = '<section class="card pc-filter-card"><div class="pc-filters"><b>辅料库存盘点</b><span class="pc-sub-text">按性质和不合格原因记录实盘结果，导入校验与库存页一致。</span>' +
      '<button class="btn" data-doc="aux-stock-check">需求文档</button><span class="grow"></span><button class="btn primary" id="go-stock">前往库存数据开始盘点</button></div></section>' +
      '<section class="card pc-table-card"><div class="pc-table-meta"><span>本地盘点记录 ' + list.length + ' 条</span></div><div class="pc-table-wrap"><table class="pc-table"><thead><tr><th>盘点单号</th><th>保存时间</th><th>明细数</th><th>盘盈/盘亏</th><th>状态</th></tr></thead><tbody>' +
      (list.length ? list.map(function (r) {
        var diff = (r.rows || []).reduce(function (s, x) { return s + Number(x.diff || 0); }, 0);
        return "<tr><td>" + UI.esc(r.code) + "</td><td>" + UI.esc(r.createdAt) + "</td><td>" + (r.rows || []).length + "</td><td>" + diff + "</td><td>" + UI.chip(r.status) + "</td></tr>";
      }).join("") : '<tr><td colspan="5"><div class="empty">暂无盘点记录，请在库存数据页点击“开始盘点”</div></td></tr>') +
      "</tbody></table></div></section>";
    root.querySelector("#go-stock").onclick = function () {
      if (window.parent && window.parent !== window) {
        var parent = window.parent;
        try {
          var url = new URL(parent.location.href);
          url.searchParams.set("p", "sys-aux-stock");
          parent.history.pushState({ slug: "sys-aux-stock" }, "", url);
          parent.dispatchEvent(new PopStateEvent("popstate"));
        } catch (e) { window.location.href = "sys-aux-stock.html"; }
      } else window.location.href = "sys-aux-stock.html";
    };
  }
  window.addEventListener("storage", render);
  render();
})();
