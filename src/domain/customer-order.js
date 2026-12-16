import { num, orderQty, stat } from "./order-metrics.js";

const BIZ_TYPE_RENAME = {
  增加排产: "增加单量",
  减少排产: "减少单量",
  暂停生产: "暂停订单",
  继续生产: "继续订单",
  加急生产: "加急订单",
  延期生产: "延期订单"
};

export function normalizeCustomerOrder(order) {
  if (!order || typeof order !== "object") return order;
  if (!Array.isArray(order.rows)) order.rows = [];
  if (!Array.isArray(order.stats)) order.stats = [];
  while (order.stats.length < 8) order.stats.push(0);
  return order;
}

/* 客户单号独立生成：不沿用产品编码；旧缓存里产品编码型的值在展示时替换。 */
export function customerNoOf(order) {
  if (!order) return "";
  const value = String(order.customerNo || "").trim();
  const codes = (Array.isArray(order.rows) ? order.rows : [])
    .map((row) => String(row.code || ""))
    .filter(Boolean);
  const isProductCode = !value || codes.some((code) =>
    value === code || code.indexOf(value) === 0 || value.indexOf(code) === 0);
  if (!isProductCode) return value;
  const date = String(order.date || "").replace(/\D/g, "") || "00000000";
  const seq = String(order.no || "").replace(/\D/g, "").slice(-3) || "001";
  return `KH${date}${seq}`;
}

/* 系统单号 = 客户单号 + 05 + 日期(YYMMDD) + 2 位同日流水号。 */
export function sysNoOf(order, list = []) {
  if (!order) return "";
  const customerNo = customerNoOf(order);
  const digits = String(order.date || "").replace(/\D/g, "");
  const ymd = digits.length >= 8 ? digits.slice(2, 8) : "000000";
  const index = list.indexOf(order);
  let seq = 0;
  list.forEach((item, i) => {
    if (item.date === order.date && i <= index) seq += 1;
  });
  if (seq <= 0) seq = 1;
  return `${customerNo}05${ymd}${String(seq).padStart(2, "0")}`;
}

/* 行级已交件数：明细未存 shipped 时，按订单 stats 的已交件数逐行分摊。 */
export function shippedByRow(order) {
  const rows = Array.isArray(order?.rows) ? order.rows : [];
  let remain = num(order?.stats?.[3]);
  return rows.map((row) => {
    const qty = num(row.qty);
    const shipped = row.shipped != null
      ? Math.min(qty, num(row.shipped))
      : Math.min(qty, remain);
    remain = Math.max(0, remain - shipped);
    return shipped;
  });
}

export function deliveryRowsOf(order) {
  const shipped = shippedByRow(order);
  return (order?.rows || []).map((row, index) => {
    const qty = num(row.qty);
    const delivered = shipped[index] || 0;
    return {
      ...row,
      index,
      qty,
      shipped: delivered,
      outstanding: qty - delivered
    };
  });
}

export function deliveryTotals(order) {
  const rows = deliveryRowsOf(order);
  const total = rows.reduce((sum, row) => sum + row.qty, 0);
  const shipped = rows.reduce((sum, row) => sum + row.shipped, 0);
  return { total, shipped, outstanding: total - shipped };
}

export function customerCardMetrics(order) {
  const stats = Array.isArray(order?.stats) ? order.stats : [];
  const total = num(stats[0]) || orderQty(order);
  const shipped = num(stats[3]);
  const unshipped = stats[4] == null ? Math.max(0, total - shipped) : num(stats[4]);
  const returnUnshipped = num(stats[7]);
  return {
    total,
    shipped,
    unshipped,
    returnUnshipped,
    totalUnshipped: unshipped + returnUnshipped,
    rate: total > 0 ? Math.min(100, Math.round(shipped * 100 / total)) : 0
  };
}

export function deliveryTone(order) {
  const delivery = order?.archived ? "归档" : (order?.delivery || "未完成");
  return {
    delivery,
    tone: delivery === "已完成" ? "green" : delivery === "部分交货" ? "blue" : "orange"
  };
}

