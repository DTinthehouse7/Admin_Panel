import { num } from "./order-metrics.js";
import {
  scheduleTasksOf, productionType, productionUnit, taskProducts,
  taskReturnedQty, taskReturnRequiredQty
} from "./schedule-tasks.js";

function hashText(text) {
  const value = String(text || "");
  let sum = 0;
  for (let i = 0; i < value.length; i++) sum = (sum * 31 + value.charCodeAt(i)) % 100000;
  return sum;
}

function normalizeSpec(value) {
  return String(value || "无").trim() || "无";
}

function findOrderRow(order, code, spec) {
  const rows = Array.isArray(order?.rows) ? order.rows : [];
  const targetSpec = normalizeSpec(spec);
  return rows.find((row) => String(row.code || "") === String(code || "") && normalizeSpec(row.spec) === targetSpec)
    || rows.find((row) => String(row.code || "") === String(code || ""))
    || null;
}

function expandRows(tasks) {
  const rows = [];
  (tasks || []).forEach((task) => {
    taskProducts(task).forEach((product, index) => {
      rows.push({
        ...task,
        ...product,
        key: `${task.no || task.partner || "task"}-${index}`,
        taskNo: task.no || "",
        no: task.no,
        code: product.code || "—",
        name: product.name || "—",
        spec: normalizeSpec(product.spec),
        qty: num(product.qty),
        done: Math.min(num(product.qty), num(product.done)),
        cancelled: product.cancelled,
        returned: product.returned,
        unit: productionUnit(task),
        task,
        product
      });
    });
  });
  return rows;
}

function dispatchTasksOf(order, workshopData) {
  const tasks = scheduleTasksOf(order, workshopData);
  return tasks.filter((task) => productionType(task) === "委外生产");
}

/** 生产单 / 退货处理共用的派发产品行（按任务的加工单位与产品展开）。 */
export function dispatchProductRows(order, workshopData) {
  return expandRows(dispatchTasksOf(order, workshopData)).map((row) => ({
    ...row,
    orderRow: findOrderRow(order, row.code, row.spec),
    orderQty: num(findOrderRow(order, row.code, row.spec)?.qty ?? row.qty)
  }));
}

/** 产品档案匹配的克重与工艺信息；无档案时使用确定性演示值。 */
export function sheetProductInfo(code, name, archive = []) {
  const list = Array.isArray(archive) ? archive : [];
  const found = list.find((item) => String(item.code || "") === String(code || ""))
    || list.find((item) => String(item.name || "") === String(name || ""))
    || {};
  const seed = hashText(`${code || ""}|${name || ""}`);
  const archiveWeight = parseFloat(String(found.weight || "").replace(/[^\d.]/g, ""));
  const minWeight = Number((Number.isFinite(archiveWeight) && archiveWeight > 0 ? archiveWeight : 1.65 + (seed % 46) / 100).toFixed(2));
  const maxWeight = Number((minWeight + 0.35 + ((seed >> 3) % 25) / 100).toFixed(2));
  const avgWeight = Number(((minWeight + maxWeight) / 2).toFixed(2));
  return {
    minWeight,
    maxWeight,
    avgWeight,
    purity: found.purity || "999.9",
    craft: found.craft || (/CNC|车花/i.test(String(name || "")) ? "5GCNC" : "油压"),
    stamp: found.stamp || found.mark || "CTF足金999.Au750",
    requirement: found.requirement || "表面光面，无砂眼",
    remark: found.remark || ""
  };
}

/** 生产单弹窗数据：优先列出委外派发产品，无派发任务时回退全部生产任务。 */
export function productionSheetData(order, workshopData, archive = []) {
  if (!order) {
    return {
      rows: [],
      partner: "—", batchNo: "—", qtyTotal: 0, dispatcher: "—",
      expectedGold: 0, dispatchDate: "—"
    };
  }
  const tasks = scheduleTasksOf(order, workshopData);
  const dispatchTasks = tasks.filter((task) => productionType(task) === "委外生产");
  const sourceTasks = dispatchTasks.length ? dispatchTasks : tasks;
  const rows = expandRows(sourceTasks).map((row, index) => {
    const info = sheetProductInfo(row.code, row.name, archive);
    const orderRow = findOrderRow(order, row.code, row.spec);
    return {
      key: row.key,
      index: index + 1,
      taskNo: row.taskNo,
      no: row.taskNo || "—",
      code: row.code,
      name: row.name,
      spec: row.spec,
      qty: row.qty,
      ...info,
      expectedGold: Number((row.qty * info.avgWeight).toFixed(2)),
      due: String(orderRow?.due || row.due || order.due || "").slice(0, 10),
      remark: String(orderRow?.remark ?? row.remark ?? "")
    };
  });
  const partners = [...new Set(sourceTasks.map((task) => productionUnit(task)).filter((name) => name && name !== "—"))];
  const production = order.production || {};
  const dateSeed = String(order.date || "").replace(/[^\d]/g, "").slice(0, 8) || "20261217";
  return {
    rows,
    partner: partners.join("、") || "—",
    batchNo: production.batchNo || order.batchNo || `JSGPC${dateSeed}001`,
    qtyTotal: rows.reduce((sum, row) => sum + row.qty, 0),
    dispatcher: production.dispatcher || order.dispatcher || order.salesman || order.owner || "蔡嘉仪",
    expectedGold: Number(rows.reduce((sum, row) => sum + row.expectedGold, 0).toFixed(2)),
    dispatchDate: String(production.dispatchedAt || order.date || "").slice(0, 10) || "—"
  };
}

