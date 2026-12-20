/* 排产工作台内核（无 Axure / 无框架依赖）
 * 两个独立场景共用本内核，但各自拥有独立入口与配置：
 *   - 添加委外任务：outsource-workbench.js → window.OutsourceWorkbench（工序派发页）
 *   - 添加排产：本文件 → window.ScheduleWorkbench（车间排产页）
 */
(function () {
  "use strict";

  var VERSION = "1.0.0";
  var SCRIPT_BASE = (document.currentScript && document.currentScript.src) ||
    new URL("schedule-workbench.js", location.href).href;
  var ORDER_KEY = "schedule_workbench_orders_v1";
  var RECORD_KEY = "schedule_workbench_records_v1";
  var root = null;
  var doc = document;
  var win = window;
  var options = {};
  var toastTimer = null;
  var confirmedRecord = null;

  /* 场景配置：两个页面从这里分别取标题、日期口径和车间口径。
     后续单独修改某一页面时，只调整对应条目，不要影响另一场景。 */
  var SCENARIOS = {
    schedule: {
      id: "schedule",
      source: "车间排产",
      title: "添加排产",
      subtitle: "SCHEDULING WORKBENCH",
      subTitle: "新增车间排产",
      successTitle: "新增车间排产成功",
      successHint: "确认后可在车间排产列表中继续审核和派发。",
      dateLabel: "排产日期",
      workshopLabel: "派发车间",
      workshopMode: "workshop",
      dateLocked: false,
      listName: "车间排产列表",
      partyLabel: "客户",
      partyField: "customer",
      showSpecFilter: false,
      dateRangePicker: false
    },
    outsource: {
      id: "outsource",
      source: "工序派发",
      title: "添加委外任务",
      subtitle: "OUTSOURCING WORKBENCH",
      subTitle: "新增委外任务",
      successTitle: "新增委外任务成功",
      successHint: "确认后可在工序派发列表中继续审核和派发。",
      dateLabel: "派发日期",
      workshopLabel: "执行车间",
      workshopMode: "group",
      dateLocked: false,
      listName: "工序派发列表",
      partyLabel: "加工商",
      partyField: "processor",
      showSpecFilter: true,
      dateRangePicker: true
    }
  };

  var scenario = SCENARIOS.schedule;

  var WORKSHOP_OPTIONS = ["打砂车间", "喷砂车间", "执模车间", "字印车间", "蜡件车间", "镶嵌车间", "编绳车间"];

  function workshopName(value) {
    var name = String(value || "").trim();
    if (!name || /^未指派/.test(name)) return "";
    name = name.replace(/[一二三四五六七八九十百\d]+组$/, "").replace(/组$/, "");
    if (!name) return "";
    return /车间$/.test(name) ? name : name + "车间";
  }

  function isWorkshopSchedule() {
    return scenario.workshopMode === "workshop";
  }

  function workshopFieldLabel() {
    return scenario.workshopLabel;
  }

  var PROCESS_TEMPLATE = [
    { name: "硬金打砂", workshop: "打砂一组" },
    { name: "喷砂", workshop: "喷砂组" },
    { name: "硬压", workshop: "执模三组" },
    { name: "字印", workshop: "字印组" }
  ];

  var PROCESS_WORKSHOP = {
    "硬金打砂": "打砂车间",
    "喷砂": "打砂车间",
    "硬压": "执模车间",
    "字印": "字印车间",
    "编绳": "编绳车间"
  };

  function workshopOptionsHtml(op, includeRope) {
    var workshop = isWorkshopSchedule() ? workshopName(op.workshop) : op.workshop;
    var options = isWorkshopSchedule()
      ? WORKSHOP_OPTIONS.slice(0, includeRope ? WORKSHOP_OPTIONS.length : 6)
      : (includeRope
        ? ["打砂一组", "喷砂组", "执模三组", "字印组", "蜡件组", "镶嵌组", "编绳组"]
        : ["打砂一组", "喷砂组", "执模三组", "字印组", "蜡件组", "镶嵌组"]);
    if (workshop && options.indexOf(workshop) < 0) options = options.concat(workshop);
    return options.map(function (w) {
      return '<option ' + (w === workshop ? "selected" : "") + ">" + esc(w) + "</option>";
    }).join("");
  }

  var MATERIAL_TEMPLATE = [
    { name: "紫色编绳", code: "PJ3040003", gold: 3, process: "编绳", workshop: "编绳车间", workshopGroup: "编绳组" },
    { name: "叶子（有珐琅）", code: "270197", gold: 0, process: "珐琅", workshop: "镶嵌车间", workshopGroup: "镶嵌组" },
    { name: "叶子（无珐琅）", code: "270197", gold: 3, process: "执模", workshop: "执模车间", workshopGroup: "执模三组" },
    { name: "叶子（蜡件）", code: "270197", gold: 4, process: "蜡件", workshop: "蜡件车间", workshopGroup: "蜡件组" },
    { name: "礼品（有珐琅）", code: "270197", gold: 0, process: "珐琅", workshop: "镶嵌车间", workshopGroup: "镶嵌组" },
    { name: "礼品（无珐琅）", code: "270197", gold: 0, process: "执模", workshop: "执模车间", workshopGroup: "执模三组" },
    { name: "礼品（蜡件）", code: "270197", gold: 0, process: "蜡件", workshop: "蜡件车间", workshopGroup: "蜡件组" },
    { name: "270197米妮（有珐琅）", code: "270197", gold: 0, process: "珐琅", workshop: "镶嵌车间", workshopGroup: "镶嵌组" },
    { name: "270197米妮（无珐琅）", code: "270197", gold: 0, process: "执模", workshop: "执模车间", workshopGroup: "执模三组" },
    { name: "270197米妮（蜡件）", code: "270197", gold: 0, process: "蜡件", workshop: "蜡件车间", workshopGroup: "蜡件组" }
  ];
  var OP_STOCK_TEMPLATE = [100, 50, 80, 120];

  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function today() {
    if (win.WsSchedule && typeof win.WsSchedule.todayStr === "function") return win.WsSchedule.todayStr();
    if (typeof win.__WS_SERVER_DATE__ === "string" && /^\d{4}-\d{2}-\d{2}$/.test(win.__WS_SERVER_DATE__)) {
      return win.__WS_SERVER_DATE__;
    }
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function nowText() {
    var d = new Date();
    return today() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  function uid(prefix) {
    var d = new Date();
    return prefix + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
      pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + pad(d.getMilliseconds()).slice(0, 2);
  }
  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  function sum(list, fn) { return list.reduce(function (a, x) { return a + num(fn(x)); }, 0); }
  function uniq(list) { return Array.from(new Set(list)); }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function attr(v) { return esc(v); }

  function icon(name) {
    var paths = {
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
      refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.7"/><path d="M20 4v7h-7"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
      trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      check: '<path d="m5 12 4 4L19 6"/>',
      grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
      boxes: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
      arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
    };
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (paths[name] || paths.grid) + "</svg>";
  }

  function goldIcon() {
    return '<svg viewBox="0 0 48 48" aria-hidden="true">' +
      '<path d="M8 31h15l-3.5 10H4.5L8 31Z" fill="#F2B33D"/>' +
      '<path d="M28 31h15l3.5 10H24.5L28 31Z" fill="#EAA127"/>' +
      '<path d="M18 12h14l4 11H14l4-11Z" fill="#F7C65B"/>' +
      '<path d="M18 12h14l1.4 4H16.6L18 12Z" fill="#FFD985"/>' +
      '</svg>';
  }

  /* 委外场景的对方单位是加工商，订单本身仍保留来源客户。 */
  var PROCESSORS = [
    "深圳市一佳珠宝有限公司",
    "深圳市金宝盈珠宝首饰有限公司",
    "深圳市盛世珠宝有限公司",
    "深圳市恒美珠宝首饰有限公司",
    "深圳市鹏世珠宝有限公司",
    "大福珠宝（深圳）有限公司"
  ];

  function seedOrders() {
    function order(no, customer, due, risk, product, specs, processor) {
      return {
        no: no, customer: customer, processor: processor || "", due: due, risk: risk || "",
        category: "手链", productName: product || "光沙电铸鎏彩紫绳手链", code: "120071",
        specs: specs.map(function (s) {
          return { spec: s[0], qty: s[1], scheduled: s[2] || 0 };
        })
      };
    }
    var list = [
      order("8888888800001", "周大福珠宝集团有限公司", "2026-11-25", "overdue", null, [["12*8", 20]], PROCESSORS[0]),
      order("8888888800002", "周大福珠宝集团有限公司", "2026-11-16", "overdue", null, [["11*8", 100]], PROCESSORS[0]),
      order("8888888800003", "周大福珠宝集团有限公司", "2026-11-16", "", null, [["10*8", 50], ["9*8", 150], ["8*8", 300]], PROCESSORS[1]),
      order("8888888800004", "周大福珠宝集团有限公司", "2026-11-16", "", null, [["10*8", 200]], PROCESSORS[1]),
      order("8888888800005", "英皇钟表珠宝", "2026-11-18", "", null, [["12*8", 80]], PROCESSORS[2]),
      order("8888888800006", "英皇钟表珠宝", "2026-11-20", "", null, [["11*8", 120]], PROCESSORS[2]),
      order("8888888800007", "英皇钟表珠宝", "2026-11-22", "", null, [["10*8", 60]], PROCESSORS[3]),
      order("8888888800008", "老凤祥珠宝", "2026-11-26", "", "光沙电铸鎏彩迪士尼米妮紫绳手链", [["9*8", 150]], PROCESSORS[4]),
      order("8888888800009", "老凤祥珠宝", "2026-11-27", "", "光沙电铸鎏彩迪士尼米妮紫绳手链", [["8*8", 90]], PROCESSORS[5]),
      order("8888888800010", "周大福珠宝集团有限公司", "2026-11-15", "urgent", null, [["12*8", 40]], PROCESSORS[3])
    ];
    var requirements = ["表面光面，无砂眼", "电镀均匀，无划痕", "抛光后全检"];
    var hallmarks = ["Au750", "Au999", "Au750 足金"];
    var prices = ["512.00 元/克", "509.50 元/克", "515.80 元/克"];
    var weights = [[1.15, 1.35], [1.20, 1.40], [1.25, 1.45], [1.30, 1.50]];
    var crafts = ["光沙电铸", "电铸鎏彩", "CNC 精雕", "手工抛光"];
    list.forEach(function (o, i) {
      o.requirement = requirements[i % requirements.length];
      o.hallmark = hallmarks[i % hallmarks.length];
      o.remark = i % 4 === 0 ? "加急，先行安排" : "—";
      o.coopMode = i % 2 === 0 ? "包工包料" : "包工不包料";
      o.lockGoldPrice = prices[i % prices.length];
      o.weightFrom = weights[i % weights.length][0];
      o.weightTo = weights[i % weights.length][1];
      o.avgWeight = Number(((o.weightFrom + o.weightTo) / 2).toFixed(2));
      o.fineness = String(o.hallmark).split(" ")[0];
      o.craft = crafts[i % crafts.length];
      o.orderNo = "DD" + o.no.slice(-6) + "01";
      o.deliveryDate = o.due;
      o.specs.forEach(function (s) { s.pieces = s.qty; });
    });
    return list;
  }

  var state = {
    view: "order",
    risk: "all",
    query: { name: "", code: "", no: "", spec: "", from: "", to: "", category: "", party: "" },
    orders: [],
    selectedByView: { order: {}, product: {}, customer: {} },
    analysisCleared: false,
    collapsed: {},
    picker: null,
    pickerGroup: null,
    scheduleDate: today(),
    draft: null,
    bomCollapsed: {}
  };

  function loadOrders() {
    var list = null;
    try {
      var raw = win.localStorage.getItem(ORDER_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) list = parsed;
      }
    } catch (e) { /* 存储不可用时使用内存示例 */ }
    if (!list) list = seedOrders();
    /* 旧缓存没有加工商字段时补一个稳定的演示加工商，保证委外口径可用。 */
    list.forEach(function (o, i) {
      if (!o.processor) o.processor = PROCESSORS[i % PROCESSORS.length];
      if (!o.requirement) o.requirement = "表面光面，无砂眼";
      if (!o.hallmark) o.hallmark = "Au750";
      if (!o.remark) o.remark = "—";
      if (!o.coopMode) o.coopMode = "包工包料";
      if (!o.lockGoldPrice) o.lockGoldPrice = "512.00 元/克";
      if (o.weightFrom == null) o.weightFrom = [[1.15, 1.35], [1.20, 1.40], [1.25, 1.45], [1.30, 1.50]][i % 4][0];
      if (o.weightTo == null) o.weightTo = [[1.15, 1.35], [1.20, 1.40], [1.25, 1.45], [1.30, 1.50]][i % 4][1];
      if (o.avgWeight == null) o.avgWeight = Number(((o.weightFrom + o.weightTo) / 2).toFixed(2));
      if (!o.fineness) o.fineness = String(o.hallmark).split(" ")[0];
      if (!o.craft) o.craft = ["光沙电铸", "电铸鎏彩", "CNC 精雕", "手工抛光"][i % 4];
      if (!o.orderNo) o.orderNo = "DD" + o.no.slice(-6) + "01";
      if (!o.deliveryDate) o.deliveryDate = o.due;
      (o.specs || []).forEach(function (s) { if (s.pieces == null) s.pieces = s.qty; });
    });
    return list;
  }
  function persistOrders() {
    try { win.localStorage.setItem(ORDER_KEY, JSON.stringify(state.orders)); } catch (e) {}
  }
  state.orders = loadOrders();

  /* 按订单 / 按产品 / 按客户三个列表各自记录勾选状态。 */
  function selectionMap() {
    if (!state.selectedByView[state.view]) state.selectedByView[state.view] = {};
    return state.selectedByView[state.view];
  }
  function selectedFor(no) { return !!selectionMap()[no]; }
  function clearOrderSelections(no) {
    Object.keys(state.selectedByView).forEach(function (key) { delete state.selectedByView[key][no]; });
  }
  /* 默认选中原稿中的前四笔：20 + 100 + 500 + 200 = 820 件 */
  if (!win.localStorage.getItem(ORDER_KEY)) {
    ["8888888800001", "8888888800002", "8888888800003", "8888888800004"].forEach(function (no) {
      state.selectedByView.order[no] = true;
    });
  }

  function orderQty(o) { return sum(o.specs, function (s) { return s.qty; }); }
  function orderScheduled(o) { return sum(o.specs, function (s) { return s.scheduled; }); }
  function orderPending(o) { return Math.max(0, orderQty(o) - orderScheduled(o)); }
  /* 当前场景的对方单位：委外=加工商，内部排产=客户。 */
  function partyOf(o) {
    return scenario.partyField === "processor" ? (o.processor || o.customer) : o.customer;
  }
  /* 委外场景使用“派发”表述，车间排产保持“排产”。 */
  function verb() { return scenario.partyField === "processor" ? "派发" : "排产"; }
  function selectedOrders() { return state.orders.filter(function (o) { return selectedFor(o.no) && orderPending(o) > 0; }); }
  function selectedQty() { return sum(selectedOrders(), orderPending); }

  function filteredOrders() {
    var q = state.query;
    return state.orders.filter(function (o) {
      if (orderPending(o) <= 0) return false;
      if (state.risk !== "all" && o.risk !== state.risk) return false;
      if (q.name && o.productName.toLowerCase().indexOf(q.name.toLowerCase()) < 0) return false;
      if (q.code && String(o.code).toLowerCase().indexOf(q.code.toLowerCase()) < 0) return false;
      if (q.no && o.no.indexOf(q.no) < 0) return false;
      if (q.spec && !o.specs.some(function (s) { return String(s.spec).toLowerCase().indexOf(q.spec.toLowerCase()) >= 0; })) return false;
      if (q.category && o.category !== q.category) return false;
      if (q.party && !(o.specs || []).some(function (s) { return s.qty - num(s.scheduled) > 0 && rowParty(o, s) === q.party; })) return false;
      if (q.from && o.due < q.from) return false;
      if (q.to && o.due > q.to) return false;
      return true;
    });
  }

  function riskHtml(o) {
    if (o.risk === "overdue") return '<span class="sw-risk overdue">逾期 2 天</span>';
    if (o.risk === "urgent") return '<span class="sw-risk urgent">48 小时内到期</span>';
    return "";
  }

  function orderSubHtml(text) {
    var match = String(text || "").match(/^(产品编码：)([\s\S]*)$/);
    return match ? esc(match[1]) + "<b>" + esc(match[2]) + "</b>" : esc(text);
  }

  function orderCard(o) {
    var on = selectedFor(o.no);
    var specs = o.specs.filter(function (s) { return s.qty - num(s.scheduled) > 0; });
    var visibleSpecs = specs.slice(0, 3);
    var more = specs.length > 3 ? '<span class="sw-spec">+' + (specs.length - 3) + "</span>" : "";
    return '<article class="sw-order' + (on ? " selected" : "") + '" data-group-ids="' + attr(o.no) + '" tabindex="0" role="checkbox" aria-checked="' + on + '">' +
      '<div class="sw-order-top"><span class="sw-order-no">系统单号：' + esc(o.no) + '</span>' +
      '<input type="checkbox" ' + (on ? "checked" : "") + ' aria-label="选择订单 ' + attr(o.no) + '"></div>' +
      '<div class="sw-order-main"><span class="sw-thumb">' + goldIcon() + '</span><div class="sw-order-info">' +
      '<div class="sw-order-name" title="' + attr(o.productName) + '">' + esc(o.productName) + '</div>' +
      '<div class="sw-order-code">' + orderSubHtml("产品编码：" + o.code) + '</div>' +
      '<div class="sw-spec-line">' + visibleSpecs.map(function (s) {
        return '<span class="sw-spec">' + esc(s.spec) + "</span>";
      }).join("") + more + '<span class="sw-qty">' + num(orderPending(o)) + ' 件</span></div>' +
      '</div></div>' +
      '<div class="sw-order-foot"><span>交期 ' + esc(o.due) + '</span>' + riskHtml(o) +
      '<span class="sw-total">合计 ' + num(orderQty(o)) + ' 件</span></div></article>';
  }

  /* 当前视图（按订单/按产品/按客户）下的卡片列表：每张卡对应一组订单号。 */
  function cardGroups(orders) {
    if (state.view === "order") {
      return orders.filter(function (o) { return orderPending(o) > 0; }).map(function (o) { return { ids: [o.no] }; });
    }
    var groups = {};
    var list = [];
    orders.forEach(function (o) {
      var keys = state.view === "product"
        ? uniq(o.specs.filter(function (s) { return s.qty - num(s.scheduled) > 0; }).map(function (s) { return s.spec; }))
          .map(function (spec) { return o.code + "|" + o.productName + "|" + spec; })
        : [partyOf(o)];
      keys.forEach(function (key) {
        if (!groups[key]) { groups[key] = { ids: [] }; list.push(groups[key]); }
        if (groups[key].ids.indexOf(o.no) < 0) groups[key].ids.push(o.no);
      });
    });
    return list;
  }

  function groupedCards(orders) {
    var groups = {};
    var list = [];
    orders.forEach(function (o) {
      var keys = state.view === "product"
        ? uniq(o.specs.filter(function (s) { return s.qty - num(s.scheduled) > 0; }).map(function (s) { return s.spec; }))
          .map(function (spec) { return o.code + "|" + o.productName + "|" + spec; })
        : [partyOf(o)];
      keys.forEach(function (key) {
        if (!groups[key]) {
          groups[key] = { key: key, ids: [], orders: [], qty: 0, due: o.due, name: partyOf(o), code: "", spec: "" };
          list.push(groups[key]);
        }
        var g = groups[key];
        if (g.ids.indexOf(o.no) < 0) g.ids.push(o.no);
        if (g.orders.indexOf(o) < 0) g.orders.push(o);
        if (state.view === "product") {
          var parts = key.split("|");
          g.code = parts[0]; g.name = parts[1]; g.spec = parts[2];
          var specRow = o.specs.filter(function (s) { return s.spec === g.spec; })[0];
          g.qty += specRow ? Math.max(0, num(specRow.qty) - num(specRow.scheduled)) : 0;
        } else {
          g.qty += orderPending(o);
        }
        if (o.due < g.due) g.due = o.due;
      });
    });

    return list.map(function (g) {
      var on = g.ids.length > 0 && g.ids.every(function (no) { return selectedFor(no); });
      var title = state.view === "customer" ? g.name : g.name;
      var sub = state.view === "customer"
        ? g.ids.length + " 笔订单 · 最早交期 " + g.due
        : "产品编码：" + g.code;
      return '<article class="sw-order' + (on ? " selected" : "") + '" data-group-ids="' + attr(g.ids.join(",")) + '" tabindex="0" role="checkbox" aria-checked="' + on + '">' +
        '<div class="sw-order-top"><span class="sw-order-no">' + (state.view === "customer" ? esc(scenario.partyLabel) + "汇总" : "产品汇总") + '</span>' +
        '<input type="checkbox" ' + (on ? "checked" : "") + ' aria-label="选择分组"></div>' +
        '<div class="sw-order-main"><span class="sw-thumb">' + goldIcon() + '</span><div class="sw-order-info">' +
        '<div class="sw-order-name" title="' + attr(title) + '">' + esc(title) + '</div>' +
        '<div class="sw-order-code">' + orderSubHtml(sub) + '</div>' +
        '<div class="sw-spec-line">' + (g.spec ? '<span class="sw-spec">' + esc(g.spec) + "</span>" : '<span class="sw-spec">' + g.ids.length + ' 笔订单</span>') +
        '<span class="sw-qty">' + g.qty + ' 件</span></div></div></div>' +
        '<div class="sw-order-foot"><span>最早交期 ' + esc(g.due) + '</span><span class="sw-total">' + g.ids.length + ' 笔订单</span></div></article>';
    }).join("");
  }

  /* 委外场景可按行更换加工商，因此分析明细以行为单位归属加工商。 */
  function rowParty(o, s) {
    return scenario.partyField === "processor"
      ? (s.processor || o.processor || o.customer)
      : o.customer;
  }
  function rowKeyOf(o, s) { return o.no + "|" + o.code + "|" + s.spec; }
  function findRow(key) {
    var parts = String(key).split("|");
    var order = state.orders.filter(function (o) { return o.no === parts[0]; })[0];
    if (!order) return null;
    var spec = (order.specs || []).filter(function (s) { return s.spec === parts[2]; })[0];
    return spec ? { o: order, s: spec } : null;
  }
  function analysisRowList(orders) {
    var rows = [];
    orders.forEach(function (o) {
      (o.specs || []).forEach(function (s) {
        var pending = Math.max(0, s.qty - num(s.scheduled));
        if (pending <= 0) return;
        var readPending = s.readPending == null ? pending : Math.max(0, Math.min(pending, num(s.readPending)));
        rows.push({ o: o, s: s, party: rowParty(o, s), pending: pending, pendingDisplay: readPending });
      });
    });
    return rows;
  }
  /* 委外明细的行内录入：生产要求、派发数都挂在当前规格行上。 */
  function updateRowField(key, field, value) {
    var hit = findRow(key);
    if (!hit) return;
    if (field === "dispatchQty") {
      var pending = Math.max(0, num(hit.s.qty) - num(hit.s.scheduled));
      hit.s.dispatchQty = Math.max(0, Math.min(pending, num(value)));
    } else {
      hit.s[field] = String(value == null ? "" : value);
    }
    persistOrders();
  }
  function analysisRowHtml(r, index, showOps) {
    var key = rowKeyOf(r.o, r.s);
    return "<tr>" +
      '<td class="sw-no-cell">' + index + "</td>" +
      '<td><div class="sw-product-cell"><span class="sw-mini-thumb">' + goldIcon() + "</span><span>" + esc(r.o.productName) + "</span></div></td>" +
      "<td>" + esc(r.o.code) + "</td>" +
      '<td><span class="sw-spec">' + esc(r.s.spec) + "</span></td>" +
      '<td class="sw-num">' + num(r.s.qty) + '</td><td class="sw-num">' + num(r.s.scheduled) + '</td><td class="sw-num sw-blue">' + r.pendingDisplay + "</td>" +
      (showOps ? '<td class="sw-num"><input class="sw-cell-input sw-dispatch-input" type="number" min="0" max="' + r.pending + '" step="1" data-row-dispatch="' + attr(key) + '" value="' + Math.max(0, Math.min(r.pending, num(r.s.dispatchQty == null ? r.pending : r.s.dispatchQty))) + '" aria-label="派发数"></td>' +
        '<td><input class="sw-cell-input sw-date-input" type="date" data-row-eta="' + attr(key) + '" value="' + attr(r.s.etaDate || "") + '" aria-label="预计到货日期"></td>' +
        '<td><input class="sw-cell-input" data-row-requirement="' + attr(key) + '" value="' + attr(r.s.requirement == null ? (r.o.requirement || "") : r.s.requirement) + '" aria-label="生产要求"></td>' +
        "<td>" + esc(r.o.hallmark || "—") + "</td>" +
        "<td>" + esc(r.o.remark || "—") + "</td>" +
        "<td>" + esc(r.o.coopMode || "—") + "</td>" +
        '<td class="sw-num">' + esc(r.o.lockGoldPrice || "—") + "</td>" : "") +
      (showOps ? '<td class="sw-row-ops">' +
        '<button type="button" class="sw-row-op" data-action="read-row" data-row-key="' + attr(key) + '">读取</button>' +
        '<button type="button" class="sw-row-op" data-action="remove-row" data-row-key="' + attr(key) + '">删除</button>' +
        '<button type="button" class="sw-row-op" data-action="swap-row" data-row-key="' + attr(key) + '">更换</button>' +
      "</td>" : "") +
      "</tr>";
  }

  function analysisHtml(orders) {
    if (state.analysisCleared) {
      return '<div class="sw-empty"><div class="sw-empty-icon">' + icon("boxes") + "</div><div>已清空" + verb() + "分析</div>" +
        '<div style="margin-top:6px;font-size:12px">重新勾选左侧待' + verb() + "订单后恢复</div></div>";
    }
    if (!orders.length) {
      return '<div class="sw-empty"><div class="sw-empty-icon">' + icon("boxes") + "</div><div>请先勾选左侧待" + verb() + "订单</div>" +
        '<div style="margin-top:6px;font-size:12px">勾选后实时汇总当前所选订单的' + verb() + "分析</div></div>";
    }
    var rows = analysisRowList(orders);
    var showOps = scenario.partyField === "processor";
    var groups = {};
    var names = [];
    rows.forEach(function (r) {
      if (!groups[r.party]) { groups[r.party] = []; names.push(r.party); }
      groups[r.party].push(r);
    });
    if (!names.length) {
      return '<div class="sw-empty"><div class="sw-empty-icon">' + icon("boxes") + "</div><div>没有符合条件的待" + verb() + "订单</div>" +
        '<div style="margin-top:6px;font-size:12px">请调整查询条件或重置筛选</div></div>';
    }
    return names.map(function (name) {
      var list = groups[name];
      var orderCount = uniq(list.map(function (r) { return r.o.no; })).length;
      var qty = sum(list, function (r) { return r.pendingDisplay; });
      var specs = uniq(list.map(function (r) { return r.s.spec; })).length;
      var products = uniq(list.map(function (r) { return r.o.code; })).length;
      var dueList = list.map(function (r) { return r.o.due; }).sort();
      var collapsed = state.collapsed[name];
      return '<section class="sw-group"><div class="sw-group-head">' +
        '<button type="button" class="sw-collapse" data-action="toggle-group" data-customer="' + attr(name) + '" aria-label="展开或收起">' + (collapsed ? "+" : "−") + "</button>" +
        '<div class="sw-group-title"><h3>' + esc(name) +
        (showOps ? '<button type="button" class="sw-group-swap" data-action="swap-group" data-group="' + attr(name) + '">更换</button>' : "") +
        "</h3><p>交期 " + esc(dueList[0]) + " 至 " + esc(dueList[dueList.length - 1]) + "</p></div>" +
        '<span class="sw-group-count">' + orderCount + " 笔 / " + qty + " 件</span></div>" +
        (collapsed ? "" : '<div class="sw-table-wrap"><table class="sw-table' + (showOps ? " has-ops" : "") + '"><thead><tr>' +
          "<th>序号</th><th>产品名称</th><th>产品编码</th><th>规格</th>" +
          '<th class="sw-num">订单数(件)</th><th class="sw-num">已' + verb() + '(件)</th><th class="sw-num">待' + verb() + "(件)</th>" +
          (showOps ? "<th>派发数(件)</th><th>预计到货日期</th><th>生产要求</th><th>字印内容</th><th>备注</th><th>合作方式</th><th>锁金价</th><th>操作</th>" : "") +
          "</tr></thead><tbody>" + list.map(function (r, i) { return analysisRowHtml(r, i + 1, showOps); }).join("") + "</tbody></table></div>" +
          '<div class="sw-group-foot"><span>订单数 <b>' + orderCount + "</b> 笔</span><span>产品数 <b>" + products + "</b> 种</span>" +
          '<span>规格数 <b>' + specs + "</b> 种</span><span>明细 <b>" + list.length + "</b> 行</span></div>") +
        "</section>";
    }).join("");
  }

  /* 工序生产单：只展示当前选中加工商的一张只读明细，不再包含派发操作。 */
  function productionRowList(orders, party) {
    return analysisRowList(orders).filter(function (r) { return r.party === party; });
  }

  function productionGold(r) {
    var avg = num(r.s.avgWeight == null ? r.o.avgWeight : r.s.avgWeight);
    return avg * num(r.s.qty);
  }

  function productionImageHtml(r) {
    if (r.o.image) {
      return '<span class="po-thumb"><img src="' + esc(r.o.image) + '" alt="' + esc(r.o.productName || "") + '产品图片" loading="lazy"></span>';
    }
    return '<span class="po-thumb po-thumb-missing" data-image-label="暂无图片" title="暂无产品图片">暂无图片</span>';
  }

  function productionRowHtml(r, index) {
    var qty = num(r.s.qty);
    var avg = num(r.s.avgWeight == null ? r.o.avgWeight : r.s.avgWeight);
    return "<tr>" +
      '<td class="sw-no-cell">' + index + "</td>" +
      '<td><div class="sw-product-cell"><span class="sw-mini-thumb">' + goldIcon() + "</span><span>" + esc(r.o.productName) + "</span></div></td>" +
      "<td>" + esc(r.o.code) + "</td>" +
      '<td class="po-image-cell">' + productionImageHtml(r) + "</td>" +
      '<td><span class="sw-spec">' + esc(r.s.spec) + "</span></td>" +
      '<td class="sw-num">' + qty + "</td>" +
      "<td>" + num(r.o.weightFrom).toFixed(2) + " - " + num(r.o.weightTo).toFixed(2) + " g</td>" +
      '<td class="sw-num">' + avg.toFixed(2) + " g</td>" +
      "<td>" + esc(r.o.fineness || r.o.hallmark || "—") + "</td>" +
      '<td class="sw-num">' + productionGold(r).toFixed(2) + "</td>" +
      "<td>" + esc(r.o.craft || "—") + "</td>" +
      "<td>" + esc(r.o.orderNo || "—") + "</td>" +
      "<td>" + esc(r.o.deliveryDate || r.o.due || "—") + "</td>" +
      "<td>" + esc(r.s.requirement == null ? (r.o.requirement || "—") : r.s.requirement) + "</td>" +
      "<td>" + esc(r.o.hallmark || "—") + "</td>" +
      "<td>" + esc(r.o.remark || "—") + "</td>" +
      "<td>" + esc(r.o.coopMode || "—") + "</td>" +
      "</tr>";
  }

  function productionOrderHtml(orders, party, maker) {
    var list = productionRowList(orders, party);
    if (!list.length) {
      return '<div class="sw-empty"><div class="sw-empty-icon">' + icon("boxes") + "</div><div>该加工商暂无生产单明细</div></div>";
    }
    var qty = sum(list, function (r) { return r.s.qty; });
    var gold = list.reduce(function (a, r) { return a + productionGold(r); }, 0);
    var meta = '<div class="po-meta">' +
      "<span>加工商：<b>" + esc(party || "—") + "</b></span>" +
      "<span>合计(件)：<b>" + qty + "</b></span>" +
      "<span>共预计用金(克)：<b>" + gold.toFixed(2) + "</b></span>" +
      "<span>制单人：<b>" + esc(maker || "—") + "</b></span>" +
      "<span>制单日：<b>" + today() + "</b></span></div>";
    var head = "<tr><th>序号</th><th>产品名称</th><th>产品编码</th><th>产品图片</th><th>规格</th>" +
      '<th class="sw-num">订单数(件)</th><th>克重范围</th><th class="sw-num">均重</th><th>成色标准</th>' +
      '<th class="sw-num">预计用金(克)</th><th>产品工艺</th><th>订单号</th><th>交货日期</th>' +
      "<th>生产要求</th><th>字印内容</th><th>备注</th><th>合作方式</th></tr>";
    return meta + '<div class="sw-table-wrap"><table class="sw-table po-table"><thead>' + head + "</thead><tbody>" +
      list.map(function (r, i) { return productionRowHtml(r, i + 1); }).join("") + "</tbody></table></div>";
  }

  /* 委外加工商下拉与分析“更换”弹窗共用同一份候选。 */
  function partyOptions() {
    var fromOrders = (state.orders || []).map(function (o) {
      return scenario.partyField === "processor" ? (o.processor || "") : (o.customer || "");
    });
    var extra = scenario.partyField === "processor" ? PROCESSORS : [];
    return uniq(fromOrders.concat(extra)).filter(function (p) { return p; }).sort();
  }

  function removeRow(key) {
    var hit = findRow(key);
    if (!hit) { toast("该行任务已不存在", true); return; }
    var order = hit.o;
    order.specs = (order.specs || []).filter(function (s) { return s !== hit.s; });
    if (!order.specs.length) {
      state.orders = state.orders.filter(function (o) { return o !== order; });
    }
    if (!orderPending(order)) clearOrderSelections(order.no);
    persistOrders();
    renderFull();
    toast("已删除该行任务");
  }

  function renderPicker() {
    if (!root) return;
    var old = root.querySelector('[data-role="picker-mask"]');
    if (old) old.parentNode.removeChild(old);
    if (!state.picker && !state.pickerGroup) return;
    var current = "";
    var subtitle = "";
    if (state.pickerGroup) {
      var groupRows = analysisRowList(filteredOrders()).filter(function (r) { return r.party === state.pickerGroup; });
      if (!groupRows.length) { state.pickerGroup = null; return; }
      current = state.pickerGroup;
      subtitle = "整表 " + groupRows.length + " 行任务将一起更换";
    } else {
      var hit = findRow(state.picker);
      if (!hit) { state.picker = null; return; }
      current = rowParty(hit.o, hit.s);
      subtitle = hit.o.productName + " · 规格 " + hit.s.spec + " · " + hit.o.no;
    }
    var mask = doc.createElement("div");
    mask.className = "sw-picker-mask";
    mask.setAttribute("data-role", "picker-mask");
    mask.innerHTML = '<div class="sw-picker" role="dialog" aria-modal="true" aria-label="更换加工商">' +
      '<div class="sw-picker-head"><h3>更换加工商</h3>' +
      '<button type="button" class="sw-picker-close" data-action="close-picker" aria-label="关闭">×</button></div>' +
      '<p class="sw-picker-tip">当前加工商：' + esc(current) + "</p>" +
      '<p class="sw-picker-sub">' + esc(subtitle) + "</p>" +
      '<div class="sw-picker-list">' + partyOptions().map(function (p) {
        return '<button type="button" class="sw-picker-item' + (p === current ? " on" : "") + '" data-action="pick-party" data-party="' + attr(p) + '">' +
          '<span class="sw-picker-name"><i class="sw-picker-badge ' + (p === current ? "main" : "sub") + '">' + (p === current ? "主" : "副") + "</i><span>" + esc(p) + "</span></span>" +
          (p === current ? "<em>当前</em>" : "") + "</button>";
      }).join("") + "</div>";
    root.appendChild(mask);
  }

  function closePicker() {
    state.picker = null;
    state.pickerGroup = null;
    renderPicker();
  }

  /* 整单都归到同一加工商时收敛为订单级，保持左侧卡片分组一致。 */
  function applyParty(order, spec, name) {
    if (spec) {
      spec.processor = name;
      var same = (order.specs || []).every(function (s) { return (s.processor || order.processor) === name; });
      if (!same) return;
    }
    order.processor = name;
    (order.specs || []).forEach(function (s) { delete s.processor; });
  }

  function pickParty(name) {
    if (state.pickerGroup) {
      var from = state.pickerGroup;
      var rows = analysisRowList(filteredOrders()).filter(function (r) { return r.party === from; });
      var orders = [];
      rows.forEach(function (r) {
        r.s.processor = name;
        if (orders.indexOf(r.o) < 0) orders.push(r.o);
      });
      orders.forEach(function (o) {
        var same = (o.specs || []).every(function (s) { return (s.processor || o.processor) === name; });
        if (same) {
          o.processor = name;
          o.specs.forEach(function (s) { delete s.processor; });
        }
      });
      state.pickerGroup = null;
      persistOrders();
      renderPicker();
      renderFull();
      toast("已将「" + from + "」下 " + rows.length + " 行任务更换为「" + name + "」");
      return;
    }
    var hit = state.picker ? findRow(state.picker) : null;
    state.picker = null;
    if (!hit) { renderPicker(); return; }
    applyParty(hit.o, hit.s, name);
    persistOrders();
    renderPicker();
    renderFull();
    toast("已更换为「" + name + "」");
  }

  function renderFull() {
    if (!root) return;
    var orders = filteredOrders();
    var all = state.orders.filter(function (o) { return orderPending(o) > 0; });
    var urgent = all.filter(function (o) { return o.risk === "urgent"; }).length;
    var overdue = all.filter(function (o) { return o.risk === "overdue"; }).length;

    var countAll = root.querySelector('[data-count="all"]');
    var countUrgent = root.querySelector('[data-count="urgent"]');
    var countOverdue = root.querySelector('[data-count="overdue"]');
    if (countAll) countAll.textContent = all.length;
    if (countUrgent) countUrgent.textContent = urgent;
    if (countOverdue) countOverdue.textContent = overdue;
    root.querySelectorAll("[data-risk]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-risk") === state.risk);
    });
    root.querySelectorAll("[data-view]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-view") === state.view);
    });

    var list = root.querySelector("[data-role=order-list]");
    if (list) {
      list.innerHTML = orders.length
        ? (state.view === "order" ? orders.map(orderCard).join("") : groupedCards(orders))
        : '<div class="sw-empty"><div class="sw-empty-icon">' + icon("search") + "</div>暂无待" + verb() + "数据</div>";
    }
    var selected = selectedOrders();
    var qty = selectedQty();
    var checkAllBtn = root.querySelector('[data-role="check-all"]');
    if (checkAllBtn) {
      var cards = cardGroups(orders);
      var selectedCards = cards.filter(function (g) {
        return g.ids.length > 0 && g.ids.every(function (no) { return selectedFor(no); });
      }).length;
      checkAllBtn.textContent = selectedCards > 0 ? "全选（" + selectedCards + "）" : "全选";
      checkAllBtn.classList.toggle("on", cards.length > 0 && selectedCards === cards.length);
    }
    var analysis = root.querySelector("[data-role=analysis]");
    if (analysis) analysis.innerHTML = analysisHtml(selected);

    var info = root.querySelector("[data-role=selection-info]");
    if (info) {
      /* 委外页在底部补一个当前派发分析中的加工商家数 */
      var partyCountHtml = scenario.partyField === "processor"
        ? "已选加工商 <b>" + (state.analysisCleared ? 0 : uniq(analysisRowList(selected).map(function (r) { return r.party; })).length) + "</b> 家 · "
        : "";
      info.innerHTML = partyCountHtml + "已选 <b>" + selected.length + "</b> 笔订单，共 <b>" + qty + "</b> 件";
    }
    var add = root.querySelector('[data-action="open-sub"]');
    if (add) {
      add.disabled = !selected.length || qty <= 0;
      add.innerHTML = icon("plus") + scenario.title;
    }
    var clear = root.querySelector('[data-action="clear-selection"]');
    if (clear) clear.disabled = !selected.length;
    var del = root.querySelector('[data-action="delete-selection"]');
    if (del) del.disabled = !selected.length;

    var warningOrders = selected.filter(function (o) { return o.risk === "urgent"; });
    if (!warningOrders.length) warningOrders = orders.filter(function (o) { return o.risk === "urgent"; });
    var warning = root.querySelector("[data-role=warning]");
    if (warning) {
      warning.style.display = warningOrders.length ? "flex" : "none";
      if (warningOrders.length) {
        warning.innerHTML = '<span class="sw-warn-icon">!</span><span>' + warningOrders.length +
          " 笔订单交期在 48 小时内（系统单号：" + esc(warningOrders.map(function (o) { return o.no; }).join("、")) + "）</span>";
      }
    }
  }

  function buildDraft() {
    var rows = [];
    selectedOrders().forEach(function (o) {
      o.specs.forEach(function (s) {
        var pending = Math.max(0, s.qty - num(s.scheduled));
        if (pending <= 0) return;
        var dispatchQty = scenario.partyField === "processor" && s.dispatchQty != null
          ? Math.max(0, Math.min(pending, num(s.dispatchQty)))
          : pending;
        rows.push({
          no: o.no, customer: o.customer, processor: o.processor || "", due: o.due, code: o.code,
          productName: o.productName, spec: s.spec, orderQty: s.qty,
          scheduled: num(s.scheduled), pending: pending, qty: dispatchQty
        });
      });
    });
    if (!rows.length) return null;
    /* 排产任务按“产品编码 + 规格”独立；同一规格的多张订单仍保留在 rows 中。 */
    var products = {};
    rows.forEach(function (r) {
      var key = r.code + "|" + r.spec;
      if (!products[key]) {
        products[key] = {
          key: key, code: r.code, name: r.productName, spec: r.spec,
          difficulty: "中", orderQty: 0, scheduled: 0, pending: 0,
          due: r.due, orderNos: [], total: 0, generated: false,
          collapsed: false, taskMode: "process", operations: []
        };
      }
      var p = products[key];
      p.orderQty += r.orderQty;
      p.scheduled += r.scheduled;
      p.pending += r.pending;
      p.total += r.qty;
      if (p.orderNos.indexOf(r.no) < 0) p.orderNos.push(r.no);
      if (r.due < p.due) p.due = r.due;
    });
    var tasks = Object.keys(products).map(function (k) { return products[k]; });
    tasks.forEach(function (p, i) { p.collapsed = i > 0; });
    return { rows: rows, products: tasks };
  }

  function ensureDraft() {
    if (!state.draft) state.draft = buildDraft();
    return state.draft;
  }

  function distribute(product, rows) {
    var list = rows.filter(function (r) { return r.code === product.code && r.spec === product.spec; });
    var pendingTotal = product.pending || sum(list, function (r) { return r.pending; });
    var target = Math.round(num(product.total));
    if (target <= 0) return { ok: false, message: "请输入「" + product.spec + "」大于 0 的总排产量" };
    if (target > pendingTotal) return { ok: false, message: "「" + product.spec + "」总排产量不能超过待排产 " + pendingTotal + " 件" };
    if (target === pendingTotal) {
      list.forEach(function (r) { r.qty = r.pending; });
      return { ok: true };
    }
    var allocated = 0;
    var fractions = [];
    list.forEach(function (r, i) {
      var raw = target * r.pending / pendingTotal;
      var base = Math.floor(raw);
      r.qty = base;
      allocated += base;
      fractions.push({ i: i, frac: raw - base, r: r });
    });
    fractions.sort(function (a, b) { return b.frac - a.frac; });
    var rest = target - allocated;
    for (var k = 0; k < rest; k++) fractions[k % fractions.length].r.qty += 1;
    return { ok: true };
  }

  function generateProduct(product, rows) {
    var result = distribute(product, rows);
    if (!result.ok) return result;
    var qty = Math.round(num(product.total));
    product.operations = PROCESS_TEMPLATE.map(function (p, i) {
      return {
        name: p.name,
        workshop: isWorkshopSchedule() ? (PROCESS_WORKSHOP[p.name] || workshopName(p.workshop)) : p.workshop,
        qty: qty, stock: OP_STOCK_TEMPLATE[i] || 0, spec: product.spec,
        status: "已指派"
      };
    });
    product.materials = materialOperations(product, qty);
    product.generated = true;
    product.generatedTotal = qty;
    return { ok: true };
  }

  function syncProductTotals() {
    if (!state.draft || !root) return;
    state.draft.products.forEach(function (p, i) {
      var input = root.querySelector('[data-product-total="' + i + '"]');
      if (input) p.total = num(input.value);
    });
  }

  function generateAll() {
    var d = ensureDraft();
    if (!d) return false;
    syncProductTotals();
    for (var i = 0; i < d.products.length; i++) {
      var result = generateProduct(d.products[i], d.rows);
      if (!result.ok) { toast(result.message, true); return false; }
    }
    return true;
  }

  function draftTotal() {
    if (!state.draft) return 0;
    return sum(state.draft.rows, function (r) { return r.qty; });
  }
  function draftSpecs() {
    return state.draft ? uniq(state.draft.rows.map(function (r) { return r.spec; })).length : 0;
  }
  function draftOps() {
    if (!state.draft) return 0;
    return sum(state.draft.products, function (p) {
      var materialOps = (p.materials || []).reduce(function (all, m) { return all + m.operations.length; }, 0);
      return p.operations.length + materialOps;
    });
  }
  function goldQty() { return Math.round(draftTotal() * 10 / 820 * 100) / 100; }

  function productGroups() {
    var groups = {};
    state.draft.products.forEach(function (p) {
      if (!groups[p.code]) groups[p.code] = { code: p.code, name: p.name, products: [] };
      groups[p.code].products.push(p);
    });
    return Object.keys(groups).map(function (code) { return groups[code]; });
  }

  function materialOperations(product, qty) {
    return MATERIAL_TEMPLATE.map(function (m, mi) {
      var operations = [{
        name: m.process, workshop: isWorkshopSchedule() ? m.workshop : m.workshopGroup,
        qty: qty, stock: 0, spec: "通用", status: "已指派"
      }];
      return {
        id: "material:" + product.key + ":" + mi,
        type: "part", typeLabel: "配件",
        name: m.name, code: m.code, gold: m.gold,
        demand: qty, stock: 0, pending: qty,
        children: [], operations: operations
      };
    });
  }

  function bomTreeData() {
    return productGroups().map(function (g) {
      var total = sum(g.products, function (p) { return p.total; });
      return {
        id: "product:" + g.code, type: "product", typeLabel: "产品",
        name: g.name, code: g.code, demand: total, stock: 0, pending: total, gold: 10,
        children: g.products.map(function (p) {
          return {
            id: "spec:" + p.key, type: "spec", typeLabel: "规格",
            name: p.spec, spec: p.spec, demand: p.total, stock: 0,
            pending: p.total, gold: 10,
            children: materialOperations(p, p.total)
          };
        })
      };
    });
  }

  function bomNodeHtml(node) {
    var collapsed = !!state.bomCollapsed[node.id];
    var hasChildren = node.children && node.children.length;
    var key = attr(node.id);
    var gold = num(node.gold) > 0
      ? '<span class="sw-bom-gold">' + (node.type === "part" ? "预用金 " : node.type === "spec" ? "小计预用金：" : "总预用金：") + '<span class="sw-gold-num">' + num(node.gold) + "</span> 克</span>"
      : "";
    var name = node.type === "spec"
      ? '<span class="sw-bom-spec">规格 ' + esc(node.spec || node.name) + "</span>"
      : '<span class="sw-bom-name" title="' + attr(node.name) + '">' + esc(node.name) + "</span>";
    return '<li class="sw-bom-node' + (collapsed ? " is-collapsed" : "") + '">' +
      '<div class="sw-bom-row">' +
      (hasChildren
        ? '<button type="button" class="sw-bom-toggle' + (collapsed ? "" : " expanded") + '" data-action="toggle-bom" data-bom-key="' + key + '" aria-expanded="' + (!collapsed) + '" aria-label="' + (collapsed ? "展开" : "收起") + esc(node.name) + '">▶</button>'
        : '<span class="sw-bom-toggle leaf" aria-hidden="true">▶</span>') +
      '<span class="sw-bom-type ' + esc(node.type) + '">' + esc(node.typeLabel) + "</span>" +
      name +
      (node.code ? '<span class="sw-bom-code">' + esc(node.code) + "</span>" : "") + gold +
      "</div>" +
      '<div class="sw-bom-metrics"><span>需求量<b>' + Math.round(num(node.demand)) + "</b></span>" +
      "<span>库存量<b>" + Math.round(num(node.stock)) + "</b></span>" +
      '<span class="pending">待' + verb() + '<b>' + Math.round(num(node.pending)) + "</b></span></div>" +
      (hasChildren ? '<ul class="sw-bom-children">' + node.children.map(bomNodeHtml).join("") + "</ul>" : "") +
      "</li>";
  }

  function bomTreeHtml() {
    return '<ul class="sw-bom-tree-root">' + bomTreeData().map(bomNodeHtml).join("") + "</ul>";
  }

  function productSummaryHtml() {
    return productGroups().map(function (g) {
      var total = sum(g.products, function (p) { return p.total; });
      var orders = uniq(g.products.reduce(function (all, p) { return all.concat(p.orderNos); }, []));
      return '<div class="sw-bom-product">' +
        '<span class="sw-bom-product-icon">' + goldIcon() + '</span><div class="sw-bom-product-main">' +
        '<div class="sw-bom-product-line"><strong title="' + attr(g.name) + '">' + esc(g.name) + "</strong>" +
        '<b>' + Math.round(total) + '</b><small>件</small><span>难度：中</span></div>' +
        '<div class="sw-bom-product-meta">产品编码：' + esc(g.code) +
        '<span title="' + attr(orders.join("、")) + '">系统单号：' + esc(orders.join("、")) + "</span></div>" +
        "</div></div>";
    }).join("");
  }

  function specSummaryHtml() {
    return state.draft.products.map(function (p) {
      return '<div class="sw-spec-summary-row"><span class="sw-bom-spec">规格 ' + esc(p.spec) + "</span>" +
        "<span>订单<b>" + Math.round(p.orderQty) + "</b></span>" +
        "<span>已排<b>" + Math.round(p.scheduled) + "</b></span>" +
        '<span class="pending">待排<b>' + Math.round(p.pending) + "</b></span></div>";
    }).join("");
  }

  function bomPanelHtml() {
    var count = MATERIAL_TEMPLATE.length;
    return '<section class="sw-sub-panel sw-bom-panel" aria-label="用料分析">' +
      '<div class="sw-sub-panel-head"><h3>用料分析</h3><span class="sw-bom-count">' + count + "</span>" +
      '<span class="sw-sub-head-note">BOM 自动带出</span></div>' +
      '<div data-role="product-summary">' + productSummaryHtml() + "</div>" +
      '<div class="sw-spec-summary">' + specSummaryHtml() + "</div>" +
      '<section class="sw-bom-section" aria-label="配料要求"><div class="sw-bom-section-head">' +
      '<span class="sw-bom-section-icon">' + icon("boxes") + "</span><h4>配料要求</h4><span>" + count + " 项 / 规格</span>" +
      '<button type="button" class="sw-text-action" data-action="toggle-all-bom">全部收起</button></div>' +
      '<div class="sw-bom-tree" data-role="bom-tree">' + bomTreeHtml() + "</div></section></section>";
  }

  /* 工序统计分子按各产品当前「实际排产」输入汇总；按车间模式下取同步后的工序数量。 */
  function processActualQty(oi, useDom) {
    var total = 0;
    state.draft.products.forEach(function (p, pi) {
      if (!p.generated || !p.operations[oi]) return;
      var op = p.operations[oi];
      if (useDom && p.taskMode !== "workshop" && root) {
        var input = root.querySelector('[data-op-qty="' + pi + "|" + oi + '"]');
        if (input && !input.disabled) {
          total += num(input.value);
          return;
        }
      }
      total += num(op.qty);
    });
    return total;
  }

  function taskStatsHtml(useDom) {
    return PROCESS_TEMPLATE.map(function (t, oi) {
      var ops = [];
      state.draft.products.forEach(function (p) {
        if (p.generated && p.operations[oi]) ops.push(p.operations[oi]);
      });
      var actual = processActualQty(oi, useDom);
      var total = sum(state.draft.products, function (p) { return p.pending; });
      var assigned = ops.length && ops.every(function (op) { return !!op.workshop; });
      return '<div class="sw-task-stat"><span class="sw-task-stat-index">工序 ' + (oi + 1) + '</span><i></i>' +
        '<div class="sw-task-stat-name">' + esc(t.name) + '</div><div class="sw-task-stat-progress"><b>' +
        Math.round(actual) + "/" + Math.round(total) + "</b><span>" + (assigned ? "已指派" : "待指派") + "</span></div></div>";
    }).join("");
  }

  function workshopSelectHtml(op, pi, oi, mi) {
    var key = pi + "|" + oi + (mi == null ? "" : "|" + mi);
    var attrName = mi == null ? "data-op-workshop" : "data-material-op-workshop";
    return '<select class="sw-op-workshop" ' + attrName + '="' + key + '" aria-label="' + workshopFieldLabel() + '">' +
      workshopOptionsHtml(op, true) + "</select>";
  }

  function tableOperations(p, mi) {
    if (mi == null) return p.operations || [];
    var material = p.materials && p.materials[Number(mi)];
    return material ? (material.operations || []) : [];
  }

  function workshopGroupKey(op) {
    if (!isWorkshopSchedule()) return String(op.workshop || "").trim() || "未指派";
    var matched = PROCESS_WORKSHOP[String((op && op.name) || "").trim()];
    return matched || workshopName(op.workshop) || "未指派车间";
  }

  function groupedOperations(operations) {
    var groups = {}, order = [];
    operations.forEach(function (op, oi) {
      var key = workshopGroupKey(op);
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push({ op: op, oi: oi });
    });
    return order.map(function (key) { return { key: key, items: groups[key] }; });
  }

  /* 按车间排产时，同车间工序共用车间排产量。 */
  function syncWorkshopOps(p, mi) {
    groupedOperations(tableOperations(p, mi)).forEach(function (group) {
      var qty = num(group.items[0].op.qty);
      group.items.forEach(function (item) { item.op.qty = qty; });
    });
  }

  function operationRowHtml(p, pi, op, oi, mi, locked) {
    var qtyAttr = mi == null ? "data-op-qty" : "data-material-op-qty";
    var key = pi + "|" + oi + (mi == null ? "" : "|" + mi);
    return "<tr><td><div class='sw-op-cell'><span class='sw-op-index'>" + pad(oi + 1) + "</span>" +
      '<span class="sw-op-name">' + esc(op.name) + "</span>" + workshopSelectHtml(op, pi, oi, mi) + "</div></td>" +
      "<td>" + esc(op.spec || p.spec) + '</td><td>' + Math.round(num(op.stock)) + "</td>" +
      '<td class="sw-qty-cell"><input class="sw-op-qty-input' + (locked ? " is-locked" : "") + '" type="number" min="0" step="1" value="' + Math.round(num(op.qty)) + '" ' +
      qtyAttr + '="' + key + '"' + (locked ? ' disabled title="跟随车间实际' + verb() + '量"' : '') +
      ' aria-label="' + esc(op.name) + '实际' + verb() + '量"></td>' +
      '<td><span class="sw-op-total" data-role="op-total">' + Math.round(num(op.qty)) + "</span></td></tr>";
  }

  function workshopOpTotalHtml(op) {
    return '<td><span class="sw-op-total" data-role="op-total">' + Math.round(num(op.qty)) + "</span></td>";
  }

  function operationRowsHtml(p, pi, operations, mi, mode) {
    if (!isWorkshopSchedule()) {
      if (mode !== "workshop") {
        return operations.map(function (op, oi) { return operationRowHtml(p, pi, op, oi, mi); }).join("");
      }
      var tableKey = pi + "|" + (mi == null ? "" : mi);
      return groupedOperations(operations).map(function (group, gi) {
        var qty = Math.round(num(group.items[0].op.qty));
        return '<tr class="sw-workshop-group"><td colspan="3">' + esc(group.key) + "<span>" + group.items.length + " 道工序</span></td>" +
          '<td class="sw-qty-cell"><input class="sw-op-qty-input sw-workshop-qty-input" type="number" min="0" step="1" value="' + qty +
          '" data-workshop-qty="' + tableKey + "|" + gi + '" aria-label="' + esc(group.key) + "实际" + verb() + '量"></td>' +
          "<td></td></tr>" +
          group.items.map(function (item) { return operationRowHtml(p, pi, item.op, item.oi, mi, true); }).join("");
      }).join("");
    }
    var wTableKey = pi + "|" + (mi == null ? "" : mi);
    var qtyAttr = mi == null ? "data-op-qty" : "data-material-op-qty";
    return groupedOperations(operations).map(function (group, gi) {
      var span = group.items.length;
      var workshopCell = '<td class="sw-workshop-cell" rowspan="' + span + '">' +
        '<span class="sw-workshop-name">' + esc(group.key) + "</span></td>";
      var qty = Math.round(num(group.items[0].op.qty));
      var rowKey = wTableKey + "|" + gi;
      var workshopQtyCell = mode === "workshop"
        ? '<td class="sw-workshop-qty-cell" rowspan="' + span + '">' +
          '<input class="sw-op-qty-input sw-workshop-qty-input" type="number" min="0" step="1" value="' + qty +
          '" data-workshop-qty="' + rowKey + '" aria-label="' + esc(group.key) + "实际" + verb() + '量"></td>'
        : "";
      return group.items.map(function (item, ii) {
        var op = item.op;
        var oi = item.oi;
        var key = pi + "|" + oi + (mi == null ? "" : "|" + mi);
        return '<tr data-workshop-row="' + rowKey + '">' +
          (ii === 0 ? workshopCell : "") +
          "<td><div class='sw-op-cell'><span class='sw-op-index'>" + pad(oi + 1) + "</span>" +
          '<span class="sw-op-name">' + esc(op.name) + "</span></div></td>" +
          "<td>" + esc(op.spec || p.spec) + "</td><td>" + Math.round(num(op.stock)) + "</td>" +
          (mode === "workshop"
            ? (ii === 0 ? workshopQtyCell : "")
            : '<td class="sw-qty-cell"><input class="sw-op-qty-input" type="number" min="0" step="1" value="' + Math.round(num(op.qty)) +
              '" ' + qtyAttr + '="' + key + '" aria-label="' + esc(op.name) + "实际" + verb() + '量"></td>') +
          workshopOpTotalHtml(op) + "</tr>";
      }).join("");
    }).join("");
  }

  function taskModeSelectHtml(p, pi, mi) {
    var owner = mi == null ? p : (p.materials && p.materials[mi]) || {};
    var mode = owner.taskMode === "workshop" ? "workshop" : "process";
    var key = pi + (mi == null ? "" : ":" + mi);
    return '<select class="sw-task-mode-select" data-task-mode="' + key + '" aria-label="实际' + verb() + '方式" title="按工序：每道工序单独填写；按车间：同车间工序合并填写">' +
      '<option value="process"' + (mode === "process" ? " selected" : "") + ">按工序</option>" +
      '<option value="workshop"' + (mode === "workshop" ? " selected" : "") + ">按车间</option>" +
      "</select>";
  }

  function taskTableHtml(p, pi, operations, mi) {
    if (!operations || !operations.length) return "";
    var owner = mi == null ? p : (p.materials && p.materials[mi]) || {};
    var mode = owner.taskMode === "workshop" ? "workshop" : "process";
    var tableClass = "sw-task-table sw-has-mode";
    var qtyHead = '<th class="sw-task-qty-th">' + taskModeSelectHtml(p, pi, mi) +
      "<span>实际" + verb() + "</span></th>";
    if (isWorkshopSchedule()) {
      return '<table class="' + tableClass + '"><colgroup><col style="width:10%"><col style="width:19%"><col style="width:12%">' +
        '<col style="width:9%"><col style="width:28%"><col style="width:22%"></colgroup>' +
        "<thead><tr><th>车间</th><th>工序</th><th>规格</th><th>库存数</th>" + qtyHead + "<th>总产量</th></tr></thead><tbody>" +
        operationRowsHtml(p, pi, operations, mi, mode) + "</tbody></table>";
    }
    return '<table class="' + tableClass + '"><colgroup><col style="width:26%"><col style="width:12%">' +
      '<col style="width:10%"><col style="width:28%"><col style="width:24%"></colgroup>' +
      "<thead><tr><th>工序</th><th>规格</th><th>库存数</th>" + qtyHead + "<th>总产量</th></tr></thead><tbody>" +
      operationRowsHtml(p, pi, operations, mi, mode) + "</tbody></table>";
  }

  function taskGroupsHtml() {
    return state.draft.products.map(function (p, pi) {
      var materialWithOps = (p.materials || []).map(function (m, mi) {
        return { material: m, mi: mi };
      }).filter(function (x) { return x.material.operations.length; });
      return '<article class="sw-task-group' + (p.collapsed ? " is-collapsed" : "") + '" data-task-index="' + pi + '">' +
        '<div class="sw-task-product-head">' +
        '<button type="button" class="sw-task-collapse' + (p.collapsed ? "" : " expanded") + '" data-action="toggle-task" data-product-index="' + pi + '" aria-expanded="' + (!p.collapsed) + '" aria-label="' + (p.collapsed ? "展开工序" : "收起工序") + '" title="' + (p.collapsed ? "展开工序" : "收起工序") + '">▶</button>' +
        '<span class="sw-task-product-icon">' + goldIcon() + "</span>" +
        '<div class="sw-task-product-info"><div class="sw-task-title-line"><h4 title="' + attr(p.name) + '">' + esc(p.name) + "</h4>" +
        '<span class="sw-bom-spec">规格 ' + esc(p.spec) + "</span></div>" +
        '<div class="sw-task-sub"><span>编码：' + esc(p.code) + "</span><span>难度：" + esc(p.difficulty) + "</span>" +
        "<span>" + Math.round(p.total) + " 件 · " + p.operations.length + " 道工序</span></div></div>" +
        '<div class="sw-task-generate"><input type="number" min="1" max="' + p.pending + '" step="1" data-product-total="' + pi +
        '" value="' + Math.round(num(p.total)) + '" aria-label="' + esc(p.spec) + '产品总排产量" title="可排产量不能超过 ' + p.pending + ' 件">' +
        '<button type="button" class="sw-btn sw-btn-primary sw-btn-sm" data-action="generate-product" data-product-index="' + pi + '">生成工序' + verb() + "</button></div></div>" +
        '<div class="sw-task-detail"' + (p.collapsed ? " hidden" : "") + ">" +
        taskTableHtml(p, pi, p.operations) +
        materialWithOps.map(function (x) {
          return '<div class="sw-material-task-head"><span class="sw-bom-type part">配件</span>' +
            "<strong>" + esc(x.material.name) + '</strong><span class="sw-bom-code">' + esc(x.material.code) + "</span>" +
            "<span>" + (x.material.gold ? '预用金 <span class="sw-gold-num">' + esc(x.material.gold) + "</span> 克 · " : "") + '<span class="sw-gold-num">' + x.material.operations.length + "</span> 道工序</span></div>" +
            taskTableHtml(p, pi, x.material.operations, x.mi);
        }).join("") + "</div></article>";
    }).join("");
  }

  function taskPanelHtml() {
    return '<section class="sw-sub-panel sw-task-panel" aria-label="' + verb() + '任务">' +
      '<div class="sw-sub-panel-head"><h3>' + verb() + '任务</h3><span class="sw-sub-head-note">按产品 / 规格 / 配件展开，同工序不合并</span>' +
      '<button type="button" class="sw-text-action" data-action="generate-all">全部重新生成</button></div>' +
      '<div class="sw-task-stats" data-role="task-stats">' + taskStatsHtml() + "</div>" +
      '<div class="sw-task-scroll" data-role="task-scroll">' + taskGroupsHtml() + "</div></section>";
  }

  function renderTaskScroll() {
    var scroll = root && root.querySelector('[data-role="task-scroll"]');
    if (!scroll) return;
    var top = scroll.scrollTop;
    scroll.innerHTML = taskGroupsHtml();
    scroll.scrollTop = top;
  }

  function refreshDraftMetrics() {
    if (!root || !state.draft) return;
    var summary = root.querySelector('[data-role="product-summary"]');
    if (summary) summary.innerHTML = productSummaryHtml();
    var tree = root.querySelector('[data-role="bom-tree"]');
    if (tree) {
      var top = tree.scrollTop, left = tree.scrollLeft;
      tree.innerHTML = bomTreeHtml();
      tree.scrollTop = top;
      tree.scrollLeft = left;
    }
    var stats = root.querySelector('[data-role="task-stats"]');
    if (stats) stats.innerHTML = taskStatsHtml();
    var foot = root.querySelector(".sw-dialog-foot");
    if (foot) foot.outerHTML = dialogFootHtml();
  }

  function dialogFootHtml() {
    var d = state.draft;
    var earliest = d.rows.map(function (r) { return r.due; }).sort()[0] || "—";
    var urgent = d.rows.filter(function (r) {
      var o = state.orders.filter(function (x) { return x.no === r.no; })[0];
      return o && o.risk === "urgent";
    }).length;
    return '<div class="sw-dialog-foot"><div class="sw-foot-stats">' +
      '<div class="sw-foot-stat"><b>' + goldQty().toFixed(2) + "</b>总预用金（克）</div>" +
      '<div class="sw-foot-stat"><b>中（100%）</b>生产难度</div>' +
      '<div class="sw-foot-stat"><b>' + draftOps() + "</b>工序数（道）</div>" +
      '<div class="sw-foot-stat"><b>' + draftTotal() + "</b>总件数</div>" +
      '<div class="sw-foot-stat"><b>' + d.products.length + " / " + draftSpecs() + '</b>产品 / 规格</div>' +
      '<div class="sw-foot-stat sw-foot-due"><b>' + esc(earliest) + "</b>最早交期" + (urgent ? " · " + urgent + " 笔 48H 内到期" : "") + "</div>" +
      '</div><div class="sw-dialog-actions">' +
      '<button type="button" class="sw-btn" data-action="close-sub">取消</button>' +
      '<button type="button" class="sw-btn sw-btn-primary" data-action="confirm">' + icon("check") + "确认" + verb() + "</button>" +
      "</div></div>";
  }

  function renderSub() {
    if (!root) return;
    var mask = root.querySelector("[data-role=submask]");
    var dialog = root.querySelector("[data-role=dialog]");
    if (!mask || !dialog || !state.draft) return;
    if (confirmedRecord) {
      dialog.innerHTML = '<div class="sw-dialog-head"><span class="sw-dialog-icon">' + icon("check") + "</span><div><h2>" + verb() + "已提交</h2><p>" + verb() + "任务已保存到原型本地数据</p></div>" +
        '<button type="button" class="sw-icon-btn sw-dialog-close" data-action="close-sub" aria-label="关闭">' + icon("close") + "</button></div>" +
        '<div class="sw-success"><div class="sw-success-check">' + icon("check") + "</div><h3>" + esc(scenario.successTitle) + "</h3>" +
        '<p class="sw-success-no">' + esc(confirmedRecord.no) + "</p><p>共 " + confirmedRecord.totalQty + " 件 · " + confirmedRecord.operationCount + " 道工序 · " + esc(scenario.dateLabel) + " " + esc(confirmedRecord.scheduleDate) + "</p>" +
        '<p style="margin-top:10px">' + esc(scenario.successHint) + "</p>" +
        '<button type="button" class="sw-btn sw-btn-primary" data-action="finish-all">完成并关闭</button></div>';
      return;
    }
    dialog.innerHTML =
      '<div class="sw-dialog-head"><span class="sw-dialog-icon">' + icon("plus") + "</span><div><h2>" + esc(scenario.subTitle) + "</h2>" +
      "<p>按单品、单规格展开配料与工序</p></div>" +
      '<label class="sw-head-date">' + esc(scenario.dateLabel) + ' <input type="date" value="' + attr(state.scheduleDate) + '" data-role="schedule-date"' + (scenario.dateLocked ? ' readonly aria-readonly="true" title="今日排产仅支持当天新增"' : "") + '></label>' +
      '<button type="button" class="sw-icon-btn sw-dialog-close" data-action="close-sub" aria-label="关闭">' + icon("close") + "</button></div>" +
      '<div class="sw-dialog-workspace">' + bomPanelHtml() + taskPanelHtml() + "</div>" +
      dialogFootHtml();
    mask.classList.add("open");
    mask.setAttribute("aria-hidden", "false");
  }

  function openSub() {
    var selected = selectedOrders();
    if (!selected.length || !selectedQty()) {
      toast("请先勾选有待排产数量的订单", true);
      return;
    }
    state.draft = buildDraft();
    confirmedRecord = null;
    if (!generateAll()) return;
    renderSub();
  }

  function closeSub() {
    var mask = root && root.querySelector("[data-role=submask]");
    if (mask) { mask.classList.remove("open"); mask.setAttribute("aria-hidden", "true"); }
    state.draft = null;
    confirmedRecord = null;
    renderFull();
  }

  function closeAll() {
    if (!root) return;
    state.picker = null;
    state.pickerGroup = null;
    renderPicker();
    root.classList.remove("open");
    var body = doc.body;
    if (body && body.__swPrevOverflow != null) {
      body.style.overflow = body.__swPrevOverflow;
      delete body.__swPrevOverflow;
    }
    document.removeEventListener("keydown", onKeydown, true);
    if (options.onClose) { try { options.onClose(); } catch (e) {} }
  }

  function finishAll() {
    var rec = confirmedRecord;
    closeAll();
    if (rec && options.onConfirmed) {
      try { options.onConfirmed(rec); } catch (e) {}
    }
  }

  function toast(message, error) {
    if (!root) return;
    var el = root.querySelector("[data-role=toast]");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("error", !!error);
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2400);
  }

  function toggleGroup(ids, force) {
    var list = String(ids || "").split(",").filter(Boolean);
    if (!list.length) return;
    var map = selectionMap();
    var on = force == null ? !list.every(function (no) { return map[no]; }) : force;
    list.forEach(function (no) {
      var o = state.orders.filter(function (x) { return x.no === no; })[0];
      if (o && orderPending(o) > 0) map[no] = on;
    });
    state.analysisCleared = false;
    renderFull();
  }

  function syncRangeText() {
    if (!root) return;
    var text = root.querySelector('[data-role="range-text"]');
    var q = state.query;
    if (text) {
      text.textContent = (q.from || q.to)
        ? ((q.from || "开始日期") + " — " + (q.to || "结束日期"))
        : "开始日期 — 结束日期";
    }
    var from = root.querySelector('[data-range="from"]');
    var to = root.querySelector('[data-range="to"]');
    if (from) from.value = q.from || "";
    if (to) to.value = q.to || "";
  }

  function setRangePop(open) {
    var rangePick = root && root.querySelector('[data-role="range-pick"]');
    var pop = rangePick && rangePick.querySelector('[data-role="range-pop"]');
    if (!pop) return;
    pop.hidden = !open;
    rangePick.classList.toggle("open", open);
    if (open) {
      var from = pop.querySelector('[data-range="from"]');
      if (from) from.focus();
    }
  }

  function applyRange() {
    var fromEl = root.querySelector('[data-range="from"]');
    var toEl = root.querySelector('[data-range="to"]');
    var from = fromEl ? fromEl.value : "";
    var to = toEl ? toEl.value : "";
    if (from && to && from > to) {
      toast("开始日期不能晚于结束日期", true);
      return;
    }
    state.query.from = from;
    state.query.to = to;
    syncRangeText();
    setRangePop(false);
    renderFull();
  }

  function clearRange() {
    state.query.from = "";
    state.query.to = "";
    syncRangeText();
    setRangePop(false);
    renderFull();
  }

  function applyQuery() {
    var q = state.query;
    ["name", "code", "no", "spec", "category", "party"].forEach(function (k) {
      var el = root.querySelector('[data-query="' + k + '"]');
      if (el) q[k] = el.value.trim();
    });
    var legacy = root.querySelector('[data-role="range-legacy"]');
    if (!scenario.dateRangePicker || (legacy && !legacy.hidden)) {
      ["from", "to"].forEach(function (k) {
        var el = root.querySelector('[data-query="' + k + '"]');
        if (el) q[k] = el.value;
      });
    }
    if (q.from && q.to && q.from > q.to) {
      toast("交货日期开始时间不能晚于结束时间", true);
      return;
    }
    syncRangeText();
    state.analysisCleared = false;
    renderFull();
  }

  function resetQuery() {
    state.query = { name: "", code: "", no: "", spec: "", from: "", to: "", category: "", party: "" };
    state.risk = "all";
    state.analysisCleared = false;
    if (root) {
      root.querySelectorAll("[data-query]").forEach(function (el) { el.value = ""; });
      syncRangeText();
      setRangePop(false);
    }
    renderFull();
  }

  function confirmSchedule() {
    var d = state.draft;
    if (!d) return;
    if (!sum(d.rows, function (r) { return r.qty; })) { toast("本次排产数量必须大于 0", true); return; }
    for (var i = 0; i < d.products.length; i++) {
      var p = d.products[i];
      if (!p.generated || !p.operations.length) { toast("请先为「" + p.name + " / " + p.spec + "」生成工序", true); return; }
      if (Math.round(num(p.generatedTotal)) !== Math.round(num(p.total))) {
        toast("「" + p.spec + "」总排产量已修改，请重新生成工序排产", true);
        return;
      }
      var allOperations = p.operations.slice();
      (p.materials || []).forEach(function (m) { allOperations = allOperations.concat(m.operations); });
      for (var j = 0; j < allOperations.length; j++) {
        if (num(allOperations[j].qty) <= 0) { toast("每道工序的实际排产量必须大于 0", true); return; }
        if (!allOperations[j].workshop) { toast("请为每道工序选择" + workshopFieldLabel(), true); return; }
        if (isWorkshopSchedule()) {
          allOperations[j].workshop = PROCESS_WORKSHOP[allOperations[j].name] ||
            workshopName(allOperations[j].workshop) || allOperations[j].workshop;
        }
      }
    }
    var total = draftTotal();
    var record = {
      no: uid("PC"),
      scheduleDate: state.scheduleDate,
      createdAt: nowText(),
      source: scenario.source,
      status: "待审核",
      totalQty: total,
      productCount: d.products.length,
      specCount: draftSpecs(),
      operationCount: draftOps(),
      goldQty: goldQty(),
      rows: d.rows.map(function (r) { return Object.assign({}, r); }),
      products: d.products.map(function (p) {
        return {
          code: p.code, name: p.name, spec: p.spec, total: p.total,
          operations: p.operations,
          materials: (p.materials || []).map(function (m) {
            return { name: m.name, code: m.code, gold: m.gold, operations: m.operations };
          })
        };
      })
    };
    try {
      var old = JSON.parse(win.localStorage.getItem(RECORD_KEY) || "[]");
      if (!Array.isArray(old)) old = [];
      old.unshift(record);
      win.localStorage.setItem(RECORD_KEY, JSON.stringify(old.slice(0, 100)));
    } catch (e) {}

    /* 同步到现有「车间排产列表」共享数据；同页已加载时直接调用，
       跨 iframe/顶层窗口时写入同一 localStorage，由列表刷新后读取。 */
    try {
      var targetWin = win;
      if (!targetWin.WsSchedule) {
        var frames = targetWin.document.querySelectorAll("iframe");
        for (var fi = 0; fi < frames.length; fi++) {
          try {
            if (frames[fi].contentWindow && frames[fi].contentWindow.WsSchedule) {
              targetWin = frames[fi].contentWindow;
              break;
            }
          } catch (eFrame) {}
        }
      }
      if (targetWin.WsSchedule && targetWin.WsSchedule.importWorkbenchRecord) {
        targetWin.WsSchedule.importWorkbenchRecord(record);
        try { targetWin.dispatchEvent(new targetWin.Event("schedule-records-changed")); } catch (eEvent) {}
      }
    } catch (e) {}

    d.rows.forEach(function (r) {
      var o = state.orders.filter(function (x) { return x.no === r.no; })[0];
      if (!o) return;
      var s = o.specs.filter(function (x) { return x.spec === r.spec; })[0];
      if (s) s.scheduled = num(s.scheduled) + num(r.qty);
    });
    persistOrders();
    if (isWorkshopSchedule()) {
      /* 车间排产提交后直接回到列表页，不再展示成功提示页。 */
      closeSub();
      closeAll();
      return;
    }
    confirmedRecord = record;
    renderSub();
  }

  function onKeydown(e) {
    if (!root || !root.classList.contains("open") || e.key !== "Escape") return;
    if (state.picker || state.pickerGroup) { closePicker(); return; }
    var mask = root.querySelector("[data-role=submask]");
    if (mask && mask.classList.contains("open")) closeSub();
    else closeAll();
  }

  function onClick(e) {
    var trigger = e.target.closest && e.target.closest("[data-open-schedule], [data-open-workbench]");
    if (trigger) {
      e.preventDefault();
      var explicit = trigger.getAttribute("data-open-workbench");
      var source = trigger.getAttribute("data-source");
      var scenarioId = explicit || (source === "车间排产" ? "schedule" : "outsource");
      begin(scenarioId === "schedule" ? "schedule" : "outsource", {});
      return;
    }
    if (!root || !root.contains(e.target)) return;

    /* 日期范围弹窗：点击面板外部收起 */
    if (!e.target.closest('[data-role="range-pick"]')) setRangePop(false);

    /* 更换加工商弹窗：点击遮罩收起 */
    var pickerMask = e.target.closest('[data-role="picker-mask"]');
    if (pickerMask && e.target === pickerMask) { closePicker(); return; }

    var analysisMask = e.target.closest('[data-role="analysis-mask"]');
    if (analysisMask && e.target === analysisMask) { closeAnalysisModal(); return; }

    var viewBtn = e.target.closest("[data-view]");
    if (viewBtn) {
      state.view = viewBtn.getAttribute("data-view");
      state.analysisCleared = false;
      renderFull();
      return;
    }
    var riskBtn = e.target.closest("[data-risk]");
    if (riskBtn) {
      state.risk = riskBtn.getAttribute("data-risk");
      state.analysisCleared = false;
      renderFull();
      return;
    }

    var groupCard = e.target.closest(".sw-order[data-group-ids]");
    if (groupCard && !e.target.closest("button")) {
      if (e.target.matches('input[type="checkbox"]')) {
        toggleGroup(groupCard.getAttribute("data-group-ids"), e.target.checked);
      } else {
        toggleGroup(groupCard.getAttribute("data-group-ids"));
      }
      return;
    }

    var actionEl = e.target.closest("[data-action]");
    if (!actionEl || actionEl.disabled) return;
    var action = actionEl.getAttribute("data-action");
    if (action === "close-analysis") closeAnalysisModal();
    else if (action === "export-production") toast("已导出工序生产单（原型演示）");
    else if (action === "share-analysis") toast("已生成工序生产单分享链接（原型演示）");
    else if (action === "mail-analysis") toast("已打开邮件发送窗口（原型演示）");
    else if (action === "close-all") closeAll();
    else if (action === "close-sub") closeSub();
    else if (action === "finish-all") finishAll();
    else if (action === "query") applyQuery();
    else if (action === "reset") resetQuery();
    else if (action === "open-range") {
      var pop = root.querySelector('[data-role="range-pop"]');
      setRangePop(!!(pop && pop.hidden));
    } else if (action === "apply-range") applyRange();
    else if (action === "clear-range") clearRange();
    else if (action === "remove-row") removeRow(actionEl.getAttribute("data-row-key"));
    else if (action === "read-row") {
      var readHit = findRow(actionEl.getAttribute("data-row-key"));
      if (readHit) {
        var readPending = Math.max(0, num(readHit.s.qty) - num(readHit.s.scheduled));
        readHit.s.readPending = Math.max(0, Math.min(readPending, num(readHit.s.dispatchQty == null ? readPending : readHit.s.dispatchQty)));
        persistOrders();
        renderFull();
        toast("已读取派发数");
      }
    }
    else if (action === "swap-row") {
      state.picker = actionEl.getAttribute("data-row-key");
      state.pickerGroup = null;
      renderPicker();
    } else if (action === "swap-group") {
      state.picker = null;
      state.pickerGroup = actionEl.getAttribute("data-group");
      renderPicker();
    } else if (action === "close-picker") closePicker();
    else if (action === "pick-party") pickParty(actionEl.getAttribute("data-party"));
    else if (action === "clear-selection") {
      state.selectedByView[state.view] = {};
      state.analysisCleared = true;
      renderFull();
      toast("已清空选项");
    }
    else if (action === "check-all") {
      var allMap = selectionMap();
      filteredOrders().forEach(function (o) {
        if (orderPending(o) > 0) allMap[o.no] = true;
      });
      state.analysisCleared = false;
      renderFull();
    }
    else if (action === "check-none") {
      state.selectedByView[state.view] = {};
      state.analysisCleared = false;
      renderFull();
    }
    else if (action === "check-invert") {
      var invertMap = selectionMap();
      cardGroups(filteredOrders()).forEach(function (g) {
        var on = g.ids.length > 0 && g.ids.every(function (no) { return invertMap[no]; });
        g.ids.forEach(function (no) { invertMap[no] = !on; });
      });
      state.analysisCleared = false;
      renderFull();
    }
    else if (action === "delete-selection") { state.selectedByView[state.view] = {}; renderFull(); toast("已移除本次勾选"); }
    else if (action === "open-sub") openSub();
    else if (action === "toggle-group") {
      var customer = actionEl.getAttribute("data-customer");
      state.collapsed[customer] = !state.collapsed[customer];
      renderFull();
    } else if (action === "toggle-bom") {
      var bomKey = actionEl.getAttribute("data-bom-key");
      state.bomCollapsed[bomKey] = !state.bomCollapsed[bomKey];
      var bomNode = actionEl.closest(".sw-bom-node");
      if (bomNode) {
        var collapsed = !!state.bomCollapsed[bomKey];
        bomNode.classList.toggle("is-collapsed", collapsed);
        actionEl.classList.toggle("expanded", !collapsed);
        actionEl.setAttribute("aria-expanded", String(!collapsed));
      }
    } else if (action === "toggle-all-bom") {
      var shouldCollapse = actionEl.textContent.indexOf("全部收起") >= 0;
      var allNodes = bomTreeData();
      function setAll(nodes) {
        nodes.forEach(function (node) {
          if (node.children && node.children.length) {
            state.bomCollapsed[node.id] = shouldCollapse;
            setAll(node.children);
          }
        });
      }
      setAll(allNodes);
      var tree = root.querySelector('[data-role="bom-tree"]');
      if (tree) tree.innerHTML = bomTreeHtml();
      actionEl.textContent = shouldCollapse ? "全部展开" : "全部收起";
    } else if (action === "toggle-task") {
      var ti = Number(actionEl.getAttribute("data-product-index"));
      var task = state.draft && state.draft.products[ti];
      if (task) {
        task.collapsed = !task.collapsed;
        var group = actionEl.closest(".sw-task-group");
        var detail = group && group.querySelector(".sw-task-detail");
        if (detail) detail.hidden = task.collapsed;
        if (group) group.classList.toggle("is-collapsed", task.collapsed);
        actionEl.classList.toggle("expanded", !task.collapsed);
        actionEl.setAttribute("aria-expanded", String(!task.collapsed));
        actionEl.setAttribute("aria-label", task.collapsed ? "展开工序" : "收起工序");
        actionEl.title = actionEl.getAttribute("aria-label");
      }
    } else if (action === "generate-product") {
      var pi = Number(actionEl.getAttribute("data-product-index"));
      var p = state.draft && state.draft.products[pi];
      if (p) {
        var input = root.querySelector('[data-product-total="' + pi + '"]');
        if (input) {
          var requested = Math.round(num(input.value));
          if (requested > p.pending) {
            toast("「" + p.spec + "」总排产量不能超过待排产 " + p.pending + " 件", true);
            input.value = Math.round(p.total);
            return;
          }
          p.total = requested;
        }
        var result = generateProduct(p, state.draft.rows);
        if (!result.ok) { toast(result.message, true); return; }
        renderSub();
        toast("已生成「" + p.name + " / " + p.spec + "」的工序排产");
      }
    } else if (action === "generate-all") {
      if (generateAll()) { renderSub(); toast("已按 BOM 生成全部工序"); }
    } else if (action === "confirm") confirmSchedule();
  }

  function onInput(e) {
    var el = e.target;
    if (el.matches("[data-row-requirement]")) {
      updateRowField(el.getAttribute("data-row-requirement"), "requirement", el.value);
      return;
    }
    if (el.matches("[data-row-dispatch]")) {
      updateRowField(el.getAttribute("data-row-dispatch"), "dispatchQty", el.value);
      return;
    }
    if (el.matches("[data-row-eta]")) {
      var etaHit = findRow(el.getAttribute("data-row-eta"));
      if (etaHit) { etaHit.s.etaDate = el.value; persistOrders(); }
      return;
    }
    if (el.matches("[data-product-total]") && state.draft) {
      var productIndex = Number(el.getAttribute("data-product-total"));
      var editedProduct = state.draft.products[productIndex];
      if (editedProduct) {
        var requested = Math.max(0, Math.min(editedProduct.pending, num(el.value)));
        if (num(el.value) > editedProduct.pending || num(el.value) < 0) el.value = requested;
        editedProduct.total = requested;
        var rowTotal = state.draft.rows.filter(function (r) {
          return r.code === editedProduct.code && r.spec === editedProduct.spec;
        });
        if (requested <= 0) rowTotal.forEach(function (r) { r.qty = 0; });
        else distribute(editedProduct, rowTotal);
        refreshDraftMetrics();
      }
      return;
    }
    if (el.matches("[data-workshop-qty]") && state.draft) {
      var wParts = el.getAttribute("data-workshop-qty").split("|");
      var wProduct = state.draft.products[Number(wParts[0])];
      var wMi = wParts[1] === "" ? null : Number(wParts[1]);
      var wGroup = wProduct && groupedOperations(tableOperations(wProduct, wMi))[Number(wParts[2])];
      if (wGroup) {
        var wQty = num(el.value);
        wGroup.items.forEach(function (item) { item.op.qty = wQty; });
        var wRowKey = wParts[0] + "|" + wParts[1] + "|" + wParts[2];
        root.querySelectorAll('[data-workshop-row="' + wRowKey + '"]').forEach(function (rowEl) {
          var nextTotal = rowEl.querySelector('[data-role="op-total"]');
          if (nextTotal) nextTotal.textContent = Math.round(wQty);
        });
        var wStats = root.querySelector('[data-role="task-stats"]');
        if (wStats) wStats.innerHTML = taskStatsHtml(true);
      }
      return;
    }
    if (el.matches("[data-op-qty]") && state.draft) {
      var opParts = el.getAttribute("data-op-qty").split("|");
      var opProduct = state.draft.products[Number(opParts[0])];
      var operation = opProduct && opProduct.operations[Number(opParts[1])];
      if (operation) {
        operation.qty = num(el.value);
        var row = el.closest("tr");
        var totalEl = row && row.querySelector('[data-role="op-total"]');
        if (totalEl) totalEl.textContent = Math.round(operation.qty);
        var stats = root.querySelector('[data-role="task-stats"]');
        if (stats) stats.innerHTML = taskStatsHtml(true);
      }
      return;
    }
    if (el.matches("[data-material-op-qty]") && state.draft) {
      var mParts = el.getAttribute("data-material-op-qty").split("|");
      var mProduct = state.draft.products[Number(mParts[0])];
      var material = mProduct && mProduct.materials && mProduct.materials[Number(mParts[2])];
      var mOperation = material && material.operations[Number(mParts[1])];
      if (mOperation) {
        mOperation.qty = num(el.value);
        var mRow = el.closest("tr");
        var mTotal = mRow && mRow.querySelector('[data-role="op-total"]');
        if (mTotal) mTotal.textContent = Math.round(mOperation.qty);
      }
      return;
    }
    if (el.matches("[data-row-qty]") && state.draft) {
      var ri = Number(el.getAttribute("data-row-qty"));
      var row = state.draft.rows[ri];
      if (!row) return;
      var rawValue = num(el.value);
      var value = Math.max(0, Math.min(row.pending, rawValue));
      if (rawValue > row.pending || rawValue < 0) el.value = value;
      row.qty = value;
      var pi = state.draft.products.findIndex(function (p) { return p.code === row.code; });
      if (pi >= 0) {
        var p = state.draft.products[pi];
        p.total = sum(state.draft.rows.filter(function (r) { return r.code === p.code; }), function (r) { return r.qty; });
        var totalInput = root.querySelector('[data-product-total="' + pi + '"]');
        if (totalInput) totalInput.value = Math.round(p.total);
        p.operations.forEach(function (op) { op.qty = p.total; });
        root.querySelectorAll('[data-op-qty^="' + pi + '|"]').forEach(function (input) {
          input.value = Math.round(p.total);
        });
      }
      var foot = root.querySelector(".sw-dialog-foot");
      if (foot) foot.outerHTML = dialogFootHtml();
    }
  }

  function onChange(e) {
    var el = e.target;
    if (el.matches("[data-row-dispatch]")) {
      var hit = findRow(el.getAttribute("data-row-dispatch"));
      if (hit) {
        var pending = Math.max(0, num(hit.s.qty) - num(hit.s.scheduled));
        el.value = Math.max(0, Math.min(pending, num(hit.s.dispatchQty == null ? pending : hit.s.dispatchQty)));
      }
      return;
    }
    if (el.matches("[data-view]")) return;
    if (el.matches('[data-role="schedule-date"]')) {
      if (scenario.dateLocked) {
        state.scheduleDate = today();
        el.value = state.scheduleDate;
        toast("今日排产仅支持当天新增");
        return;
      }
      state.scheduleDate = el.value || today();
      var other = root.querySelectorAll('[data-role="schedule-date"]');
      other.forEach(function (x) { if (x !== el) x.value = state.scheduleDate; });
    } else if (el.matches("[data-task-mode]")) {
      var modeParts = el.getAttribute("data-task-mode").split(":");
      var modeProduct = state.draft && state.draft.products[Number(modeParts[0])];
      if (modeProduct) {
        var modeMi = modeParts.length > 1 ? Number(modeParts[1]) : null;
        var modeOwner = modeMi == null ? modeProduct : (modeProduct.materials && modeProduct.materials[modeMi]);
        if (modeOwner) {
          modeOwner.taskMode = el.value === "workshop" ? "workshop" : "process";
          if (modeOwner.taskMode === "workshop") syncWorkshopOps(modeProduct, modeMi);
          renderTaskScroll();
          var modeStats = root.querySelector('[data-role="task-stats"]');
          if (modeStats) modeStats.innerHTML = taskStatsHtml();
        }
      }
    } else if (el.matches("[data-op-workshop]")) {
      var parts = el.getAttribute("data-op-workshop").split("|");
      var p = state.draft.products[Number(parts[0])];
      var op = p && p.operations[Number(parts[1])];
      if (op) op.workshop = el.value;
      if (p && p.taskMode === "workshop") {
        syncWorkshopOps(p, null);
        renderTaskScroll();
      }
      var stats = root.querySelector('[data-role="task-stats"]');
      if (stats) stats.innerHTML = taskStatsHtml();
    } else if (el.matches("[data-material-op-workshop]")) {
      var mp = el.getAttribute("data-material-op-workshop").split("|");
      var materialProduct = state.draft.products[Number(mp[0])];
      var material = materialProduct && materialProduct.materials && materialProduct.materials[Number(mp[2])];
      var materialOp = material && material.operations[Number(mp[1])];
      if (materialOp) materialOp.workshop = el.value;
      if (material && material.taskMode === "workshop") {
        syncWorkshopOps(materialProduct, Number(mp[2]));
        renderTaskScroll();
      }
    } else if (el.matches("[data-op-spec]")) {
      var sp = el.getAttribute("data-op-spec").split("|");
      var prod = state.draft.products[Number(sp[0])];
      var operation = prod && prod.operations[Number(sp[1])];
      if (operation) operation.spec = el.value;
    }
  }

  var TEMPLATE =
    '<div class="sw-full" role="dialog" aria-modal="true" aria-label="添加排产">' +
      '<header class="sw-top"><div class="sw-title-row"><div class="sw-brand">' +
        '<span class="sw-logo">' + icon("grid") + "</span><div><h1 data-role=\"wb-title\">" + esc(scenario.title) + "</h1><small data-role=\"wb-subtitle\">" + esc(scenario.subtitle) + "</small></div></div>" +
        '<div class="sw-segment" role="tablist">' +
          '<button type="button" data-view="order" class="on">按订单</button>' +
          '<button type="button" data-view="product">按产品</button>' +
          '<button type="button" data-view="customer" data-role="party-tab">按' + esc(scenario.partyLabel) + '</button></div>' +
        '<div class="sw-top-right"><label class="sw-date-box"><span data-role="wb-date-label">' + esc(scenario.dateLabel) + '</span> <input type="date" data-role="schedule-date"' + (scenario.dateLocked ? ' readonly aria-readonly="true" title="今日排产仅支持当天新增"' : "") + '></label>' +
        '<button type="button" class="sw-close-x" data-action="close-all" aria-label="关闭">×</button></div></div>' +
        '<div class="sw-filters" data-role="filters">' +
          '<input data-query="name" placeholder="产品名称" aria-label="产品名称">' +
          '<input data-query="code" placeholder="产品编码" aria-label="产品编码">' +
          '<input data-query="no" placeholder="系统单号" aria-label="系统单号">' +
          '<input data-query="spec" data-role="spec-filter" placeholder="产品规格" aria-label="产品规格">' +
          '<div class="sw-range-duo" data-role="range-legacy"><input data-query="from" type="text" placeholder="开始日期" onfocus="this.type=\'date\'" onblur="if(!this.value)this.type=\'text\'" aria-label="交货开始日期"><span class="sw-range-sep">—</span><input data-query="to" type="text" placeholder="结束日期" onfocus="this.type=\'date\'" onblur="if(!this.value)this.type=\'text\'" aria-label="交货结束日期"></div>' +
          '<div class="sw-range-pick" data-role="range-pick">' +
            '<button type="button" class="sw-range-trigger" data-action="open-range" aria-haspopup="dialog">' +
              '<span data-role="range-text">开始日期 — 结束日期</span>' + icon("calendar") + "</button>" +
            '<div class="sw-range-pop" data-role="range-pop" role="dialog" aria-label="选择交货日期范围">' +
              '<div class="sw-range-pop-row">' +
                '<label>开始日期<input type="date" data-range="from" aria-label="交货开始日期"></label>' +
                '<label>结束日期<input type="date" data-range="to" aria-label="交货结束日期"></label>' +
              "</div>" +
              '<div class="sw-range-pop-foot"><button type="button" class="sw-btn sw-btn-sm" data-action="clear-range">清空</button>' +
              '<button type="button" class="sw-btn sw-btn-primary sw-btn-sm" data-action="apply-range">确定</button></div>' +
            "</div></div>" +
          '<select data-query="category" class="sw-category" aria-label="产品分类"><option value="">产品分类</option><option>手链</option><option>吊坠</option><option>配件</option></select>' +
          '<select data-query="party" class="sw-party-select" aria-label="加工商" hidden><option value="">加工商</option></select>' +
          '<div class="sw-filter-actions"><button type="button" class="sw-btn" data-action="reset">重置</button>' +
          '<button type="button" class="sw-btn sw-btn-primary" data-action="query">' + icon("search") + "搜索</button></div>" +
        "</div></header>" +
      '<main class="sw-workspace">' +
        '<section class="sw-panel sw-order-panel"><div class="sw-panel-head"><h2 data-role="order-panel-title">待排产</h2><div class="sw-stat-tabs">' +
          '<button type="button" class="sw-stat on" data-risk="all">合计 <b data-count="all">0</b> 笔</button>' +
          '<button type="button" class="sw-stat warn" data-risk="urgent"><span class="dot"></span>临期 <b data-count="urgent">0</b> 笔</button>' +
          '<button type="button" class="sw-stat danger" data-risk="overdue"><span class="dot"></span>逾期 <b data-count="overdue">0</b> 笔</button>' +
        "</div></div>" +
        '<div class="sw-list-tools" data-role="check-tools">' +
          '<button type="button" class="sw-btn sw-btn-sm" data-action="check-all" data-role="check-all">全选</button>' +
          '<button type="button" class="sw-btn sw-btn-sm" data-action="check-none">全取消</button>' +
          '<button type="button" class="sw-btn sw-btn-sm" data-action="check-invert">反选</button>' +
        "</div>" +
        '<div class=\"sw-panel-body\" data-role=\"order-list\"></div></section>' +
        '<section class="sw-panel"><div class="sw-panel-head sw-analysis-head"><h2 data-role="analysis-title">排产分析</h2>' +
          '<button type="button" class="sw-btn sw-btn-sm" data-action="clear-selection">清空选项</button></div>' +
          '<div class="sw-analysis-scroll" data-role="analysis"></div></section>' +
      "</main>" +
      '<footer class="sw-bottom"><button type="button" class="sw-icon-btn" data-action="delete-selection" title="移除勾选">' + icon("trash") + "</button>" +
        '<div class="sw-warning" data-role="warning"></div><div class="sw-selection-info" data-role="selection-info"></div>' +
        '<div class="sw-bottom-actions"><button type="button" class="sw-btn" data-action="close-all">关闭</button>' +
        '<button type="button" class="sw-btn sw-btn-primary" data-action="open-sub" data-role="wb-add">' + icon("plus") + esc(scenario.title) + "</button></div></footer>" +
      '<div class="sw-submask" data-role="submask" aria-hidden="true"><div class="sw-dialog" data-role="dialog" role="dialog" aria-modal="true" aria-label="新增车间排产"></div></div>' +
      '<div class="sw-toast" data-role="toast" role="status"></div>' +
    "</div>";

  function ensureCss() {
    if (!doc.getElementById("schedule-workbench-css")) {
      var link = doc.createElement("link");
      link.id = "schedule-workbench-css";
      link.rel = "stylesheet";
      link.href = new URL("schedule-workbench.css?v=20261217-sched16", SCRIPT_BASE).href;
      doc.head.appendChild(link);
    }
  }

  var analysisRoot = null;

  function closeAnalysisModal() {
    var node = analysisRoot;
    if (!node) return;
    analysisRoot = null;
    if (root === node) root = null;
    node.removeEventListener("click", onClick);
    node.removeEventListener("input", onInput);
    node.removeEventListener("change", onChange);
    if (node.parentNode) node.parentNode.removeChild(node);
    doc.removeEventListener("keydown", onAnalysisKeydown, true);
    state.picker = null;
    state.pickerGroup = null;
    var body = doc.body;
    if (body && body.__swPrevOverflow != null) {
      body.style.overflow = body.__swPrevOverflow;
      delete body.__swPrevOverflow;
    }
  }

  function onAnalysisKeydown(e) {
    if (e.key !== "Escape" || !analysisRoot) return;
    if (state.picker || state.pickerGroup) { closePicker(); return; }
    closeAnalysisModal();
  }

  /* 工序派发页【生产单】：以选中产品卡的加工商生成一张只读工序生产单。 */
  function openAnalysisModal() {
    var party = "";
    var maker = "";
    try {
      var P = window.ProcessProductCards;
      if (P && P.groups && P.groups.length) {
        var group = P.groups[P.getSelectedIndex ? P.getSelectedIndex() : 0] || P.groups[0];
        if (group) { party = group.contractor || ""; maker = group.person || ""; }
      }
    } catch (e) { /* 没有产品卡上下文时回退到第一组加工商 */ }
    try {
      if (win.parent && win.parent.document) {
        var parentDoc = win.parent.document;
        if (parentDoc !== doc && parentDoc.body) { doc = parentDoc; win = win.parent; }
      }
    } catch (e) { /* 跨域或不可访问时留在当前文档 */ }
    if (analysisRoot) closeAnalysisModal();
    scenario = SCENARIOS.outsource;
    state.orders = loadOrders();
    state.analysisCleared = false;
    state.picker = null;
    state.pickerGroup = null;
    var allRows = analysisRowList(state.orders);
    if (!party || !allRows.some(function (r) { return r.party === party; })) {
      party = allRows.length ? allRows[0].party : "";
    }
    ensureCss();
    var node = doc.createElement("div");
    node.id = "schedule-analysis-modal-root";
    node.className = "sw-root open";
    node.setAttribute("data-scenario", "outsource");
    node.innerHTML = '<div class="sw-analysis-modal-mask" data-role="analysis-mask">' +
        '<section class="sw-analysis-modal" role="dialog" aria-modal="true" aria-label="工序生产单">' +
          '<header class="sw-analysis-modal-head">' +
            '<div class="sw-analysis-modal-actions">' +
              '<button type="button" class="sw-btn" data-action="export-production">导出生产单</button>' +
              '<button type="button" class="sw-btn" data-action="share-analysis">分享</button>' +
              '<button type="button" class="sw-btn" data-action="mail-analysis">发邮件</button>' +
            "</div>" +
            "<h2>工序生产单</h2>" +
            '<button type="button" class="sw-analysis-modal-close" data-action="close-analysis" aria-label="关闭">×</button>' +
          "</header>" +
          '<div class="sw-analysis-scroll" data-role="analysis"></div>' +
          '<div class="sw-toast" data-role="toast" role="status"></div>' +
        "</section></div>";
    doc.body.appendChild(node);
    analysisRoot = node;
    root = node;
    node.querySelector('[data-role="analysis"]').innerHTML = productionOrderHtml(state.orders, party, maker);
    node.addEventListener("click", onClick);
    node.addEventListener("input", onInput);
    node.addEventListener("change", onChange);
    doc.addEventListener("keydown", onAnalysisKeydown, true);
    var body = doc.body;
    if (body && body.__swPrevOverflow == null) {
      body.__swPrevOverflow = body.style.overflow || "";
      body.style.overflow = "hidden";
    }
    return node;
  }

  function mount() {
    if (root) return root;
    try {
      if (win.parent && win.parent.document) {
        var parentDoc = win.parent.document;
        if (parentDoc !== doc && parentDoc.body) {
          doc = parentDoc;
          win = win.parent;
        }
      }
    } catch (e) { /* 跨域或不可访问时留在当前文档 */ }

    var old = doc.getElementById("schedule-workbench-root");
    if (old) old.remove();
    root = doc.createElement("div");
    root.id = "schedule-workbench-root";
    root.className = "sw-root";
    root.setAttribute("data-scenario", scenario.id);
    root.innerHTML = TEMPLATE;
    doc.body.appendChild(root);

    ensureCss();

    root.querySelectorAll('[data-role="schedule-date"]').forEach(function (input) {
      input.value = state.scheduleDate;
    });
    /* 点击统一在 document 捕获阶段代理，兼容组件挂到顶层文档后的 iframe 入口；
       这里不再向 root 额外绑定，避免一次点击执行两次。 */
    root.addEventListener("input", onInput);
    root.addEventListener("change", onChange);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-query]")) applyQuery();
    });
    if (doc !== document) {
      doc.addEventListener("click", onClick, true);
      doc.addEventListener("keydown", onKeydown, true);
    }
    return root;
  }

  function begin(scenarioId, opts) {
    scenario = SCENARIOS[scenarioId] || SCENARIOS.schedule;
    options = opts || {};
    mount();
    root.setAttribute("data-scenario", scenario.id);
    if (options.scheduleDate) {
      state.scheduleDate = options.scheduleDate;
    } else if (scenario.dateLocked || scenario.id === "schedule") {
      state.scheduleDate = today();
    }
    state.orders = loadOrders();
    state.analysisCleared = false;
    confirmedRecord = null;
    state.draft = null;
    root.classList.add("open");
    var full = root.querySelector(".sw-full");
    var heading = root.querySelector('[data-role="wb-title"]');
    var subtitle = root.querySelector('[data-role="wb-subtitle"]');
    var dateLabel = root.querySelector('[data-role="wb-date-label"]');
    var addBtn = root.querySelector('[data-role="wb-add"]');
    var dialog = root.querySelector('[data-role="dialog"]');
    if (full) full.setAttribute("aria-label", scenario.title);
    if (heading) heading.textContent = scenario.title;
    if (subtitle) subtitle.textContent = scenario.subtitle;
    if (dateLabel) dateLabel.textContent = scenario.dateLabel;
    if (addBtn) addBtn.innerHTML = icon("plus") + esc(scenario.title);
    if (dialog) dialog.setAttribute("aria-label", scenario.subTitle);
    var partyTab = root.querySelector('[data-role="party-tab"]');
    if (partyTab) partyTab.textContent = "按" + scenario.partyLabel;
    var orderTitle = root.querySelector('[data-role="order-panel-title"]');
    if (orderTitle) orderTitle.textContent = "待" + verb();
    var analysisTitle = root.querySelector('[data-role="analysis-title"]');
    if (analysisTitle) analysisTitle.textContent = verb() + "分析";
    var specFilter = root.querySelector('[data-role="spec-filter"]');
    var legacyRange = root.querySelector('[data-role="range-legacy"]');
    var rangePick = root.querySelector('[data-role="range-pick"]');
    var filters = root.querySelector('[data-role="filters"]');
    if (specFilter) specFilter.hidden = !scenario.showSpecFilter;
    if (legacyRange) legacyRange.hidden = !!scenario.dateRangePicker;
    if (rangePick) {
      rangePick.hidden = !scenario.dateRangePicker;
      var pop = rangePick.querySelector('[data-role="range-pop"]');
      if (pop) pop.hidden = true;
    }
    if (filters) filters.classList.toggle("is-picker", !!scenario.dateRangePicker);
    /* 委外场景把“产品分类”替换为“加工商”下拉 */
    var isOutsource = scenario.partyField === "processor";
    var categorySelect = root.querySelector('[data-query="category"]');
    var partySelect = root.querySelector('[data-query="party"]');
    if (categorySelect) categorySelect.hidden = isOutsource;
    if (partySelect) {
      partySelect.hidden = !isOutsource;
      partySelect.innerHTML = '<option value="">加工商</option>' + partyOptions().map(function (p) {
        return '<option value="' + attr(p) + '">' + esc(p) + "</option>";
      }).join("");
      state.query.party = "";
      partySelect.value = "";
    }
    syncRangeText();
    if (doc.body.__swPrevOverflow == null) doc.body.__swPrevOverflow = doc.body.style.overflow;
    doc.body.style.overflow = "hidden";
    var dateInputs = root.querySelectorAll('[data-role="schedule-date"]');
    dateInputs.forEach(function (el) {
      el.value = state.scheduleDate;
      if (scenario.dateLocked) {
        el.readOnly = true;
        el.setAttribute("aria-readonly", "true");
        el.title = "今日排产仅支持当天新增";
      } else {
        el.readOnly = false;
        el.removeAttribute("aria-readonly");
        el.removeAttribute("title");
      }
    });
    renderFull();
  }

  function makeApi(scenarioId) {
    return {
      version: VERSION,
      scenario: scenarioId,
      open: function (opts) { begin(scenarioId, opts); },
      close: closeAll,
      closeSub: closeSub,
      toast: toast,
      getRecords: function () {
        try { return JSON.parse(win.localStorage.getItem(RECORD_KEY) || "[]"); } catch (e) { return []; }
      },
      reloadOrders: function () {
        state.orders = loadOrders();
        renderFull();
        if (state.draft) {
          state.draft = buildDraft();
          if (state.draft) generateAll();
          renderSub();
        }
      },
      data: state
    };
  }

  /* 两个独立入口：添加排产与添加委外任务。共用内核，但配置、入口和数据来源分开。 */
  window.ScheduleWorkbench = makeApi("schedule");
  window.WorkbenchEngine = {
    scenarios: SCENARIOS,
    open: begin,
    close: closeAll,
    openAnalysis: openAnalysisModal,
    closeAnalysis: closeAnalysisModal
  };
  /* 点击代理在 mount() 中按最终挂载文档绑定一次；
     iframe 入口由当前文档的监听器首次唤起，顶层文档负责后续弹层交互。 */
  if (win === window) document.addEventListener("click", onClick, true);

  if (document.body && document.body.getAttribute("data-schedule-workbench") === "auto") {
    var autoScenario = document.body.getAttribute("data-workbench") ||
      (document.body.getAttribute("data-source") === "工序派发" ? "outsource" : "schedule");
    begin(autoScenario, {});
  }
})();
