import test from "node:test";
import assert from "node:assert/strict";
import {
  customerNoOf,
  sysNoOf,
  shippedByRow,
  deliveryTotals,
  customerCardMetrics,
  dueRangeOf,
  bizSummary,
  bizLogInfo,
  displayProductName
} from "../../domain/customer-order.js";

const order = {
  no: "20261200526120005",
  customerNo: "20261200526",
  date: "2026-12-04",
  due: "2026-12-06",
  stats: [470, 0, 470, 100, 370, 0, 0, 20],
  rows: [
    { code: "160128", name: "古法金圆满手镯", qty: 230, due: "2026-12-08" },
    { code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", qty: 240, due: "2026-12-06" }
  ]
};

test("客户单号与系统单号兼容旧缓存并按同日顺序生成", () => {
  assert.equal(customerNoOf(order), "20261200526");
  const legacy = { ...order, customerNo: "160128" };
  assert.equal(customerNoOf(legacy), "KH20261204005");
  const list = [
    { date: "2026-12-04" },
    { date: "2026-12-03" },
    order
  ];
  assert.equal(sysNoOf(order, list), "202612005260526120402");
});

test("交货数量按明细顺序分摊，行内 shipped 优先", () => {
  assert.deepEqual(shippedByRow(order), [100, 0]);
  assert.deepEqual(deliveryTotals(order), { total: 470, shipped: 100, outstanding: 370 });
  const explicit = {
    ...order,
    rows: [{ qty: 100, shipped: 30 }, { qty: 200, shipped: 80 }]
  };
  assert.deepEqual(shippedByRow(explicit), [30, 80]);
});

test("卡片未交数包含补货未交数，交货率使用已交件数", () => {
  assert.deepEqual(customerCardMetrics(order), {
    total: 470,
    shipped: 100,
    unshipped: 370,
    returnUnshipped: 20,
    totalUnshipped: 390,
    rate: 21
  });
});

test("预计交货日期取明细最早和最晚日期", () => {
  assert.equal(dueRangeOf(order), "2026-12-06 ~ 2026-12-08");
  assert.equal(dueRangeOf({ ...order, rows: [order.rows[1]] }), "2026-12-06");
});

test("业务处理摘要保留旧类型映射和审核汇总", () => {
  const log = {
    type: "增加排产",
    audit: "待审核",
    detail: { changes: [{ index: 0, code: "160128", amount: 10, after: 240 }] },
    rows: [{ code: "160128", name: "古法金圆满手镯", qty: 240 }]
  };
  assert.equal(bizSummary("增加单量", log, log.rows[0], 0), "增加 10 件，总单量 240");
  assert.equal(displayProductName("160128 古法金圆满手镯"), "古法金圆满手镯");
  assert.deepEqual(bizLogInfo(log), {
    type: "增加单量",
    codes: ["160128"],
    names: ["古法金圆满手镯"],
    specs: ["无"],
    reasons: [""],
    qty: 240,
    content: "增加 10 件，总单量 240",
    audit: "待审核"
  });
});
