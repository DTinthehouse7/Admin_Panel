/* 客户/生产订单共享演示种子与旧缓存迁移。
 * card-detail.js（历史页）和 Vue 生产订单入口共同引用，避免维护两份订单数据。 */
(function (global) {
  "use strict";

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function seedOrders() {
    return [
      {
        no: "PJ3000105261200009", audit: "已审核", reorder: "已完成", delivery: "未完成",
        customer: "安盛华集团", contact: "李四", date: "2026-12-04", due: "2026-12-04",
        customerNo: "PJ30001", lock: "未锁价", note: "",
        stats: [500, 0, 500, 0, 500, 0, 0, 0],
        rows: [{ custCode: "/", code: "PJ30001", name: "270196迪士尼转运珠黄金吊坠", spec: "无", qty: 500, due: "2026-12-04" }]
      },
      {
        no: "160128A0526120007", audit: "已审核", reorder: "未返单", delivery: "部分交货",
        customer: "安盛华集团", contact: "王五", date: "2026-12-04", due: "2026-12-06",
        customerNo: "160128A", lock: "已锁价", note: "客户加急",
        stats: [500, 0, 500, 300, 200, 0, 0, 0],
        rows: [
          { custCode: "160128A-01", code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米 * 宽度:4.2毫米", qty: 300, due: "2026-12-06" },
          { custCode: "160128A-02", code: "160129", name: "古法金祥云手镯", spec: "圈口:58毫米 * 宽度:4.0毫米", qty: 200, due: "2026-12-06" }
        ]
      },
      {
        no: "120069A0526120006", audit: "已审核", reorder: "已完成", delivery: "未完成",
        customer: "安盛华集团", contact: "李四", date: "2026-12-04", due: "2026-12-05",
        customerNo: "120069A", lock: "已锁价", note: "",
        stats: [500, 0, 500, 0, 500, 0, 0, 0],
        rows: [
          { custCode: "120069A-01", code: "120069", name: "CNC车花喷星耳饰", spec: "宽:10.7毫米 * 长度:15.32毫米", qty: 300, due: "2026-12-05" },
          { custCode: "120069A-02", code: "120066", name: "黄金转运珠吊坠", spec: "直径:8毫米", qty: 200, due: "2026-12-05" }
        ]
      },
      {
        no: "20261200526120005", audit: "已审核", reorder: "未返单", delivery: "未完成",
        customer: "安盛华集团", contact: "王五", date: "2026-12-04", due: "2026-12-06",
        customerNo: "20261200526", lock: "未锁价", note: "已排产：车间 2 张 + 委外 2 张",
        stats: [470, 0, 470, 0, 470, 0, 0, 0],
        rows: [
          { custCode: "/", code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 230, done: 75, due: "2026-12-06" },
          { custCode: "/", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", qty: 240, done: 100, due: "2026-12-06" }
        ]
      },
      {
        no: "1200660526120004", audit: "已审核", reorder: "已完成", delivery: "部分交货",
        customer: "安盛华集团", contact: "王五", date: "2026-12-04", due: "2026-12-07",
        customerNo: "120066", lock: "已锁价", note: "",
        stats: [100, 0, 100, 60, 40, 0, 0, 0],
        rows: [{ custCode: "120066-01", code: "120066", name: "黄金转运珠吊坠", spec: "直径:8毫米", qty: 100, due: "2026-12-07" }]
      },
      {
        no: "1200420526120003", audit: "已审核", reorder: "已完成", delivery: "已完成",
        customer: "安盛华集团", contact: "王五", date: "2026-12-02", due: "2026-12-04",
        customerNo: "120042", lock: "未锁价", note: "",
        stats: [100, 0, 100, 100, 0, 0, 0, 0],
        rows: [{ custCode: "120042-01", code: "120042", name: "3D硬金生肖吊坠", spec: "高度:18毫米 * 宽度:12毫米", qty: 100, due: "2026-12-04" }]
      }
    ];
  }

  function todayIso() {
    var d = new Date();
    function p(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function ensureDemoProduction(list) {
    var demo = {
      "KH20261204007": { route: "workshop", dispatcher: "张三", dispatchedAt: "2026-12-04 15:20:00", process: "执模" },
      "1200660526120004": { route: "process", dispatcher: "李四", dispatchedAt: "2026-12-04 16:05:00", process: "打钉" },
      "1200420526120003": { route: "workshop", dispatcher: "王五", dispatchedAt: "2026-12-02 09:30:00", process: "压光" },
      "20261200526120005": { route: "workshop", dispatcher: "李四", dispatchedAt: "2026-12-04 14:10:00", process: "压丝" }
    };
    var changed = false;
    (list || []).forEach(function (o) {
      var d = demo[o.no];
      if (!d || (o.production && o.production.status === "已派发")) return;
      o.production = {
        status: "已派发", route: d.route, dispatchedAt: d.dispatchedAt, dispatcher: d.dispatcher,
        routeLabel: d.route === "workshop" ? "车间排产" : "工序派发", process: d.process
      };
      changed = true;
    });
    return changed;
  }

  var LINKED_SCHEDULE_ORDER = {
    no: "20261200526120005",
    due: "2026-12-06",
    note: "已排产：车间 2 张 + 委外 2 张",
    stats: [470, 0, 470, 0, 470, 0, 0, 0],
    rows: [
      { custCode: "/", code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 230, done: 75, due: "2026-12-06" },
      { custCode: "/", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", qty: 240, done: 100, due: "2026-12-06" }
    ],
    scheduleTasks: [
      { no: "42152050526120196", type: "内部排产", partner: "压光车间", qty: 130, done: 75, time: "2026-12-04", due: "2026-12-06" },
      { no: "42152050526120197", type: "内部排产", partner: "打砂车间", qty: 140, done: 60, time: "2026-12-04", due: "2026-12-06" },
      { no: "GXPF202612040003", type: "委外排产", partner: "深圳市一佳珠宝有限公司", qty: 100, done: 0, time: "2026-12-04", due: "2026-12-04" },
      { no: "GXPF202612030001", type: "委外排产", partner: "深圳市金宝盈珠宝首饰有限公司", qty: 100, done: 40, time: "2026-12-03", due: "2026-12-06" }
    ]
  };

  function ensureLinkedScheduleOrder(list) {
    var o = (list || []).filter(function (x) { return x.no === LINKED_SCHEDULE_ORDER.no; })[0];
    if (!o) return false;
    var total = (o.rows || []).reduce(function (a, r) { return a + (Number(r.qty) || 0); }, 0);
    if (total === 470 && o.audit === "已审核" && Array.isArray(o.scheduleTasks) && o.scheduleTasks.length === 4) return false;
    o.audit = "已审核";
    o.due = LINKED_SCHEDULE_ORDER.due;
    o.note = LINKED_SCHEDULE_ORDER.note;
    o.stats = LINKED_SCHEDULE_ORDER.stats.slice();
    o.rows = clone(LINKED_SCHEDULE_ORDER.rows);
    o.scheduleTasks = clone(LINKED_SCHEDULE_ORDER.scheduleTasks);
    return true;
  }

  function ensureRowProgress(list) {
    var changed = false;
    (list || []).forEach(function (r) {
      var rows = Array.isArray(r.rows) ? r.rows : [];
      var s = Array.isArray(r.stats) ? r.stats : [];
      var total = rows.reduce(function (a, x) { return a + (Number(x.qty) || 0); }, 0);
      var shippedRatio = total > 0 ? Math.min(1, (Number(s[3]) || 0) / total) : 0;
      var doneRatio = total > 0 ? Math.min(1, Math.max(0, total - (Number(s[4]) || 0)) / total) : 0;
      rows.forEach(function (x) {
        var qty = Number(x.qty) || 0;
        if (x.done == null) {
          x.done = Math.min(qty, Math.round(qty * Math.max(doneRatio, shippedRatio)));
          changed = true;
        }
        if (x.shipped == null) {
          x.shipped = Math.min(Number(x.done) || 0, Math.round(qty * shippedRatio));
          changed = true;
        }
      });
    });
    return changed;
  }

  function injectBizDemo(list) {
    if (!Array.isArray(list) || !list.length) return false;
    var hasLog = list.some(function (o) { return Array.isArray(o.bizLogs) && o.bizLogs.length; });
    if (hasLog) return false;
    var order = list[0];
    if (!order || !Array.isArray(order.rows) || !order.rows.length) return false;
    var x = order.rows[0];
    var qty = Number(x.qty) || 0;
    var spec = x.spec || "无";
    var row = { code: x.code, name: x.name, spec: spec, qty: qty };
    var day = todayIso();
    order.bizLogs = [
      {
        type: "增加单量", time: day + " 10:20", operator: "张三", audit: "待审核",
        reason: "客户追加订单，要求补足至 510 件",
        detail: { changes: [{ index: 0, code: x.code, name: x.name, amount: 10, before: qty, after: qty + 10 }] },
        rows: [{ code: x.code, name: x.name, spec: spec, qty: qty + 10 }]
      },
      {
        type: "加急订单", time: day + " 10:32", operator: "张三", audit: "待审核",
        reason: "客户要求提前交货",
        detail: { changes: [{ index: 0, code: x.code, name: x.name, date: "2026-12-18" }] },
        rows: [row]
      },
      {
        type: "暂停订单", time: day + " 10:40", operator: "李四", audit: "已审核",
        reason: "客户通知暂缓生产",
        auditor: "赵六", auditTime: day + " 11:20", auditOpinion: "同意暂停",
        detail: { changes: [{ index: 0, code: x.code, name: x.name, paused: true }] },
        rows: [row]
      },
      {
        type: "订单合并", time: day + " 11:05", operator: "王五", audit: "待审核",
        reason: "客户要求合并为一张订单统一交货",
        detail: { count: 2, orderNos: ["KH20261204009", "KH20261204007"], newNo: "KH20261214007" },
        rows: order.rows.slice(0, 3).map(function (o) {
          return { code: o.code, name: o.name, spec: o.spec || "无", qty: Number(o.qty) || 0 };
        })
      }
    ];
    return true;
  }

  function upgradeCustomerOrders(list) {
    var changed = ensureLinkedScheduleOrder(list);
    if (ensureRowProgress(list)) changed = true;
    if (injectBizDemo(list)) changed = true;
    if (ensureDemoProduction(list)) changed = true;
    return changed;
  }

  /* 生产订单独立页：旧缓存缺单时补齐，不重置已有订单的业务修改。 */
  function bootstrapProduction(store) {
    var seed = seedOrders();
    var orders = store.orders();
    if (!orders.length) {
      upgradeCustomerOrders(seed);
      store.ensure(seed);
      store.saveOrders(seed);
      return store.orders();
    }
    var missing = seed.filter(function (o) {
      return !orders.some(function (x) { return x.no === o.no; });
    });
    var changed = false;
    if (missing.length) {
      ensureRowProgress(missing);
      injectBizDemo(missing);
      ensureDemoProduction(missing);
      orders = orders.concat(missing);
      changed = true;
    }
    if (ensureLinkedScheduleOrder(orders)) changed = true;
    if (ensureDemoProduction(orders)) changed = true;
    if (changed) store.saveOrders(orders);
    return orders;
  }

  global.OrderSeed = {
    seedOrders: seedOrders,
    ensureDemoProduction: ensureDemoProduction,
    ensureLinkedScheduleOrder: ensureLinkedScheduleOrder,
    ensureRowProgress: ensureRowProgress,
    injectBizDemo: injectBizDemo,
    upgradeCustomerOrders: upgradeCustomerOrders,
    bootstrapProduction: bootstrapProduction
  };
})(window);
