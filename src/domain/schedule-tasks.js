import { num } from "./order-metrics.js";

export function readLocal(key) {
  try {
    return JSON.parse(window.localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

/** 车间排产中已关联本生产订单、且未清除的排产单。 */
export function linkedScheduleTasks(orderNo, data) {
  const all = [
    ...(data?.today || []),
    ...(data?.balances || []),
    ...(data?.history || [])
  ];
  return all.filter((row) => {
    if (!row || row.cleared || row.status === "已清除") return false;
    return (row.sourceOrders || []).map(String).includes(String(orderNo));
  }).map((row) => {
    const qty = num(row.total);
    return {
      no: row.no,
      type: row.balance ? "结存排产" : "内部排产",
      source: "workshop",
      partner: row.workshop || row.products?.[0]?.workshop || "内部车间",
      qty,
      done: Math.min(qty, num(row.done)),
      time: row.date,
      due: String(row.due || "").slice(0, 10),
      products: Array.isArray(row.products) && row.products.length
        ? row.products.map((product) => ({ ...product }))
        : undefined
    };
  }).sort((a, b) => String(a.no).localeCompare(String(b.no)));
}

/**
 * 排产任务 = 车间实时关联任务 + 订单上的委外任务。
 * 无实时关联时回退订单快照；再无快照但已派发时按明细推导。
 */
export function scheduleTasksOf(order, workshopData) {
  if (!order) return [];
  const linked = linkedScheduleTasks(order.no, workshopData);
  let base = linked.length
    ? linked
    : Array.isArray(order.scheduleTasks) ? order.scheduleTasks.map((task) => ({ ...task })) : [];

  if (base.length) {
    (order.scheduleTasks || []).forEach((task) => {
      const existing = base.find((item) => String(item.no || "") === String(task.no || ""));
      if (existing) {
        if (!existing.products && Array.isArray(task.products)) {
          existing.products = task.products.map((product) => ({ ...product }));
        }
        if (!existing.partner && task.partner) existing.partner = task.partner;
        return;
      }
      base.push({ ...task });
    });
    return base.map((task) => ({
      ...task,
      source: task.source || (isOutsourcedType(task.type) ? "dispatch" : "workshop")
    }));
  }

  const production = order.production?.status === "已派发" ? order.production : null;
  if (!production) return [];
  const inside = production.route === "workshop";
  const shops = ["打钉车间", "执模车间", "压光车间"];
  return (order.rows || []).map((row, index) => {
    const extra = rowExtra(row);
    return {
      type: inside ? "内部排产" : "委外排产",
      source: inside ? "workshop" : "dispatch",
      partner: inside ? shops[index % shops.length] : "深圳市金宝盈珠宝首饰有限公司",
      qty: num(row.qty),
      done: Math.min(num(row.qty), num(row.done)),
      time: production.dispatchedAt || order.date,
      due: row.due || order.due,
      ...extra,
      products: [{
        code: row.code || "—",
        name: row.name || "—",
        spec: row.spec || "无",
        qty: num(row.qty),
        done: Math.min(num(row.qty), num(row.done)),
        ...extra
      }]
    };
  });
}

function rowExtra(row) {
  const extra = {};
  if (!row) return extra;
  [
    "cancelled", "cancelRecords", "returned", "returnRequired", "returnRecords",
    "replenishRequired", "replenished", "replenishedQty", "noReplenish", "noReplenishQty", "unreplenishedQty"
  ].forEach((key) => {
    if (row[key] !== undefined) extra[key] = row[key];
  });
  return extra;
}

function isOutsourcedType(type) {
  return /委外|外发|外协/.test(String(type || ""));
}

/** 排产类型按数据来源显示：车间排产→内部生产，工序派发委外→委外生产。 */
export function productionType(task) {
  if (!task) return "—";
  if (isOutsourcedType(task.type) || task.source === "dispatch") return "委外生产";
  return "内部生产";
}

export const PRODUCTION_FACTORY = "深圳市安盛华首饰制造有限公司";

/** 加工单位：本厂生产统一显示本厂名称，委外显示加工商名称。 */
export function productionUnit(task) {
  if (!task) return "—";
  if (productionType(task) === "内部生产") return PRODUCTION_FACTORY;
  return String(task.partner || "").trim() || "—";
}

/** 排产 / 派发任务按产品展开：一个单号可包含多个产品与规格。 */
export function taskProducts(task) {
  const list = Array.isArray(task?.products) ? task.products.filter(Boolean) : [];
  const totalQty = num(task?.qty);
  const totalDone = num(task?.done);
  if (!list.length) {
    return [{
      code: task?.code || "—",
      name: task?.name || "—",
      spec: task?.spec || "无",
      qty: totalQty,
      done: Math.min(totalQty, totalDone)
    }];
  }
  return list.map((product) => {
    const qty = product.qty != null ? num(product.qty) : totalQty;
    const done = product.done != null ? Math.min(qty, num(product.done)) : Math.min(qty, totalDone);
    return {
      ...product,
      code: product.code || task?.code || "—",
      name: product.name || task?.name || "—",
      spec: product.spec || "无",
      qty,
      done
    };
  });
}

/** 生产订单卡片加工单位：唯一单位显示名称，多个显示「多加工单位」。 */
export function productionPartner(tasks) {
  const names = [...new Set((tasks || []).map((task) => productionUnit(task)).filter((name) => name && name !== "—"))];
  if (names.length > 1) return "多加工单位";
  return names[0] || "—";
}

/** 生产订单卡片预交日期：仅关联车间排产/工序派发有多个不同日期时显示「多预交日期」。 */
export function productionDueLabel(order, tasks) {
  const dates = [...new Set((tasks || []).map((task) => String(task.due || "").slice(0, 10)).filter(Boolean))];
  if (dates.length > 1) return "多预交日期";
  if (dates.length === 1) return dates[0];
  return String(order?.due || "").slice(0, 10) || "—";
}

/** 排产任务未完成数 = 排产数 - 已完成数。 */
export function taskRemaining(task) {
  return Math.max(0, num(task?.qty) - num(task?.done));
}

function demoSeed(task) {
  const seed = String(task?.no || task?.partner || task?.type || "");
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return sum;
}

function demoAmount(task, salt, max) {
  return (demoSeed(task) + salt) % (max + 1);
}

/** 演示用成品数：确定性取已完成数少 0~5，且不小于 0。 */
export function taskFinishedGoods(task) {
  const done = num(task?.done);
  return Math.max(0, done - (demoSeed(task) % 6));
}

/** 排产任务：已排产、已调产、补货未交件数、取消件数（无真实字段时用演示值）。 */
export function taskScheduledQty(task) {
  return num(task?.scheduled ?? task?.qty);
}
export function taskAdjustedQty(task) {
  return num(task?.adjusted ?? demoAmount(task, 3, 3));
}
export function taskReplenishPending(task) {
  return num(task?.replenishPending ?? demoAmount(task, 5, 5));
}
export function taskReplenishRequired(task) {
  return num(task?.replenishRequired ?? task?.needReplenish ?? taskReturnedQty(task));
}
export function taskReplenishedQty(task) {
  return num(task?.replenishedQty ?? task?.replenished ?? 0);
}
export function taskNoReplenishQty(task) {
  return num(task?.noReplenishQty ?? task?.noReplenish ?? 0);
}
export function taskReplenishUnreplenished(task) {
  if (task?.unreplenishedQty != null || task?.unreplenished != null) {
    return num(task.unreplenishedQty ?? task.unreplenished);
  }
  const noReplenish = num(task?.noReplenishQty ?? task?.noReplenish);
  return Math.max(0, taskReplenishRequired(task) - taskReplenishedQty(task) - noReplenish);
}
export function taskCancelledQty(task) {
  return num(task?.cancelled ?? demoAmount(task, 7, 3));
}

/** 派发任务：待交货数量、退货件数（无真实字段时用演示值）。 */
export function taskPendingDelivery(task) {
  return Math.max(0, num(task?.pendingDelivery ?? num(task?.qty) - num(task?.done)));
}
export function taskReturnedQty(task) {
  return num(task?.returned ?? demoAmount(task, 11, 3));
}

/** 应退货数：应退回数量；无真实字段时按已退货数加演示待退数，且不小于已退货数。 */
export function taskReturnRequiredQty(task) {
  const returned = taskReturnedQty(task);
  const explicit = task?.returnRequired ?? task?.shouldReturn;
  return explicit != null ? Math.max(returned, num(explicit)) : returned + demoAmount(task, 17, 3);
}

export function taskSummary(tasks) {
  return (tasks || []).reduce((result, task) => {
    result.scheduled += num(task.qty);
    result.finished += num(task.done);
    return result;
  }, { scheduled: 0, finished: 0 });
}

export function filterProductionOrders(orders, filters = {}) {
  const keyword = String(filters.keyword || "").trim().toLowerCase();
  return (orders || []).filter((order) => {
    if (!["待审核", "已审核", "不通过"].includes(order.audit)) return false;
    if (keyword && !`${order.no} ${order.customer || ""}`.toLowerCase().includes(keyword)) return false;
    if (filters.audit && order.audit !== filters.audit) return false;
    return true;
  }).sort((a, b) => {
    const rank = (order) => {
      if (order.production?.status === "已派发") return 3;
      if (order.audit === "已审核") return 2;
      if (order.audit === "不通过") return 1;
      return 0;
    };
    return rank(a) - rank(b);
  });
}

export function deliveryRows(order) {
  return (order?.rows || []).map((row) => ({
    ...row,
    qty: num(row.qty),
    shipped: num(row.shipped),
    outstanding: Math.max(0, num(row.qty) - num(row.shipped))
  }));
}
