export function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function orderQty(order) {
  return (order?.rows || []).reduce((sum, row) => sum + num(row.qty), 0);
}

export function stat(order, index) {
  return num(order?.stats?.[index]);
}

export function uniqueSpecCount(order) {
  return new Set((order?.rows || []).map((row) => row.spec || "无")).size;
}

export function productionMetrics(order, tasks) {
  const total = orderQty(order);
  const scheduled = (tasks || []).reduce((sum, task) => sum + num(task.qty), 0);
  const finished = (tasks || []).reduce((sum, task) => sum + num(task.done), 0);
  const pending = Math.max(0, total - scheduled);
  const rate = scheduled > 0 ? Math.min(100, Math.round(finished * 100 / scheduled)) : 0;
  return { total, scheduled, finished, pending, rate };
}

export function dispatchMetrics(order, tasks) {
  const result = { total: orderQty(order), internal: 0, external: 0, finished: 0 };
  (tasks || []).forEach((task) => {
    const qty = num(task.qty);
    if (String(task.type || "").includes("委外")) result.external += qty;
    else result.internal += qty;
    result.finished += num(task.done);
  });
  return result;
}

export function overdueDays(due, completed, now = new Date()) {
  if (!due || completed) return 0;
  const date = new Date(`${String(due).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 0;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - date.getTime()) / 86400000);
}
