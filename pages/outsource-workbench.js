/* 添加委外任务 · 独立入口（工序派发页使用）
 * 与【添加排产】分开维护：本文件负责委外场景的入口与后续委外专属逻辑，
 * 共用排产工作台内核（schedule-workbench.js）。
 */
(function () {
  "use strict";

  var engine = window.WorkbenchEngine;
  if (!engine) {
    if (window.console) console.warn("[OutsourceWorkbench] 未找到工作台内核，请先引入 schedule-workbench.js");
    return;
  }

  var SCENARIO_ID = "outsource";

  window.OutsourceWorkbench = {
    scenario: SCENARIO_ID,
    title: engine.scenarios[SCENARIO_ID].title,
    open: function (opts) {
      engine.open(SCENARIO_ID, opts || {});
    },
    openAnalysis: function () {
      engine.openAnalysis();
    },
    close: engine.close
  };
})();
