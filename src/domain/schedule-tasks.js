import { num, orderQty } from "./order-metrics.js";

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
      partner: row.workshop || row.products?.[0]?.workshop || "内部车间",
      qty,
      done: Math.min(qty, num(row.done)),
      time: row.date,
      due: String(row.due || "").slice(0, 10)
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
      if (!base.some((item) => String(item.no || "") === String(task.no || ""))) base.push({ ...task });
    });
    return base;
  }

  const production = order.production?.status === "已派发" ? order.production : null;
  if (!production) return [];
  const inside = production.route === "workshop";
  const shops = ["打钉车间", "执模车间", "压光车间"];
  return (order.rows || []).map((row, index) => ({
    type: inside ? "内部排产" : "委外排产",
    partner: inside ? shops[index % shops.length] : "深圳市金宝盈珠宝首饰有限公司",
    qty: num(row.qty),
    done: Math.min(num(row.qty), num(row.done)),
    time: production.dispatchedAt || order.date,
    due: row.due || order.due
  }));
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

export function dispatchRows(order) {
  const dispatched = order?.production?.status === "已派发";
  return (order?.rows || []).map((row) => ({
    ...row,
    qty: num(row.qty),
    dispatched,
    recentDate: dispatched ? String(order.production.dispatchedAt || "").slice(0, 10) : "",
    pending: dispatched ? 0 : num(row.qty),
    assigned: dispatched ? num(row.qty) : 0
  }));
}

export function orderTotalFallback(order) {
  return orderQty(order);
}
