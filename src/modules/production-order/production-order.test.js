import test from "node:test";
import assert from "node:assert/strict";
import { productionMetrics, dispatchMetrics, orderQty, uniqueSpecCount } from "../../domain/order-metrics.js";
import { linkedScheduleTasks, scheduleTasksOf, filterProductionOrders, productionPartner, productionDueLabel, productionType, productionUnit, PRODUCTION_FACTORY, taskProducts, taskRemaining, taskFinishedGoods, taskScheduledQty, taskAdjustedQty, taskReplenishPending, taskCancelledQty, taskPendingDelivery, taskReturnedQty, taskReturnRequiredQty, taskReplenishRequired, taskReplenishedQty, taskReplenishUnreplenished } from "../../domain/schedule-tasks.js";
import { productionSheetData, returnProductsData, dispatchProductRows, completeProductIdentity } from "../../domain/production-modals.js";

const order = {
  no: "20261200526120005",
  audit: "已审核",
  due: "2026-12-06",
  rows: [
    { code: "160128", spec: "圈口:56毫米", qty: 230 },
    { code: "PJ30002", spec: "宽:12.7毫米", qty: 240 }
  ],
  production: { status: "已派发", route: "workshop" },
  scheduleTasks: [
    { no: "WS-1", type: "内部排产", partner: "压光车间", qty: 130, done: 75 },
    { no: "GX-1", type: "委外排产", partner: "一佳", qty: 100, done: 0 }
  ]
};

test("订单数量与规格数来自明细，不依赖 HTML", () => {
  assert.equal(orderQty(order), 470);
  assert.equal(uniqueSpecCount(order), 2);
});

test("四项生产指标保持现有口径", () => {
  const tasks = scheduleTasksOf(order, null);
  const metrics = productionMetrics(order, tasks);
  assert.deepEqual(metrics, { total: 470, scheduled: 230, finished: 75, pending: 240, rate: 33 });
});

test("排产状态按任务类型拆分内部加工、外部加工与完成品", () => {
  const tasks = scheduleTasksOf(order, null);
  assert.deepEqual(dispatchMetrics(order, tasks), { total: 470, internal: 130, external: 100, finished: 75 });
});

test("排产类型按数据来源显示内部生产或委外生产", () => {
  const tasks = scheduleTasksOf(order, null);
  assert.equal(productionType(tasks[0]), "内部生产");
  assert.equal(productionType(tasks[1]), "委外生产");
  assert.equal(productionType({ type: "结存排产", source: "workshop" }), "内部生产");
  assert.equal(productionType({ type: "委外排产", source: "dispatch" }), "委外生产");
});

test("加工单位本厂显示本厂名称，委外显示加工商，多个单位显示多加工单位", () => {
  assert.equal(productionUnit({ partner: "压光车间", source: "workshop", type: "内部排产" }), PRODUCTION_FACTORY);
  assert.equal(productionUnit({ partner: "一佳", source: "dispatch", type: "委外排产" }), "一佳");
  assert.equal(productionPartner([{ partner: "压光车间" }]), PRODUCTION_FACTORY);
  assert.equal(productionPartner([{ partner: "压光车间" }, { partner: "打砂车间" }]), PRODUCTION_FACTORY);
  assert.equal(productionPartner([{ partner: "压光车间" }, { partner: "深圳市一佳珠宝有限公司", type: "委外排产", source: "dispatch" }]), "多加工单位");
  assert.equal(productionPartner([]), "—");
});

test("排产任务未完成数与演示成品数", () => {
  assert.equal(taskRemaining({ qty: 130, done: 75 }), 55);
  const goods = taskFinishedGoods({ no: "42152050526120196", done: 75 });
  assert.ok(goods <= 75 && goods >= 70);
  assert.equal(taskFinishedGoods({ no: "X", done: 2 }), Math.max(0, 2 - ("X".charCodeAt(0) % 6)));
  const task = { no: "A1", qty: 130, done: 75 };
  assert.equal(taskScheduledQty(task), 130);
  assert.ok(taskAdjustedQty(task) >= 0 && taskAdjustedQty(task) <= 3);
  assert.ok(taskReplenishPending(task) >= 0 && taskReplenishPending(task) <= 5);
  assert.ok(taskCancelledQty(task) >= 0 && taskCancelledQty(task) <= 3);
  assert.equal(taskPendingDelivery(task), 55);
  assert.ok(taskReturnedQty(task) >= 0 && taskReturnedQty(task) <= 3);
});

