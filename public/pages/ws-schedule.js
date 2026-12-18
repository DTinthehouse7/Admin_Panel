/* 车间排产共享数据层。
 *
 * 三类记录：
 *   1. today    当日新增的排产原单；过了排产日期后移入 history。
 *   2. balances 自动生成的未清除结存，按“产品编码 + 规格”合并，可长期保留。
 *   3. history  过期排产原单和已清除的结存留痕，只读，不参与每日流转。
 *
 * 清除结存只把未完成数量退回来源订单的待排产量，不删除历史记录。
 * 原型没有服务端定时任务，因此在页面加载／重新读取时执行 settlePastDue()。
 */
(function () {
  "use strict";

  var root = typeof window !== "undefined" ? window : globalThis;
  var KEY = "ws_sched_v1";
  var ORDER_KEY = "schedule_workbench_orders_v1";
  var RECORD_KEY = "schedule_workbench_records_v1";
  var DATA_VERSION = 6;
  var idSequence = 0;

  // v2 追加两条未完成数据；老 localStorage 按单号补齐，不覆盖用户已有状态
  var V2_UNFINISHED = [
    { no: "42152050526080196", date: "2026-08-20", person: "李四", total: 130, done: 75, left: 55, rolled: 0, status: "未完成" },
    { no: "42152050526080197", date: "2026-08-21", person: "王五", total: 140, done: 60, left: 80, rolled: 0, status: "未完成" }
  ];

  // v3 历史排产追加两条未完成数据
  var V3_HISTORY_UNFINISHED = [
    { no: "42152050526070131", date: "2026-07-18", person: "李四", total: 120, done: 74, left: 46, rolled: 0, status: "未完成" },
    { no: "42152050526070132", date: "2026-07-20", person: "王五", total: 150, done: 78, left: 72, rolled: 0, status: "未完成" }
  ];

  // v6 使用独立演示单号，不恢复旧版已结算／已清除原单，避免与已有结存重复。
  // productNo 只用于复用旧演示产品图片、名称、规格与工序。
  var DEMO_TODAY = [
    { demoKey: "d6-today-done", no: "42152050526120190", productNo: "42152050526080190", person: "张三", total: 100, done: 100, left: 0, status: "已完成" },
    { demoKey: "d6-today-open", no: "42152050526120191", productNo: "42152050526080191", person: "李四", total: 120, done: 86, left: 34, status: "未完成" },
    { demoKey: "d6-today-doing", no: "42152050526120192", productNo: "42152050526080192", person: "王五", total: 96, done: 58, left: 38, status: "生产中" },
    { demoKey: "d6-today-rejected", no: "42152050526120193", productNo: "42152050526080193", person: "赵六", total: 150, done: 120, left: 30, status: "不通过" },
    { demoKey: "d6-today-approved", no: "42152050526120194", productNo: "42152050526080194", person: "王五", total: 90, done: 72, left: 18, status: "已审核" },
    { demoKey: "d6-today-pending", no: "42152050526120195", productNo: "42152050526080195", person: "赵六", total: 110, done: 0, left: 110, status: "待审核" },
    // 42152050526120196 / 197 关联生产订单 20261200526120005（手镯 130 件 + 吊坠 140 件）
    { demoKey: "d6-today-open-a", no: "42152050526120196", productNo: "42152050526080196", person: "李四", total: 130, done: 75, left: 55, status: "未完成",
      due: "2026-12-06", workshop: "压光车间", sourceOrders: ["20261200526120005"] },
    { demoKey: "d6-today-open-b", no: "42152050526120197", productNo: "42152050526080197", person: "王五", total: 140, done: 60, left: 80, status: "未完成",
      due: "2026-12-06", workshop: "打砂车间", sourceOrders: ["20261200526120005"] }
  ].map(function (it) { return Object.assign({ rolled: 0 }, it); });

  var DEMO_HISTORY = [
    { demoKey: "d6-history-done-a", no: "42152050526120120", productNo: "42152050526070120", person: "张三", total: 100, done: 100, left: 0, status: "已完成" },
    { demoKey: "d6-history-done-b", no: "42152050526120124", productNo: "42152050526070124", person: "王五", total: 90, done: 90, left: 0, status: "已完成" },
    { demoKey: "d6-history-open-a", no: "42152050526120131", productNo: "42152050526070131", person: "李四", total: 120, done: 74, left: 46, status: "未完成" },
    { demoKey: "d6-history-open-b", no: "42152050526120132", productNo: "42152050526070132", person: "王五", total: 150, done: 78, left: 72, status: "未完成" },
    { demoKey: "d6-history-pending", no: "42152050526120133", productNo: "42152050526080195", person: "张三", total: 80, done: 0, left: 80, status: "待审核" },
    { demoKey: "d6-history-approved", no: "42152050526120134", productNo: "42152050526080194", person: "李四", total: 100, done: 40, left: 60, status: "已审核" },
    { demoKey: "d6-history-rejected", no: "42152050526120135", productNo: "42152050526080193", person: "赵六", total: 70, done: 20, left: 50, status: "不通过" },
    { demoKey: "d6-history-cleared", no: "42152050526120136", productNo: "42152050526080196", person: "王五", total: 90, done: 40, left: 0, status: "已清除", cleared: true, clearedQty: 50 }
  ].map(function (it) { return Object.assign({ rolled: 0 }, it); });

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function validDateStr(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(new Date(value + "T00:00:00").getTime()) ? value : "";
  }
  function todayStr() {
    var serverDate = validDateStr(root.__WS_SERVER_DATE__);
    if (serverDate) return serverDate;
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function dateOffset(base, days) {
    var d = new Date(base + "T00:00:00");
    d.setDate(d.getDate() + days);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function demoCopy(raw, date, extra) {
    return Object.assign({}, raw, { date: date, demo: true }, extra || {});
  }
  function nowText() {
    var d = new Date();
    return todayStr() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function num(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? n : 0;
  }
  function uniq(list) {
    return Array.from(new Set((list || []).filter(Boolean)));
  }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function newBalanceNo() {
    idSequence += 1;
    return "JC" + Date.now().toString(36).toUpperCase() + pad(idSequence);
  }

  /* ---------- 种子数据 ---------- */
  function seed() {
    var today = todayStr();
    return {
      today: DEMO_TODAY.map(function (it) { return demoCopy(it, today, { demo: "today" }); }),
      history: DEMO_HISTORY.map(function (it, index) {
        return demoCopy(it, dateOffset(today, -(index + 3)), { demo: "history" });
      }),
      balances: []
    };
  }

  /* 内置今日演示单固定展示当天；用户新增的 workbench 单据仍按日期跨日流转。
   * 只按 demoKey 维护 v6 演示单；升级后被移除的演示单不会在每次打开时重建。 */
  function refreshDemoData(isDemoUpgrade) {
    var today = todayStr();
    var changed = false;

    function findDemo(list, key) {
      return list.filter(function (it) { return it.demoKey === key; })[0] || null;
    }

    DEMO_TODAY.forEach(function (raw) {
      var existing = findDemo(data.today, raw.demoKey) || findDemo(data.history, raw.demoKey);
      if (!existing) {
        if (isDemoUpgrade) {
          data.today.push(demoCopy(raw, today, { demo: "today" }));
          changed = true;
        }
        return;
      }
      var historyIndex = data.history.indexOf(existing);
      if (historyIndex >= 0 && !existing.cleared && existing.status !== "已清除") {
        data.history.splice(historyIndex, 1);
        data.today.push(existing);
        changed = true;
      }
      if (!existing.cleared && existing.status !== "已清除") {
        if (existing.date !== today) changed = true;
        existing.demo = "today";
        existing.date = today;
        delete existing.settledAt;
        delete existing.legacyBalancePending;
        delete existing.legacyRolledPending;
      }
      /* 与生产订单的关联字段（来源订单、预交时间、派发车间）缺失时补齐，老缓存同样生效 */
      if (raw.sourceOrders) {
        var src = (existing.sourceOrders || []).map(String);
        raw.sourceOrders.forEach(function (no) {
          if (src.indexOf(String(no)) < 0) {
            existing.sourceOrders = (existing.sourceOrders || []).concat(no);
            changed = true;
          }
        });
      }
      if (raw.due && existing.due !== raw.due) { existing.due = raw.due; changed = true; }
      if (raw.workshop && existing.workshop !== raw.workshop) { existing.workshop = raw.workshop; changed = true; }
    });

    DEMO_HISTORY.forEach(function (raw, index) {
      var expectedDate = dateOffset(today, -(index + 3));
      var existing = findDemo(data.history, raw.demoKey) || findDemo(data.today, raw.demoKey);
      if (!existing) {
        if (isDemoUpgrade) {
          data.history.push(demoCopy(raw, expectedDate, { demo: "history" }));
          changed = true;
        }
        return;
      }
      if (data.today.indexOf(existing) >= 0) {
        data.today.splice(data.today.indexOf(existing), 1);
        data.history.push(existing);
        changed = true;
      }
      existing.demo = "history";
      if (!existing.date || existing.date >= today) {
        if (existing.date !== expectedDate) changed = true;
        existing.date = expectedDate;
      }
    });
    return changed;
  }

  var data = null;

  function storageGet(key) {
    try { return root.localStorage ? root.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try {
      if (root.localStorage) root.localStorage.setItem(key, value);
    } catch (e) { /* 原型环境忽略存储异常 */ }
  }

  function persist() {
    data.version = DATA_VERSION;
    storageSet(KEY, JSON.stringify(data));
  }

  function allRecords() {
    return data.today.concat(data.history, data.balances || []);
  }

  function knownNo(no) {
    return allRecords().some(function (it) { return it.no === no; });
  }

  function normalizeWorkbenchRecord(r) {
    var rows = Array.isArray(r.rows) ? r.rows : [];
    var products = (r.products || []).map(function (p) {
      var matching = rows.filter(function (row) {
        return String(row.code || "") === String(p.code || "") && String(row.spec || "") === String(p.spec || "");
      });
      var due = p.due || matching.map(function (row) { return row.due; }).filter(Boolean).sort()[0] || "";
      return {
        code: p.code,
        name: p.name,
        spec: p.spec,
        total: num(p.total),
        done: num(p.done),
        due: due,
        customer: uniq(matching.map(function (row) { return row.customer; }).filter(Boolean)).join("、"),
        operations: p.operations || [],
        materials: (p.materials || []).map(function (m) {
          return { name: m.name, code: m.code, gold: m.gold, operations: m.operations || [] };
        })
      };
    });
    var total = num(r.totalQty) || products.reduce(function (sum, p) { return sum + p.total; }, 0);
    var orderAllocations = rows.filter(function (row) { return num(row.qty) > 0; }).map(function (row) {
      return { orderNo: row.no, code: row.code, spec: row.spec, qty: num(row.qty) };
    });
    return {
      no: r.no,
      date: r.scheduleDate || todayStr(),
      createdAt: r.createdAt || nowText(),
      person: r.person || "张三",
      total: total,
      done: 0,
      left: total,
      rolled: 0,
      status: r.status || "待审核",
      source: r.source || "添加排产",
      workbench: true,
      sourceOrders: uniq(rows.map(function (row) { return row.no; })),
      orderAllocations: orderAllocations,
      products: products,
      operations: products.reduce(function (all, p) { return all.concat(p.operations || []); }, [])
    };
  }

  function importWorkbenchRecord(r) {
    if (!r || !r.no || knownNo(r.no)) return { ok: false, exists: true };
    data.today.unshift(normalizeWorkbenchRecord(r));
    persist();
    return { ok: true };
  }

  function importWorkbenchRecords() {
    var raw = storageGet(RECORD_KEY);
    if (!raw) return 0;
    var records;
    try { records = JSON.parse(raw); } catch (e) { return 0; }
    if (!Array.isArray(records)) return 0;
    var imported = 0;
    records.forEach(function (r) {
      if (!r || !r.no || knownNo(r.no)) return;
      data.today.unshift(normalizeWorkbenchRecord(r));
      imported += 1;
    });
    return imported;
  }

  function load() {
    var parsed = null;
    var raw = storageGet(KEY);
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
    }
    if (!parsed || !Array.isArray(parsed.today) || !Array.isArray(parsed.history)) {
      data = seed();
      persist();
    } else {
      data = parsed;
    }
    if (!Array.isArray(data.balances)) data.balances = [];
    // <5 是结存模型之前的旧缓存；v5 已做过历史结算，不能在每次升级时重复补结存。
    var isLegacyData = !!parsed && (!parsed.version || parsed.version < 5);
    if (isLegacyData) {
      data.history.forEach(function (it) {
        var left = it.left != null ? num(it.left) : Math.max(0, num(it.total) - num(it.done));
        if (left > 0 && it.status !== "已清除" && it.status !== "滚存") {
          it.legacyBalancePending = true;
        }
        if (it.status === "滚存" && num(it.rolled) > 0) {
          it.legacyRolledPending = true;
        }
      });
    }

    var personAlias = { xz: "张三", "演示用户": "张三", "陈七": "王五", "周八": "赵六" };
    allRecords().forEach(function (it) {
      if (personAlias[it.person]) it.person = personAlias[it.person];
    });

    // v2/v3：仅旧数据迁移时补齐；全新 v6 种子不再混入这些固定日期旧单。
    if (isLegacyData) {
      var existToday = {};
      data.today.forEach(function (it) { existToday[it.no] = true; });
      V2_UNFINISHED.forEach(function (it) {
        if (!existToday[it.no] && !knownNo(it.no)) data.today.push(Object.assign({}, it));
      });
      var existHistory = {};
      data.history.forEach(function (it) { existHistory[it.no] = true; });
      V3_HISTORY_UNFINISHED.forEach(function (it) {
        if (!existHistory[it.no] && !knownNo(it.no)) data.history.push(Object.assign({}, it));
      });
    }

    if (isLegacyData) data.legacyMigrationPending = true;

    var demoChanged = refreshDemoData(!parsed || parsed.version < 6);

    var imported = importWorkbenchRecords();
    data.version = DATA_VERSION;
    if (imported || isLegacyData || demoChanged || !raw) persist();
    return data;
  }

  function findOriginalToday(no) {
    for (var i = 0; i < data.today.length; i++) {
      if (data.today[i].no === no) return data.today[i];
    }
    return null;
  }

  function findActiveBalance(no) {
    for (var i = 0; i < data.balances.length; i++) {
      if (data.balances[i].no === no && !data.balances[i].cleared) return data.balances[i];
    }
    return null;
  }

  function findHistory(no) {
    for (var i = 0; i < data.history.length; i++) {
      if (data.history[i].no === no) return data.history[i];
    }
    return null;
  }

  function find(no) {
    return findOriginalToday(no) || findActiveBalance(no);
  }

  /* ---------- 审核状态机：结存和历史留痕不参与审核 ---------- */
  function audit(no, pass) {
    var it = findOriginalToday(no);
    if (!it) return { ok: false, message: "未找到可审核的当日排产单" };
    if (it.status !== "待审核" && it.status !== "不通过") return { ok: false, message: "当前状态不可审核" };
    it.status = pass ? "已审核" : "不通过";
    persist();
    return { ok: true, status: it.status };
  }

  function cancelAudit(no) {
    var it = findOriginalToday(no);
    if (!it) return { ok: false, message: "未找到可取消审核的当日排产单" };
    if (it.status !== "已审核") return { ok: false, message: "仅已审核的排产单可取消审核" };
    it.status = "不通过";
    persist();
    return { ok: true, status: it.status };
  }

  /* ---------- 调产：按产品工序调整排产数量，并记录调产记录与操作日志 ---------- */
  function adjustOperations(no, changes) {
    var it = find(no) || findHistory(no);
    if (!it) return { ok: false, message: "未找到可调产的排产单" };
    var list = Array.isArray(changes) ? changes : [];
    var valid = list.filter(function (c) {
      return c && c.productKey && c.opSeq != null && isFinite(Number(c.qty)) && Number(c.qty) >= 0;
    });
    if (!valid.length) return { ok: false, message: "未检测到需要保存的调产数量" };
    it.opAdjust = it.opAdjust || {};
    it.adjustRecords = Array.isArray(it.adjustRecords) ? it.adjustRecords : [];
    it.logs = Array.isArray(it.logs) ? it.logs : [];
    var time = nowText();
    var person = it.person || "张三";
    var groups = [];
    var changed = 0;
    valid.forEach(function (c) {
      var from = num(c.from);
      var to = Math.max(0, Math.round(Number(c.qty)));
      if (to === from) return;
      changed += 1;
      it.opAdjust[c.productKey + "||" + c.opSeq] = to;
      var target = (c.workshop || "") + (c.opName || "");
      var group = null;
      groups.forEach(function (g) { if (g.productKey === c.productKey) group = g; });
      if (!group) {
        group = {
          time: time, person: person, department: c.department || "质量组",
          authorizer: c.authorizer || person, authorizerDept: c.authorizerDept || "质量组",
          productKey: c.productKey, productCode: c.code || "", productName: c.name || "",
          spec: c.spec || "无", items: []
        };
        groups.push(group);
      }
      group.items.push({
        workshop: c.workshop || "", opName: c.opName || "",
        from: from, to: to, diff: to - from, reason: c.reason || "排产不准确"
      });
      it.logs.unshift({ time: time, action: "调产", from: "排产数 " + from, to: "排产数 " + to, opinion: target || "—" });
    });
    if (!changed) return { ok: false, message: "未修改排产数量" };
    groups.slice().reverse().forEach(function (g) { it.adjustRecords.unshift(g); });
    it.updateTime = time;
    persist();
    return { ok: true, count: changed };
  }

  /* ---------- 每日流转与按品规结存 ---------- */
  function rawProductLines(it) {
    if (Array.isArray(it.products) && it.products.length) {
      return it.products.map(function (p) {
        var qty = num(p.total != null ? p.total : p.qty);
        var done = num(p.done);
        return {
          code: p.code || "",
          name: p.name || "",
          spec: p.spec || "无",
          qty: qty,
          done: done,
          outstanding: p.outstanding != null ? num(p.outstanding) : Math.max(0, qty - done),
          due: p.due || "",
          operations: p.operations || []
        };
      });
    }
    var qty = num(it.total);
    var done = num(it.done);
    return [{
      code: it.code || it.productCode || "",
      name: it.productName || "",
      spec: it.spec || "无",
      qty: qty,
      done: done,
      outstanding: it.left != null ? num(it.left) : Math.max(0, qty - done),
      due: it.due || "",
      operations: it.operations || []
    }];
  }

  function productLines(it, resolver) {
    if (typeof resolver === "function") {
      try {
        var resolved = resolver(it);
        if (Array.isArray(resolved) && resolved.length) {
          return resolved.map(function (p) {
            return {
              code: p.code || "", name: p.name || "", spec: p.spec || "无",
              qty: num(p.qty), done: num(p.done),
              outstanding: p.outstanding != null ? num(p.outstanding) : Math.max(0, num(p.qty) - num(p.done)),
              due: p.due || "", operations: p.operations || []
            };
          });
        }
      } catch (e) { /* 视图解析失败时使用数据层原始字段 */ }
    }
    if (!resolver && root.WorkshopProductView && typeof root.WorkshopProductView.productsOf === "function") {
      return productLines(it, root.WorkshopProductView.productsOf);
    }
    return rawProductLines(it);
  }

  function allocateInteger(rows, amount) {
    var total = rows.reduce(function (sum, row) { return sum + num(row.qty); }, 0);
    if (!(amount > 0) || !(total > 0)) return rows.map(function () { return 0; });
    // 来源订单分摊最多以 orderAllocations 的数量为限；差额由调用方保留为无订单来源。
    amount = Math.min(amount, total);
    var allocated = 0;
    var parts = rows.map(function (row, index) {
      var exact = amount * num(row.qty) / total;
      var base = Math.floor(exact);
      if (index === rows.length - 1) base = Math.min(num(row.qty), amount - allocated);
      base = Math.max(0, Math.min(num(row.qty), base));
      allocated += base;
      return { index: index, qty: base, fraction: exact - base };
    });
    var rest = amount - allocated;
    var order = parts.slice().sort(function (a, b) { return b.fraction - a.fraction || a.index - b.index; });
    while (rest > 0) {
      var changed = false;
      for (var i = 0; i < order.length && rest > 0; i++) {
        var part = order[i];
        var capacity = num(rows[part.index].qty) - part.qty;
        if (capacity > 0) {
          part.qty += 1;
          rest -= 1;
          changed = true;
        }
      }
      // 容量异常或已分配完时必须退出，不能无限循环。
      if (!changed) break;
    }
    return parts.map(function (part) { return part.qty; });
  }

  function allocationsFor(it, line, amount) {
    var rows = (it.orderAllocations || []).filter(function (row) {
      if (String(row.spec || "无") !== String(line.spec || "无")) return false;
      if (line.code && row.code && String(row.code) !== String(line.code)) return false;
      return num(row.qty) > 0;
    });
    if (!rows.length) {
      return [{ orderNo: "", scheduleNo: it.no, code: line.code, spec: line.spec, qty: amount }];
    }
    var quantities = allocateInteger(rows, amount);
    var result = [];
    var allocated = 0;
    rows.forEach(function (row, index) {
      if (quantities[index] <= 0) return;
      allocated += quantities[index];
      result.push({
        orderNo: row.orderNo || row.no || "",
        scheduleNo: it.no,
        code: row.code || line.code,
        spec: row.spec || line.spec,
        qty: quantities[index],
        released: 0
      });
    });
    // 原单剩余量大于订单分摊时，差额仍核减原单，但不能虚构可释放的订单占用。
    var uncovered = amount - allocated;
    if (uncovered > 0) {
      result.push({
        orderNo: "",
        scheduleNo: it.no,
        code: line.code,
        spec: line.spec,
        qty: uncovered,
        released: 0
      });
    }
    return result;
  }

  function balanceIdentity(line, scheduleNo) {
    // 老演示单没有产品编码时，不把不同产品盲目合并成同一个“未知品”。
    return (line.code ? "code:" + line.code : "record:" + scheduleNo) + "||spec:" + line.spec;
  }

  function createBalance(it, group, asOf) {
    var line = group.line;
    var sources = group.sources;
    var sourceOrders = uniq(sources.map(function (s) { return s.orderNo; }).concat(it.sourceOrders || []));
    var operations = (line.operations || []).map(function (op) {
      return Object.assign({}, op, { qty: group.amount, done: 0, outstanding: group.amount, status: "待生产" });
    });
    return {
      no: newBalanceNo(),
      balance: true,
      balanceKey: balanceIdentity(line, it.no),
      date: asOf,
      firstDate: asOf,
      lastDate: asOf,
      sourceDate: it.date,
      cleared: false,
      person: it.person,
      total: group.amount,
      done: 0,
      left: group.amount,
      rolled: 0,
      status: "结存",
      source: "自动结存",
      sourceScheduleNos: [it.no],
      sourceOrders: sourceOrders,
      sources: sources,
      batchNo: it.batchNo || "",
      products: [{
        code: line.code,
        name: line.name,
        spec: line.spec,
        total: group.amount,
        done: 0,
        outstanding: group.amount,
        due: line.due,
        operations: operations
      }]
    };
  }

  function addToBalance(balance, it, group, asOf) {
    var amount = group.amount;
    balance.total = num(balance.total) + amount;
    balance.left = num(balance.left) + amount;
    balance.lastDate = asOf;
    balance.updatedAt = nowText();
    balance.sourceScheduleNos = uniq((balance.sourceScheduleNos || []).concat(it.no));
    balance.sourceOrders = uniq((balance.sourceOrders || []).concat(it.sourceOrders || []).concat(
      group.sources.map(function (s) { return s.orderNo; })
    ));
    balance.sources = (balance.sources || []).concat(group.sources);
    if (balance.products && balance.products[0]) {
      balance.products[0].total = balance.total;
      balance.products[0].outstanding = balance.left;
      (balance.products[0].operations || []).forEach(function (op) {
        op.qty = balance.total;
        op.done = 0;
        op.outstanding = balance.left;
      });
    }
  }

  function generateBalances(it, asOf, resolver) {
    var groups = {};
    productLines(it, resolver).forEach(function (line) {
      var amount = line.outstanding != null ? num(line.outstanding) : Math.max(0, line.qty - line.done);
      if (!(amount > 0)) return;
      var identity = balanceIdentity(line, it.no);
      if (!groups[identity]) {
        groups[identity] = {
          identity: identity,
          line: line,
          amount: 0,
          sources: []
        };
      }
      groups[identity].amount += amount;
      groups[identity].sources = groups[identity].sources.concat(allocationsFor(it, line, amount));
    });

    var generated = 0;
    Object.keys(groups).forEach(function (identity) {
      var group = groups[identity];
      // 同一原单相同品规的多行先合并，来源数量也按合并后的数量重新分摊。
      if (group.sources.length > 1) {
        var hasRealOrders = group.sources.some(function (s) { return !!s.orderNo; });
        if (hasRealOrders) group.sources = allocationsFor(it, group.line, group.amount);
      }
      var balance = null;
      if (group.line.code) {
        balance = data.balances.filter(function (b) {
          return !b.cleared && b.balanceKey === identity;
        })[0];
      }
      if (balance) addToBalance(balance, it, group, asOf);
      else {
        balance = createBalance(it, group, asOf);
        data.balances.push(balance);
      }
      generated += 1;
    });
    return generated;
  }

  function migrateLegacy() {
    if (data.legacyMigrationPending) {
      data.history.forEach(function (it) {
        if (it.legacyBalancePending) {
          generateBalances(it, todayStr());
          delete it.legacyBalancePending;
        }
        if (it.legacyRolledPending) {
          var rolled = num(it.rolled);
          var remainder = Object.assign({}, it, { total: rolled, done: 0, left: rolled });
          if (Array.isArray(it.products)) {
            remainder.products = it.products.map(function (p) {
              return Object.assign({}, p, { total: rolled, done: 0, outstanding: rolled });
            });
          }
          generateBalances(remainder, it.date || todayStr());
          it.status = "已清除";
          it.cleared = true;
          it.clearDate = it.clearDate || it.date;
          delete it.legacyRolledPending;
        }
      });
      delete data.legacyMigrationPending;
      persist();
    }
    return settlePastDue();
  }

  function settlePastDue(asOf, resolver) {
    asOf = asOf || todayStr();
    var moved = 0;
    var generated = 0;
    var remainingToday = [];
    data.today.forEach(function (it) {
      if (it.date && String(it.date) < asOf && !it.settledAt) {
        it.settledAt = asOf;
        if (!findHistory(it.no)) data.history.push(it);
        generated += generateBalances(it, asOf, resolver);
        moved += 1;
      } else {
        remainingToday.push(it);
      }
    });
    if (moved) {
      data.today = remainingToday;
      persist();
    }
    return { ok: true, moved: moved, generated: generated };
  }

  /* ---------- 清除结存并释放订单待排产量 ---------- */
  function releaseOrderCapacity(releases) {
    if (!releases.length) return;
    var raw = storageGet(ORDER_KEY);
    if (!raw) return;
    var orders;
    try { orders = JSON.parse(raw); } catch (e) { return; }
    if (!Array.isArray(orders)) return;
    var changed = false;
    releases.forEach(function (release) {
      if (!release.orderNo || !(release.qty > 0)) return;
      var order = orders.filter(function (o) { return String(o.no) === String(release.orderNo); })[0];
      if (!order || !Array.isArray(order.specs)) return;
      // 订单级已有产品编码时，不同编码的同单号记录不能串量。
      if (release.code && order.code && String(order.code) !== String(release.code)) return;
      var candidates = order.specs.filter(function (s) {
        return String(s.spec || "无") === String(release.spec || "无");
      });
      if (release.code) {
        var coded = candidates.filter(function (s) { return !!s.code; });
        if (coded.length) {
          candidates = coded.filter(function (s) { return String(s.code) === String(release.code); });
        }
      }
      var spec = candidates[0];
      if (!spec) return;
      var before = num(spec.scheduled);
      spec.scheduled = Math.max(0, before - release.qty);
      if (spec.scheduled !== before) changed = true;
    });
    if (changed) {
      storageSet(ORDER_KEY, JSON.stringify(orders));
      try {
        root.dispatchEvent(new root.Event("schedule-orders-changed"));
      } catch (e) { /* 非浏览器环境无需通知 */ }
    }
  }

  function sameProductLine(line, code, spec) {
    if (String(line.spec || "无") !== String(spec || "无")) return false;
    // 旧数据可能没有编码；双方都有编码时必须同时匹配，避免同规格不同产品串量。
    return !code || !line.code || String(line.code) === String(code);
  }

  function clearBalance(balance, asOf) {
    var product = (balance.products || [])[0] || {};
    var amount = balance.left != null ? num(balance.left) : Math.max(0, num(balance.total) - num(balance.done));
    var leftToRelease = amount;
    var releases = [];
    var scheduleClears = [];
    var scheduleClearIndex = {};

    function addScheduleClear(source, take) {
      if (!source.scheduleNo) return;
      var key = JSON.stringify([source.scheduleNo, source.code || product.code || "", source.spec || product.spec || "无"]);
      if (!scheduleClearIndex[key]) {
        scheduleClearIndex[key] = {
          scheduleNo: source.scheduleNo,
          code: source.code || product.code || "",
          spec: source.spec || product.spec || "无",
          qty: 0
        };
        scheduleClears.push(scheduleClearIndex[key]);
      }
      scheduleClearIndex[key].qty += take;
    }

    (balance.sources || []).forEach(function (source) {
      if (!(leftToRelease > 0)) return;
      var available = Math.max(0, num(source.qty) - num(source.released));
      var take = Math.min(available, leftToRelease);
      if (!(take > 0)) return;
      source.released = num(source.released) + take;
      leftToRelease -= take;
      addScheduleClear(source, take);
      if (source.orderNo) {
        releases.push({
          orderNo: source.orderNo,
          code: source.code || product.code || "",
          spec: source.spec || product.spec || "无",
          qty: take
        });
      }
    });

    // 缺少来源分摊的旧结存只清除自身，不臆测应核减的原单或订单。
    balance.cleared = true;
    balance.status = "已清除";
    balance.clearedAt = nowText();
    balance.clearDate = asOf || todayStr();
    balance.clearedQty = amount;
    balance.left = 0;
    if (balance.products && balance.products[0]) balance.products[0].outstanding = 0;

    scheduleClears.forEach(function (clear) {
      var original = findHistory(clear.scheduleNo);
      if (!original) return;
      var take = clear.qty;
      original.left = Math.max(0, num(original.left) - take);
      var line = (original.products || []).filter(function (p) {
        return sameProductLine(p, clear.code, clear.spec);
      })[0];
      if (line) {
        var before = line.outstanding != null
          ? num(line.outstanding)
          : Math.max(0, num(line.total != null ? line.total : line.qty) - num(line.done));
        line.outstanding = Math.max(0, before - take);
        line.clearReleased = num(line.clearReleased) + take;
        if (!(line.outstanding > 0)) line.cleared = true;
      }
    });

    var touchedOriginals = uniq(scheduleClears.map(function (clear) { return clear.scheduleNo; }));
    touchedOriginals.forEach(function (scheduleNo) {
      var original = findHistory(scheduleNo);
      if (!original) return;
      if (Array.isArray(original.products) && original.products.length) {
        original.left = original.products.reduce(function (sum, p) {
          var outstanding = p.outstanding != null
            ? num(p.outstanding)
            : Math.max(0, num(p.total != null ? p.total : p.qty) - num(p.done));
          return sum + outstanding;
        }, 0);
      }
      if (!(original.left > 0)) {
        original.status = "已清除";
        original.cleared = true;
      }
    });

    if (!findHistory(balance.no)) data.history.push(balance);
    return releases;
  }

  function clearMany(nos, asOf) {
    var ids = uniq(nos || []);
    var count = 0;
    var clearedQty = 0;
    var releases = [];
    ids.forEach(function (no) {
      var balance = findActiveBalance(no);
      if (!balance) return;
      var amount = balance.left != null ? num(balance.left) : Math.max(0, num(balance.total) - num(balance.done));
      releases = releases.concat(clearBalance(balance, asOf));
      clearedQty += amount;
      count += 1;
    });
    if (!count) return { ok: false, count: 0, message: "请选择未清除的结存数据" };

    var merged = {};
    releases.forEach(function (r) {
      var key = JSON.stringify([r.orderNo, r.code || "", r.spec]);
      if (!merged[key]) merged[key] = { orderNo: r.orderNo, code: r.code || "", spec: r.spec, qty: 0 };
      merged[key].qty += r.qty;
    });
    var releaseList = Object.keys(merged).map(function (key) { return merged[key]; });
    releaseOrderCapacity(releaseList);
    data.balances = data.balances.filter(function (b) { return !b.cleared; });
    persist();
    return {
      ok: true,
      count: count,
      clearedQty: clearedQty,
      releasedOrderQty: releaseList.reduce(function (sum, r) { return sum + r.qty; }, 0),
      releases: releaseList
    };
  }

  // 旧名称保留为 clearMany 的别名，避免其他页面的既有调用立即失效。
  function rollOverMany(nos) { return clearMany(nos); }
  function rollOver(no) { return clearMany([no]); }

  /* ---------- 渲染辅助（兼容旧调用；新页面使用 WorkshopProductView） ---------- */
  var CHIP = {
    "待审核": "blue", "已审核": "green", "不通过": "red",
    "生产中": "orange", "未完成": "purple", "已完成": "green",
    "结存": "blue", "已清除": "gray", "滚存": "gray"
  };
  function chipColor(status) {
    if (root.UiStandard && root.UiStandard.tone) return root.UiStandard.tone(status);
    return CHIP[status] || "blue";
  }

  function cardHtml(it, opts) {
    opts = opts || {};
    var canCheck = !!it.balance && !it.cleared && num(it.left) > 0;
    var ck = '<input type="checkbox" class="ck"' +
      (opts.checked ? " checked" : "") + (canCheck ? "" : " disabled") + ">";
    var status = it.cleared ? "已清除" : it.balance ? "结存" : it.status;
    var roll = num(it.rolled) > 0 ? "<span>结存数：" + num(it.rolled) + "</span>" : "";
    return '<div class="card-item" data-card data-no="' + esc(it.no) + '">' + ck +
      '<div class="ci-head">' +
      '<span class="ci-no" data-edit="no" data-label="主标题">' + esc(it.no) + "</span>" +
      '<span class="chip ' + chipColor(status) + '" data-edit="badge" data-label="角标">' + esc(status) + "</span></div>" +
      '<div class="ci-row">' +
      '<span data-edit="date" data-label="排产日期" data-prefix="排产日期：">排产日期：' + esc(it.date) + "</span>" +
      '<span data-edit="person" data-label="排产人员" data-prefix="排产人员：">排产人员：' + esc(it.person) + "</span></div>" +
      '<div class="ci-row">' +
      '<span data-edit="total" data-label="排产数" data-prefix="排产数：">排产数：' + esc(it.total) + "</span>" +
      '<span class="blue" data-edit="done" data-label="已完成" data-prefix="已完成：">已完成：' + esc(it.done) + "</span>" +
      '<span data-edit="left" data-label="未完成" data-prefix="未完成：">未完成：' + esc(it.left) + "</span>" + roll +
      "</div></div>";
  }

  var api = {
    KEY: KEY,
    ORDER_KEY: ORDER_KEY,
    DATA_VERSION: DATA_VERSION,
    reset: function () { data = seed(); persist(); return data; },
    load: load,
    today: function () { return data.today; },
    todayItems: function (asOf) {
      asOf = asOf || todayStr();
      var originals = data.today.filter(function (it) { return !it.date || String(it.date) === asOf; });
      return originals.concat(data.balances.filter(function (b) { return !b.cleared; }));
    },
    history: function () { return data.history; },
    balances: function () { return data.balances.filter(function (b) { return !b.cleared; }); },
    find: find,
    findToday: find,
    findHistory: findHistory,
    audit: audit,
    cancelAudit: cancelAudit,
    adjustOperations: adjustOperations,
    settlePastDue: settlePastDue,
    migrateLegacy: migrateLegacy,
    generateBalances: generateBalances,
    importWorkbenchRecord: importWorkbenchRecord,
    clearMany: clearMany,
    clearBalance: clearBalance,
    rollOver: rollOver,
    rollOverMany: rollOverMany,
    save: persist,
    reload: function () {
      load();
      migrateLegacy();
      return data;
    },
    chipColor: chipColor,
    cardHtml: cardHtml,
    todayStr: todayStr,
    esc: esc
  };

  load();
  root.WsSchedule = api;
})(typeof window !== "undefined" ? window : globalThis);
