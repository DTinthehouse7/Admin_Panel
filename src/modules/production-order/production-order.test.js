import test from "node:test";
import assert from "node:assert/strict";
import { productionMetrics, orderQty, uniqueSpecCount } from "../../domain/order-metrics.js";
import { linkedScheduleTasks, scheduleTasksOf, filterProductionOrders } from "../../domain/schedule-tasks.js";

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