test("退货补货数量优先使用行内字段，未补货扣除已补与不补货", () => {
  const task = { returned: 5, replenished: 2, noReplenish: 1 };
  assert.equal(taskReplenishRequired(task), 5);
  assert.equal(taskReplenishedQty(task), 2);
  assert.equal(taskReplenishUnreplenished(task), 2);
  const explicit = { replenishRequired: 8, replenishedQty: 3, unreplenishedQty: 4 };
  assert.equal(taskReplenishRequired(explicit), 8);
  assert.equal(taskReplenishedQty(explicit), 3);
  assert.equal(taskReplenishUnreplenished(explicit), 4);
});

test("应退货数不小于已退货，并优先使用显式字段", () => {
  const task = { no: "GX-1", returned: 5 };
  assert.equal(taskReturnedQty(task), 5);
  assert.ok(taskReturnRequiredQty(task) >= 5 && taskReturnRequiredQty(task) <= 8);
  assert.equal(taskReturnRequiredQty({ returned: 5, returnRequired: 9 }), 9);
  assert.equal(taskReturnRequiredQty({ returned: 5, shouldReturn: 3 }), 5);
});

test("生产单、退货处理弹窗能从派发任务与订单明细关联取数", () => {
  const linkedOrder = {
    ...order,
    production: { status: "已派发", route: "process", dispatchedAt: "2026-12-17 10:00:00", dispatcher: "演示用户" },
    rows: [
      { code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 230, due: "2026-12-10" },
      { code: "PJ30002", name: "迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", qty: 240, due: "2026-12-12" }
    ],
    scheduleTasks: [
      {
        no: "GX-1", type: "委外排产", partner: "深圳市一佳珠宝有限公司", qty: 60, done: 10,
        products: [{ code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 60, done: 10, cancelled: 5, returned: 10 }]
      },
      { no: "WS-1", type: "内部排产", partner: "压光车间", qty: 130, done: 75 }
    ]
  };
  const dispatchRows = dispatchProductRows(linkedOrder, null);
  assert.equal(dispatchRows.length, 1);
  assert.equal(dispatchRows[0].orderQty, 230);

  const sheet = productionSheetData(linkedOrder, null, [{ code: "160128", weight: "2.6g", craft: "5GCNC" }]);
  assert.equal(sheet.partner, "深圳市一佳珠宝有限公司");
  assert.equal(sheet.qtyTotal, 60);
  assert.equal(sheet.dispatchDate, "2026-12-17");
  assert.equal(sheet.rows.length, 1);
  assert.equal(sheet.rows[0].due, "2026-12-10");
  assert.equal(sheet.rows[0].craft, "5GCNC");
  assert.ok(sheet.rows[0].minWeight <= sheet.rows[0].avgWeight);
  assert.ok(sheet.rows[0].avgWeight <= sheet.rows[0].maxWeight);
  assert.ok(sheet.expectedGold > 0);

  assert.deepEqual(completeProductIdentity({ code: "160128" }, [{ code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米" }]), {
    code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米"
  });
  const onlyName = completeProductIdentity({ name: "古法金圆满手镯" });
  assert.match(onlyName.code, /^P\d{5}$/);
  assert.equal(onlyName.name, "古法金圆满手镯");
  assert.equal(onlyName.spec, "无");
  const onlySpec = completeProductIdentity({ spec: "宽:12.7毫米" });
  assert.match(onlySpec.code, /^P\d{5}$/);
  assert.ok(onlySpec.name.length > 0);
  assert.equal(onlySpec.spec, "宽:12.7毫米");

  const returnRows = returnProductsData(linkedOrder, null);
  assert.equal(returnRows.length, 1);
  assert.equal(returnRows[0].taskNo, "GX-1");
  assert.equal(returnRows[0].partner, "深圳市一佳珠宝有限公司");
  assert.equal(returnRows[0].qty, 60);
  assert.equal(returnRows[0].done, 10);
  assert.equal(returnRows[0].pending, 50);
  assert.equal(returnRows[0].returned, 10);
  assert.equal(returnRows[0].records.reduce((sum, row) => sum + row.needReplenish + row.noReplenish, 0), 10);
  assert.equal(returnRows[0].records[0].reason, "扣不灵");
  assert.equal(returnRows[0].records[1].reason, "已交完");
});

test("预交日期仅在关联排产与派发有多个日期时显示多预交日期", () => {
  assert.equal(productionDueLabel(order, [{ due: "2026-12-06" }, { due: "2026-12-06" }]), "2026-12-06");
  assert.equal(productionDueLabel(order, [{ due: "2026-12-06" }, { due: "2026-12-04" }]), "多预交日期");
  assert.equal(productionDueLabel({ ...order, rows: [{ due: "2026-12-06" }, { due: "2026-12-08" }] }, []), "2026-12-06");
});

test("车间实时任务与委外快照按单号合并去重", () => {
  const workshop = {
    today: [{ no: "WS-1", sourceOrders: [order.no], workshop: "压光车间", total: 130, done: 80 }],
    balances: [],
    history: [{ no: "WS-OLD", sourceOrders: [order.no], cleared: true, total: 99, done: 99 }]
  };
  const tasks = scheduleTasksOf(order, workshop);
  assert.equal(tasks.length, 2);
  assert.equal(tasks[0].done, 80);
  assert.equal(tasks.some((task) => task.no === "WS-OLD"), false);
  const linked = linkedScheduleTasks(order.no, workshop);
  assert.equal(linked.length, 1);
});

test("排产与派发任务按产品展开为多行", () => {
  const products = taskProducts({
    no: "WS-MULTI", qty: 130, done: 75,
    products: [
      { code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 80, done: 45 },
      { code: "160128", name: "古法金圆满手镯", spec: "圈口:58毫米", qty: 50, done: 30 }
    ]
  });
  assert.equal(products.length, 2);
  assert.equal(products[0].qty, 80);
  assert.equal(products[0].done, 45);
  assert.equal(products[1].spec, "圈口:58毫米");
  assert.deepEqual(taskProducts({ code: "PJ1", name: "吊坠", qty: 20, done: 5 }), [
    { code: "PJ1", name: "吊坠", spec: "无", qty: 20, done: 5 }
  ]);
});

test("车间任务合并订单快照中的产品明细", () => {
  const snapshotOrder = {
    ...order,
    scheduleTasks: [
      { no: "WS-1", type: "内部排产", partner: "压光车间", qty: 130, done: 75,
        products: [{ code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 130, done: 75 }] },
      { no: "GX-1", type: "委外排产", partner: "一佳", qty: 100, done: 0 }
    ]
  };
  const workshop = {
    today: [{ no: "WS-1", sourceOrders: [order.no], workshop: "压光车间", total: 130, done: 80 }],
    balances: [], history: []
  };
  const tasks = scheduleTasksOf(snapshotOrder, workshop);
  assert.equal(tasks[0].done, 80);
  assert.equal(taskProducts(tasks[0])[0].code, "160128");
  assert.equal(taskProducts(tasks[0])[0].spec, "圈口:56毫米");
});

test("无排产且未派发时任务为空，待排量等于订单量", () => {
  const pending = { ...order, production: null, scheduleTasks: [] };
  const tasks = scheduleTasksOf(pending, null);
  assert.deepEqual(tasks, []);
  assert.equal(productionMetrics(pending, tasks).pending, 470);
});

test("生产订单只显示审核状态允许的数据，已派发排在后面", () => {
  const list = [
    { no: "A", audit: "已审核", production: { status: "已派发" } },
    { no: "B", audit: "待审核" },
    { no: "C", audit: "已作废" }
  ];
  const filtered = filterProductionOrders(list, {});
  assert.deepEqual(filtered.map((item) => item.no), ["B", "A"]);
  assert.equal(filterProductionOrders(list, { keyword: "a" }).length, 1);
});