function firstText(...values) {
  for (const value of values) {
    const text = String(value == null ? "" : value).trim();
    if (text && text !== "—" && text !== "-") return text;
  }
  return "";
}

/** 产品编码、产品名称、规格信息任一项存在时，补全其余项（图片由编码/名称统一渲染）。 */
export function completeProductIdentity(row, archive = []) {
  const list = Array.isArray(archive) ? archive : [];
  let code = firstText(row?.code);
  let name = firstText(row?.name);
  let spec = firstText(row?.spec);
  if (spec === "无") spec = "";
  const found = (code && list.find((item) => firstText(item?.code) === code))
    || (name && list.find((item) => firstText(item?.name) === name))
    || (spec && list.find((item) => firstText(item?.spec, item?.specInfo) === spec))
    || {};
  if (!code) code = firstText(found.code);
  if (!name) name = firstText(found.name);
  if (!spec) spec = firstText(found.spec, found.specInfo);
  const hasAny = !!(code || name || spec || firstText(row?.image) || firstText(row?.picture) || row?.product);
  if (!hasAny) return { code: "—", name: "—", spec: "无" };
  if (!code) code = `P${String(hashText(name || spec)).padStart(5, "0")}`;
  if (!name) name = `产品${code}`;
  if (!spec) spec = "无";
  return { code, name, spec };
}

function normalizeReturnRecords(records, fallbackReturned, fallbackReplenished) {
  if (Array.isArray(records) && records.length) {
    return records.map((record) => {
      const need = Math.max(0, num(record.needReplenish));
      const no = Math.max(0, num(record.noReplenish));
      const received = Math.max(0, num(record.receivedReplenish));
      return {
        reason: String(record.reason || "").trim(),
        needReplenish: need,
        noReplenish: no,
        receivedReplenish: received,
        returnedQty: Math.max(0, num(record.returnedQty ?? need + no))
      };
    });
  }
  const total = Math.max(0, fallbackReturned);
  const rows = [];
  if (total > 0) {
    const first = Math.min(2, total);
    rows.push({ reason: "扣不灵", needReplenish: 0, noReplenish: first, receivedReplenish: 0, returnedQty: first });
    if (total > first) {
      rows.push({ reason: "已交完", needReplenish: 0, noReplenish: total - first, receivedReplenish: 0, returnedQty: total - first });
    }
  } else {
    rows.push({ reason: "", needReplenish: 0, noReplenish: 0, receivedReplenish: 0, returnedQty: 0 });
  }
  if (fallbackReplenished > 0) {
    rows[0].receivedReplenish = Math.min(rows[0].needReplenish || fallbackReplenished, fallbackReplenished);
  }
  return rows;
}

/** 退货处理弹窗产品列表：产品基础信息取自交货信息派发明细，退货原因行优先取已保存记录。 */
export function returnProductsData(order, workshopData, archive = []) {
  return dispatchProductRows(order, workshopData).map((row) => {
    const returned = taskReturnedQty(row);
    const required = taskReturnRequiredQty(row);
    const replenished = num(row.replenishedQty ?? row.replenished);
    const records = normalizeReturnRecords(row.returnRecords, returned, replenished);
    const identity = completeProductIdentity(row, archive);
    return {
      key: row.key,
      taskNo: row.taskNo || "—",
      partner: row.unit && row.unit !== "—" ? row.unit : "—",
      code: identity.code,
      name: identity.name,
      spec: identity.spec,
      qty: row.qty,
      done: row.done,
      pending: Math.max(0, row.qty - row.done),
      returned,
      returnRequired: required,
      records
    };
  });
}