export function pendingBizCount(order) {
  return (order?.bizLogs || []).filter((log) => (log.audit || "待审核") === "待审核").length;
}

export function bizTypesOf(order) {
  const types = [];
  (order?.bizLogs || []).forEach((log) => {
    const type = log?.type ? String(log.type) : "";
    if (type && !types.includes(type)) types.push(type);
  });
  return types;
}

/* 产品名称展示：编码已单独成列，名称前重复的数字编码不再显示。 */
export function displayProductName(name) {
  const original = name == null ? "—" : String(name);
  const text = original.replace(/^\s*\d{4,}[\s\-—]*/, "").trim();
  return text || original;
}

export function bizTypeName(type) {
  return BIZ_TYPE_RENAME[type] || type;
}

export function bizSummary(type, log, row, index) {
  const detail = log?.detail;
  if (detail && Array.isArray(detail.changes)) {
    const change = detail.changes.find((item) =>
      item.index === index || item.code === row?.code);
    if (change) {
      if (type === "增加单量") return `增加 ${change.amount} 件，总单量 ${change.after}`;
      if (type === "减少单量") return `减少 ${change.amount} 件，总单量 ${change.after}`;
      if (type === "暂停订单" || type === "继续订单") return change.paused ? "暂停生产" : "恢复正常生产";
      if (type === "加急订单") return `加急日期 ${change.date}`;
      if (type === "延期订单") return `延期日期 ${change.date}`;
    }
  }
  if (type === "订单合并" && detail) return `合并 ${detail.count} 单 → ${detail.newNo}`;
  if (type === "订单拆分" && detail) return `拆出 ${detail.count} 条 → ${detail.newNo}`;
  if (type === "催单") {
    const feedback = Array.isArray(log?.urges) ? log.urges[index] : null;
    if (!feedback) return "已发起催单";
    const time = feedback.time ? String(feedback.time).replace("T", " ") : "—";
    return `反馈完成时间 ${time}${feedback.note ? `；反馈说明：${feedback.note}` : ""}`;
  }
  if (type === "退货补货") return "申请退货补货";
  return "—";
}

export function bizLogInfo(log) {
  if (!log) return null;
  const type = bizTypeName(log.type);
  const rows = Array.isArray(log.rows) && log.rows.length ? log.rows : [];
  const contents = rows.map((row, index) => bizSummary(type, log, row, index))
    .filter((value) => value && value !== "—");
  return {
    type,
    codes: rows.map((row) => row.code || "—"),
    names: rows.map((row) => row.name || "—"),
    specs: rows.map((row) => row.spec || "无"),
    reasons: rows.map((row) => row.reason || ""),
    qty: rows.reduce((sum, row) => sum + num(row.qty), 0),
    content: contents.length ? contents.join("；") : "—",
    audit: log.audit || "待审核"
  };
}

export function dueRangeOf(order) {
  const dates = (order?.rows || []).map((row) => row.due).filter(Boolean).sort();
  if (!dates.length) return order?.due || "—";
  return dates[0] === dates[dates.length - 1]
    ? dates[0]
    : `${dates[0]} ~ ${dates[dates.length - 1]}`;
}

export function orderStatusStats(order) {
  return [
    { label: "订单件数", value: stat(order, 0) },
    { label: "已交件数", value: stat(order, 3) },
    { label: "未交件数", value: stat(order, 4) },
    { label: "超交件数", value: stat(order, 5) },
    { label: "退货件数", value: stat(order, 6) },
    { label: "补货未交件数", value: stat(order, 7) },
    { label: "取消件数", value: stat(order, 1) }
  ];
}

export function systemOrderHref(locationLike, parentLocation) {
  let href = "";
  try {
    if (parentLocation && parentLocation.href) {
      const url = new URL(parentLocation.href);
      url.searchParams.set("p", "sys-dispatch-order");
      href = url.pathname + url.search + url.hash;
    }
  } catch (error) {
    href = "";
  }
  if (!href && locationLike?.pathname) {
    href = locationLike.pathname.replace(/\/pages\/[^/]*$/, "/") + "?p=sys-dispatch-order";
  }
  return href;
}
