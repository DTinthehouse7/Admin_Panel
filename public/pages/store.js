/* 原型共享数据层：客户订单状态机与跨页面订单数据 */
(function () {
  "use strict";
  var KEY = "mes_proto_v1";
  var listeners = [];

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function write(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  /* 状态名统一：优先使用 UiStandard 的别名字典；内核未加载时保留内置兜底 */
  var STATUS_FALLBACK = {
    "已驳回": "不通过", "驳回": "不通过", "审核不通过": "不通过",
    "未通过": "不通过", "审核通过": "已审核", "已通过": "已审核"
  };
  function stdStatus(s) {
    if (window.UiStandard && window.UiStandard.canonical) return window.UiStandard.canonical(s);
    return STATUS_FALLBACK[s] || s;
  }

  var DEMO_NAME_MAP = {
    "张思达": "张三", "宋佳瑞": "张三", "宋佳瑾": "张三",
    "欧海峰": "李四", "李伟杰": "李四", "刘海新": "李四", "李伟": "李四",
    "张敏": "王五", "谭扬通": "王五", "朱李浩": "王五",
    "丁红娟": "陈七", "劳美玲": "陈七", "王菲": "陈七",
    "张晓梅": "赵六", "朱李洁1": "赵六", "王晓芬": "赵六",
    "姚利军": "周八", "刘国才": "周八", "王倩": "王五"
  };

  function normalizeDemoNames(value) {
    var changed = false;
    if (typeof value === "string") {
      var next = value;
      Object.keys(DEMO_NAME_MAP).forEach(function (name) {
        if (next.indexOf(name) >= 0) next = next.split(name).join(DEMO_NAME_MAP[name]);
      });
      return { value: next, changed: next !== value };
    }
    if (Array.isArray(value)) {
      value.forEach(function (item, index) {
        var result = normalizeDemoNames(item);
        if (result.changed) { value[index] = result.value; changed = true; }
      });
    } else if (value && typeof value === "object") {
      Object.keys(value).forEach(function (key) {
        var result = normalizeDemoNames(value[key]);
        if (result.changed) { value[key] = result.value; changed = true; }
      });
    }
    return { value: value, changed: changed };
  }

  function normalize(data) {
    var renamed = normalizeDemoNames(data);
    var changed = renamed.changed;
    (data.orders || []).forEach(function (o) {
      var stdAudit = stdStatus(o.audit);
      if (stdAudit !== o.audit) { o.audit = stdAudit; changed = true; }
      // 已审核订单补全 audited 标记：种子数据/旧数据缺少该字段时，视为真实审核通过，
      // 确保能进入生产订单（pendingProduction / dispatch-order 过滤依赖此标记）
      if (o.audit === "已审核" && o.audited == null) { o.audited = true; changed = true; }
      if (!Array.isArray(o.logs)) { o.logs = []; changed = true; }
    });
    (data.products || []).forEach(function (p) {
      var stdAudit = stdStatus(p.audit);
      if (stdAudit !== p.audit) { p.audit = stdAudit; changed = true; }
      if (!Array.isArray(p.logs)) { p.logs = []; changed = true; }
    });
    return changed;
  }

  /* 首次进入时用页面自带示例数据初始化，之后一律以本地数据为准
   *  ensure(orders)         — 客户订单页（兼容旧单参数调用）
   *  ensure(orders, prods)  — 同时初始化 orders + products
   *  关键设计：任何一侧数组为 空数组/undefined 时，只要对应 seed 有值就填充，
   *  解决"A 页面先加载把 B 页面的数据侧设空数组，B 页面后加载就跳过种子"的问题 */
  function ensure(seedOrders, seedProducts) {
    var d = read();
    var needWrite = false;

    if (!d) {
      d = { v: 1 };
      needWrite = true;
    }
    // 订单侧：不存在 或 为空数组 时填充种子（仅在有 seed 时）
    if (!Array.isArray(d.orders) || d.orders.length === 0) {
      if (Array.isArray(seedOrders) && seedOrders.length > 0) {
        d.orders = seedOrders;
        needWrite = true;
      } else if (!Array.isArray(d.orders)) {
        d.orders = [];
        needWrite = true;
      }
    }
    // 产品侧：同上逻辑
    if (!Array.isArray(d.products) || d.products.length === 0) {
      if (Array.isArray(seedProducts) && seedProducts.length > 0) {
        d.products = seedProducts;
        needWrite = true;
      } else if (!Array.isArray(d.products)) {
        d.products = [];
        needWrite = true;
      }
    }
    if (normalize(d) || needWrite) write(d);
    return d;
  }

  function orders() { var d = read(); if (d && normalize(d)) write(d); return (d && d.orders) || []; }
  function saveOrders(list) { var d = read() || { v: 1 }; d.orders = list; d.products = d.products || []; write(d); }

  function products() { var d = read(); if (d && normalize(d)) write(d); return (d && d.products) || []; }
  function saveProducts(list) { var d = read() || { v: 1 }; d.products = list; d.orders = d.orders || []; write(d); }

  function timestamp() {
    var d = new Date();
    function pad(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function addLog(order, action, from, to, opinion) {
    order.logs.unshift({
      time: timestamp(), action: action, from: from, to: to,
      opinion: opinion || "", operator: "演示用户"
    });
  }

  function fail(message) {
    return { ok: false, message: message };
  }

  function toNum(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function sameSpec(a, b) {
    return String(a || "无").trim() === String(b || "无").trim();
  }

  function findOrderRow(order, code, spec) {
    var rows = Array.isArray(order && order.rows) ? order.rows : [];
    return rows.filter(function (row) {
      return String(row.code || "") === String(code || "") && sameSpec(row.spec, spec);
    })[0] || rows.filter(function (row) {
      return String(row.code || "") === String(code || "");
    })[0] || null;
  }

  function findOrderTask(order, taskNo) {
    if (!taskNo) return null;
    var tasks = Array.isArray(order && order.scheduleTasks) ? order.scheduleTasks : [];
    return tasks.filter(function (task) { return String(task.no || "") === String(taskNo); })[0] || null;
  }

  function findTaskProduct(products, code, spec) {
    var list = Array.isArray(products) ? products : [];
    return list.filter(function (item) {
      return String(item.code || "") === String(code || "") && sameSpec(item.spec, spec);
    })[0] || list.filter(function (item) {
      return String(item.code || "") === String(code || "");
    })[0] || null;
  }

  function assignFields(target, patch) {
    Object.keys(patch).forEach(function (key) { target[key] = patch[key]; });
  }

  /* 所有客户订单状态变更的唯一入口；非法流转直接拒绝 */
  function transition(action, no, payload) {
    payload = payload || {};
    var list = orders();

    if (action === "create") {
      var rec = payload.order;
      if (!rec || !rec.no) return fail("客户订单号不能为空");
      if (list.some(function (o) { return o.no === rec.no; })) return fail("客户订单号已存在");
      rec.audit = "待审核";
      rec.audited = false;
      rec.logs = [];
      addLog(rec, "新增", "无（正常）", "待审核", "");
      list.unshift(rec);
      saveOrders(list);
      return { ok: true, order: rec, message: "订单已创建" };
    }

    var order = list.filter(function (o) { return o.no === no; })[0];
    if (!order) return fail("未找到该客户订单");
    var from = order.audit;
    var to;
    var label;
    var opinion = String(payload.opinion || "").trim();

    if (action === "audit") {
      if (from !== "待审核" && from !== "不通过") return fail("仅待审核或不通过订单可以审核");
      to = payload.pass ? "已审核" : "不通过";
      label = from === "不通过" ? "重新审核" : "审核";
      order.audited = !!payload.pass;
    } else if (action === "cancelAudit") {
      if (from !== "已审核") return fail("仅已审核订单可以取消审核");
      if (order.production && order.production.status === "已派发") {
        return fail("订单已派发，请先撤回派发再取消审核");
      }
      to = "不通过";
      label = "取消审核";
      order.audited = false;
    } else if (action === "dispatch") {
      if (from !== "已审核") return fail("仅已审核订单可以派发");
      if (order.production && order.production.status === "已派发") return fail("该订单已派发，请勿重复派发");
      var route = payload.route;
      if (route !== "workshop" && route !== "process") return fail("派发路由必须是 workshop 或 process");
      order.production = {
        status: "已派发",
        route: route,
        dispatchedAt: timestamp(),
        dispatcher: payload.dispatcher || "演示用户",
        routeLabel: route === "workshop" ? "车间排产" : "工序派发"
      };
      label = "派发到" + order.production.routeLabel;
      addLog(order, label, from, from, opinion || ("派发到" + order.production.routeLabel));
      saveOrders(list);
      return { ok: true, order: order, message: label + "完成" };
    } else if (action === "cancelDispatch") {
      if (!order.production || order.production.status !== "已派发") return fail("该订单尚未派发");
      var routeName = order.production.routeLabel;
      order.production = null;
      label = "撤回派发";
      addLog(order, label, from, from, (payload.reason || "") + "（" + routeName + "）");
      saveOrders(list);
      return { ok: true, order: order, message: "已撤回派发" };
    } else if (action === "updateProductionSheet") {
      var sheetItem = payload.item || {};
      var sheetRow = findOrderRow(order, sheetItem.code, sheetItem.spec);
      if (sheetRow) {
        if (sheetItem.due) sheetRow.due = String(sheetItem.due).slice(0, 10);
        if (sheetItem.remark != null) sheetRow.remark = String(sheetItem.remark);
      }
      var sheetTask = findOrderTask(order, sheetItem.taskNo);
      if (sheetTask) {
        var sheetProducts = Array.isArray(sheetTask.products) ? sheetTask.products : [];
        var sheetProduct = sheetProducts.length ? findTaskProduct(sheetProducts, sheetItem.code, sheetItem.spec) : null;
        if (sheetProduct) {
          if (sheetItem.due) sheetProduct.due = String(sheetItem.due).slice(0, 10);
          if (sheetItem.remark != null) sheetProduct.remark = String(sheetItem.remark);
        } else if (!sheetProducts.length && sheetItem.due) {
          sheetTask.due = String(sheetItem.due).slice(0, 10);
        }
      }
      addLog(order, "修改生产单", from, from, "更新交货日期/备注");
      saveOrders(list);
      return { ok: true, order: order, message: "生产单已更新" };
    } else if (action === "cancelDispatchBatch") {
      var cancelItems = Array.isArray(payload.items) ? payload.items : [];
      var cancelTotal = 0;
      cancelItems.forEach(function (item) {
        var qty = toNum(item.qty);
        if (qty <= 0) return;
        cancelTotal += qty;
        var record = {
          taskNo: item.taskNo || "",
          qty: qty,
          reason: String(item.reason || "").trim(),
          remark: String(item.remark || "").trim(),
          time: timestamp()
        };
        var targetRow = findOrderRow(order, item.code, item.spec);
        if (targetRow) {
          targetRow.cancelled = Math.max(
            toNum(targetRow.cancelled) + qty,
            Number(item.cancelledTotal) || 0
          );
          if (!Array.isArray(targetRow.cancelRecords)) targetRow.cancelRecords = [];
          targetRow.cancelRecords.push(record);
        }
        var task = findOrderTask(order, item.taskNo);
        if (task) {
          var products = Array.isArray(task.products) ? task.products : [];
          var product = products.length ? findTaskProduct(products, item.code, item.spec) : null;
          if (product) {
            product.cancelled = item.cancelledTotal != null
              ? Math.max(0, Number(item.cancelledTotal) || 0)
              : toNum(product.cancelled) + qty;
            if (!Array.isArray(product.cancelRecords)) product.cancelRecords = [];
            product.cancelRecords.push(record);
            task.cancelled = products.reduce(function (sum, p) {
              return sum + toNum(p.cancelled);
            }, 0);
          } else if (!products.length) {
            task.cancelled = toNum(task.cancelled) + qty;
          }
        }
      });
      if (!cancelTotal) return fail("请填写需要取消的数量");
      if (!Array.isArray(order.stats)) order.stats = [];
      order.stats[1] = toNum(order.stats[1]) + cancelTotal;
      addLog(order, "取消派发", from, from, "取消 " + cancelTotal + " 件");
      saveOrders(list);
      return { ok: true, order: order, message: "已取消派发 " + cancelTotal + " 件" };
    } else if (action === "processReturn") {
      var returnItems = Array.isArray(payload.items) && payload.items.length
        ? payload.items
        : (payload.item ? [payload.item] : []);
      if (!returnItems.length) return fail("请填写退货数量");
      var returnTotalAll = 0;
      returnItems.forEach(function (returnItem) {
        var inputRows = Array.isArray(returnItem.rows) ? returnItem.rows : [];
        var returnRecords = inputRows.map(function (row) {
          var need = Math.max(0, Number(row.needReplenish) || 0);
          var no = Math.max(0, Number(row.noReplenish) || 0);
          var received = Math.max(0, Number(row.receivedReplenish) || 0);
          var returned = Math.max(0, Number(row.returnedQty != null ? row.returnedQty : need + no) || 0);
          return {
            reason: String(row.reason || "").trim(),
            needReplenish: need,
            noReplenish: no,
            receivedReplenish: received,
            returnedQty: returned
          };
        }).filter(function (row) {
          return row.reason || row.returnedQty || row.needReplenish || row.noReplenish;
        });
        if (!returnRecords.length) return;
        var totalReturned = returnRecords.reduce(function (sum, row) { return sum + row.returnedQty; }, 0);
        var totalNeed = returnRecords.reduce(function (sum, row) { return sum + row.needReplenish; }, 0);
        var totalNo = returnRecords.reduce(function (sum, row) { return sum + row.noReplenish; }, 0);
        var totalReceived = returnRecords.reduce(function (sum, row) { return sum + row.receivedReplenish; }, 0);
        var totalUnreplenished = Math.max(0, totalNeed - totalReceived);
        var returnPatch = {
          returned: totalReturned,
          returnRequired: totalReturned,
          replenishRequired: totalNeed,
          replenished: totalReceived,
          replenishedQty: totalReceived,
          noReplenish: totalNo,
          noReplenishQty: totalNo,
          unreplenished: totalUnreplenished,
          unreplenishedQty: totalUnreplenished,
          returnRecords: returnRecords
        };
        returnTotalAll += totalReturned;
        var returnRow = findOrderRow(order, returnItem.code, returnItem.spec);
        if (returnRow) assignFields(returnRow, returnPatch);
        var returnTask = findOrderTask(order, returnItem.taskNo);
        if (returnTask) {
          var taskProducts = Array.isArray(returnTask.products) ? returnTask.products : [];
          var returnProduct = taskProducts.length ? findTaskProduct(taskProducts, returnItem.code, returnItem.spec) : null;
          if (returnProduct) assignFields(returnProduct, returnPatch);
          else if (!taskProducts.length) assignFields(returnTask, returnPatch);
          if (taskProducts.length) {
            var aggregateReturn = function (field) {
              return taskProducts.reduce(function (sum, item) { return sum + toNum(item[field]); }, 0);
            };
            returnTask.returned = aggregateReturn("returned");
            returnTask.returnRequired = aggregateReturn("returnRequired");
            returnTask.replenishRequired = aggregateReturn("replenishRequired");
            returnTask.replenished = aggregateReturn("replenishedQty");
            returnTask.replenishedQty = returnTask.replenished;
            returnTask.noReplenish = aggregateReturn("noReplenishQty");
            returnTask.noReplenishQty = returnTask.noReplenish;
            returnTask.unreplenished = aggregateReturn("unreplenishedQty");
            returnTask.unreplenishedQty = returnTask.unreplenished;
          }
        }
      });
      if (!Array.isArray(order.stats)) order.stats = [];
      var orderRows = Array.isArray(order.rows) ? order.rows : [];
      order.stats[6] = orderRows.reduce(function (sum, row) { return sum + toNum(row.returned); }, 0);
      order.stats[7] = orderRows.reduce(function (sum, row) { return sum + toNum(row.unreplenishedQty); }, 0);
      addLog(order, "退货处理", from, from, "登记退货 " + returnTotalAll + " 件");
      saveOrders(list);
      return { ok: true, order: order, message: "退货处理已提交" };
    } else {
      return fail("不支持的状态操作");
    }

    order.audit = to;
    addLog(order, label, from, to, opinion);
    saveOrders(list);
    return { ok: true, order: order, message: label + "完成" };
  }

  /* 产品档案状态机：create / audit / cancelAudit / delete */
  function transitionProduct(action, code, payload) {
    payload = payload || {};
    var list = products();

    if (action === "create") {
      var rec = payload.product;
      if (!rec || !rec.code) return fail("产品编码不能为空");
      if (list.some(function (p) { return p.code === rec.code; })) return fail("产品编码已存在");
      rec.audit = "待审核";
      rec.logs = [];
      addLog(rec, "新增", "无", "待审核", "");
      list.unshift(rec);
      saveProducts(list);
      return { ok: true, product: rec, message: "产品已创建" };
    }

    var p = list.filter(function (x) { return x.code === code; })[0];
    if (!p) return fail("未找到该产品档案");
    var from = p.audit;
    var to, label;
    var opinion = String(payload.opinion || "").trim();

    if (action === "audit") {
      if (from !== "待审核" && from !== "不通过") return fail("仅待审核或不通过产品可以审核");
      to = payload.pass ? "已审核" : "不通过";
      label = from === "不通过" ? "重新审核" : "审核";
    } else if (action === "cancelAudit") {
      if (from !== "已审核") return fail("仅已审核产品可以取消审核");
      to = "不通过";
      label = "取消审核";
    } else if (action === "delete") {
      list = list.filter(function (x) { return x.code !== code; });
      saveProducts(list);
      return { ok: true, message: "已删除" };
    } else {
      return fail("不支持的产品档案操作");
    }

    p.audit = to;
    addLog(p, label, from, to, opinion);
    saveProducts(list);
    return { ok: true, product: p, message: label + "完成" };
  }

  /* 通用后台记录：供组件化批次页面复用同一审核状态机。
   * 数据按 page 分组，不影响 orders / products 的既有结构。 */
  function records(page) {
    var d = read();
    return (d && d.records && Array.isArray(d.records[page])) ? d.records[page] : [];
  }

  function ensureRecords(page, seed) {
    var d = read();
    if (!d) { d = { v: 1 }; }
    if (!d.records || typeof d.records !== "object") d.records = {};
    if (!Array.isArray(d.records[page]) && Array.isArray(seed) && seed.length) {
      d.records[page] = JSON.parse(JSON.stringify(seed));
    }
    if (!Array.isArray(d.records[page])) d.records[page] = [];
    d.records[page].forEach(function (r) {
      r.audit = stdStatus(r.audit || "待审核");
      if (!Array.isArray(r.logs)) r.logs = [];
    });
    write(d);
    return d.records[page];
  }

  function saveRecord(page, rec) {
    var d = read() || { v: 1, records: {} };
    if (!d.records) d.records = {};
    if (!Array.isArray(d.records[page])) d.records[page] = [];
    var list = d.records[page];
    var old = list.filter(function (r) { return r.id === rec.id; })[0];
    if (old) {
      Object.keys(rec).forEach(function (k) {
        if (k !== "audit" && k !== "logs" && k !== "createdAt") old[k] = rec[k];
      });
      old.updatedAt = timestamp();
    } else {
      rec.audit = "待审核";
      rec.logs = [];
      rec.createdAt = timestamp();
      rec.updatedAt = rec.createdAt;
      addLog(rec, "新增", "无", "待审核", "");
      list.unshift(rec);
    }
    write(d);
    return { ok: true, record: old || rec };
  }

  function transitionRecord(page, id, action, payload) {
    payload = payload || {};
    var d = read() || { v: 1, records: {} };
    if (!d.records) d.records = {};
    var list = d.records[page] || [];
    var rec = list.filter(function (r) { return r.id === id; })[0];
    if (!rec) return fail("未找到该记录");

    var from = stdStatus(rec.audit || "待审核");
    rec.audit = from;
    var to, label;
    var opinion = String(payload.opinion || "").trim();
    if (action === "delete") {
      if (payload.requireRejected && from !== "不通过") return fail("仅审核不通过的记录可以删除");
      d.records[page] = list.filter(function (r) { return r.id !== id; });
      write(d);
      return { ok: true, message: "已删除" };
    }

    if (action === "audit") {
      if (from !== "待审核" && from !== "不通过") return fail("仅待审核或不通过记录可以审核");
      to = payload.pass ? "已审核" : "不通过";
      label = from === "不通过" ? "重新审核" : "审核";
    } else if (action === "cancelAudit") {
      if (from !== "已审核") return fail("仅已审核记录可以取消审核");
      to = "不通过";
      label = "取消审核";
    } else {
      return fail("不支持的状态操作");
    }
    rec.audit = to;
    rec.updatedAt = timestamp();
    addLog(rec, label, from, to, opinion);
    d.records[page] = list;
    write(d);
    return { ok: true, record: rec, message: label + "完成" };
  }

  window.ProtoStore = {
    ensure: ensure,
    orders: orders,
    saveOrders: saveOrders,
    products: products,
    saveProducts: saveProducts,
    transition: transition,
    transitionProduct: transitionProduct,
    records: records,
    ensureRecords: ensureRecords,
    saveRecord: saveRecord,
    transitionRecord: transitionRecord,
    subscribe: function (fn) {
      listeners.push(fn);
      return function () {
        var index = listeners.indexOf(fn);
        if (index >= 0) listeners.splice(index, 1);
      };
    },
    /* 仅经审核动作通过且未派发的订单进入生产订单 */
    pendingProduction: function () {
      return orders().filter(function (o) {
        return o.audit === "已审核" && o.audited === true && !o.production;
      });
    },
    /* 已派发：后续车间排产 / 工序派发页读取 */
    dispatched: function () {
      return orders().filter(function (o) {
        return o.production && o.production.status === "已派发";
      });
    }
  };

  /* 其它页面/iframe 写入后同步刷新（同一文档不触发，避免自刷新） */
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    var d = read();
    listeners.forEach(function (fn) { fn(d); });
  });
})();
