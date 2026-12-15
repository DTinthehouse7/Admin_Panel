/* 四页卡片 → 详情联动：每张卡片带独立数据，点击后右侧信息、统计与明细整体切换 */
(function () {
  "use strict";

  var page = document.documentElement.getAttribute("data-page");
  var detail = document.getElementById("detail");

  /* 处理信息：展开/收起单条处理的完整字段 */
  if (detail) {
    detail.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-biz-detail]");
      if (btn) {
        var idx = btn.getAttribute("data-biz-detail");
        var row = detail.querySelector('[data-biz-detail-row="' + idx + '"]');
        if (row) row.hidden = !row.hidden;
        return;
      }
      /* 交货信息：单击「总交货件数」打开总交货数量明细 */
      if (e.target.closest("[data-delivery-total]")) {
        e.preventDefault();
        if (window.protoOpenDialog) window.protoOpenDialog("dlg-delivery-total");
      }
    });
  }

  var TABS = {
    "customer-order": [["basic", "基本信息"], ["delivery", "交货信息"], ["process", "处理信息"], ["return", "退货信息"], ["logs", "操作日志"]],
    "dispatch-order": [["basic", "基本信息"], ["cancel", "取消派发"], ["production", "生产信息"], ["logs", "操作日志"]],
    "workshop-produce": [["basic", "基本信息"], ["records", "调产记录"], ["logs", "操作日志"]],
    "process-dispatch": [["basic", "基本信息"], ["ship", "发货信息"], ["receive", "收货信息"], ["cancel", "取消记录"], ["logs", "操作日志"]]
  };

  var ACTS = {
    "customer-order": [["取消审核", "取消审核"], ["取消订单", "取消订单"]],
    "dispatch-order": [["生产单", "查看生产单", 1], ["取消派发", "取消派发"], ["取消审核", "取消审核"]],
    "workshop-produce": [["编辑", "编辑排产单", 1]],
    "process-dispatch": [["生产单", "查看生产单", 1], ["取消发货", "取消发货"], ["取消审核", "取消审核"]]
  };

  var EMPTY = {
    "customer-order": { dispatch: "暂无派发信息", delivery: "暂无交货信息", cancel: "暂无取消记录", return: "暂无退货信息", logs: "暂无操作日志" },
    "dispatch-order": { cancel: "暂无取消记录", production: "暂无生产信息", logs: "暂无操作日志" },
    "workshop-produce": { records: "暂无调产记录", logs: "暂无操作日志" },
    "process-dispatch": { ship: "暂无发货信息", receive: "暂无收货信息", cancel: "暂无取消记录", logs: "暂无操作日志" }
  };

  var DATA = {
    "customer-order": [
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
    ],

    "dispatch-order": [
      {
        no: "JSGPC202612040003", person: "张三", date: "2026-12-04", contractor: "深圳市安盛华首饰制造有限公司",
        audit: "已审核", delivery: "未完成", stats: [500, 0, 0, 500, 0, 0, 0],
        rows: [{ dispatchNo: "PJ3000162556", custNo: "PJ30001", code: "PJ30001", name: "270196迪士尼转运珠黄金吊坠", spec: "无", qty: 500 }]
      },
      {
        no: "JSGPC202612030004", person: "李四", date: "2026-12-03", contractor: "深圳市金宝盈珠宝首饰有限公司",
        audit: "已审核", delivery: "部分交货", stats: [100, 0, 40, 60, 0, 0, 0],
        rows: [{ dispatchNo: "JS20261203004", custNo: "160128A", code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 100 }]
      },
      {
        no: "JSGPC202612030003", person: "张三", date: "2026-12-03", contractor: "深圳市金宝盈珠宝首饰有限公司",
        audit: "已审核", delivery: "已完成", stats: [100, 0, 100, 0, 0, 0, 0],
        rows: [{ dispatchNo: "JS20261203003", custNo: "120069A", code: "120069", name: "CNC车花喷星耳饰", spec: "宽:10.7毫米", qty: 100 }]
      },
      {
        no: "JSGPC202612030002", person: "王五", date: "2026-12-03", contractor: "深圳市金宝盈珠宝首饰有限公司",
        audit: "已审核", delivery: "部分交货", stats: [100, 0, 20, 80, 0, 0, 0],
        rows: [{ dispatchNo: "JS20261203002", custNo: "120066", code: "120066", name: "黄金转运珠吊坠", spec: "直径:8毫米", qty: 100 }]
      },
      {
        no: "JSGPC202612030001", person: "李四", date: "2026-12-03", contractor: "深圳市金宝盈珠宝首饰有限公司",
        audit: "已审核", delivery: "未完成", stats: [100, 0, 0, 100, 0, 0, 0],
        rows: [{ dispatchNo: "JS20261203001", custNo: "20261200526", code: "20261200526", name: "黄金素圈戒指", spec: "圈口:17号", qty: 100 }]
      },
      {
        no: "JSGPC202612020002", person: "王五", date: "2026-12-02", contractor: "深圳市金宝盈珠宝首饰有限公司",
        audit: "已驳回", delivery: "未完成", stats: [100, 0, 0, 100, 0, 0, 0],
        rows: [{ dispatchNo: "JS20261202002", custNo: "120042", code: "120042", name: "3D硬金生肖吊坠", spec: "高度:18毫米", qty: 100 }]
      }
    ],

    "workshop-produce": [
      {
        no: "PC202612030003", person: "张三", date: "2026-12-03",
        workshops: [{ name: "打钉车间", count: 100 }],
        diff: [0, 0, 0], mat: [0, 0, 0],
        products: [{
          code: "120069-CNC车花喷星耳饰", spec: "宽:10.7毫米 * 长度:15.32毫米 * 高度:13毫米", thumb: "CNC<br>车花",
          groups: [{ ws: "打钉车间", proc: "打钉", rows: [{ proc: "打钉", qty: 100, done: 8 }] }]
        }]
      },
      {
        no: "PC202612030002", person: "李四", date: "2026-12-03",
        workshops: [{ name: "修蜡车间", count: 120 }],
        diff: [20, 50, 30], mat: [10, 60, 30],
        products: [{
          code: "160128-古法金圆满手镯", spec: "圈口:56毫米 * 宽度:4.2毫米", thumb: "古法<br>金",
          groups: [{ ws: "修蜡车间", proc: "修蜡", rows: [{ proc: "修蜡", qty: 120, done: 45 }] }]
        }]
      },
      {
        no: "PC202612030001", person: "张三", date: "2026-12-03",
        workshops: [{ name: "压光车间", count: 96 }],
        diff: [10, 30, 60], mat: [0, 20, 80],
        products: [{
          code: "120066-黄金转运珠吊坠", spec: "直径:8毫米", thumb: "转运<br>珠",
          groups: [{ ws: "压光车间", proc: "压光", rows: [{ proc: "压光", qty: 96, done: 30 }] }]
        }]
      }
    ],

    "process-dispatch": [
      {
        no: "GXPF202612040003", person: "张三", date: "2026-12-04", contractor: "深圳市一佳珠宝有限公司",
        orderNo: "20261200526120005",
        stats: [100, 0, 100, 0, 0],
        rows: [{ code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "无", req: "", proc: "红蜡3D打印", procSeq: 1, qty: 100, returned: 0, due: "2026-12-04" }]
      },
      {
        no: "GXPF202612040001", person: "李四", date: "2026-12-04", contractor: "深圳市金宝盈珠宝首饰有限公司",
        stats: [100, 20, 80, 0, 0],
        rows: [{ code: "PJ30003", name: "120069 CNC车花喷星耳饰", spec: "宽:10.7毫米", req: "", proc: "车花", procSeq: 2, qty: 100, returned: 20, due: "2026-12-05" }]
      },
      {
        no: "GXPF202612030001", person: "张三", date: "2026-12-03", contractor: "深圳市金宝盈珠宝首饰有限公司",
        orderNo: "20261200526120005",
        stats: [100, 40, 60, 0, 0],
        rows: [{ code: "PJ30004", name: "160128 古法金圆满手镯", spec: "圈口:56毫米", req: "", proc: "执模", procSeq: 1, qty: 100, returned: 40, due: "2026-12-06" }]
      },
      {
        no: "GXPF202612020001", person: "王五", date: "2026-12-02", contractor: "深圳市金宝盈珠宝首饰有限公司",
        stats: [100, 100, 0, 0, 0],
        rows: [{ code: "PJ30005", name: "120066 黄金转运珠吊坠", spec: "直径:8毫米", req: "", proc: "打钉", procSeq: 1, qty: 100, returned: 100, due: "2026-12-04" }]
      },
      {
        no: "GXPF202612030002", person: "李四", date: "2026-11-30", contractor: "深圳市金宝盈珠宝首饰有限公司",
        stats: [100, 30, 70, 0, 0],
        rows: [{ code: "PJ30006", name: "20261200526 黄金素圈戒指", spec: "圈口:17号", req: "", proc: "修蜡", procSeq: 1, qty: 100, returned: 30, due: "2026-12-07" }]
      },
      {
        no: "GXPF202611260012", person: "王五", date: "2026-11-28", contractor: "深圳市金宝盈珠宝首饰有限公司",
        stats: [100, 60, 40, 0, 0],
        rows: [{ code: "PJ30007", name: "120042 3D硬金生肖吊坠", spec: "高度:18毫米", req: "", proc: "打砂", procSeq: 1, qty: 100, returned: 60, due: "2026-12-08" }]
      },
      {
        no: "GXPF202611250002", person: "张三", date: "2026-11-25", contractor: "深圳市金宝盈珠宝首饰有限公司",
        stats: [100, 10, 90, 0, 0],
        rows: [{ code: "PJ30008", name: "120069 CNC车花耳饰", spec: "宽:10.7毫米", req: "", proc: "压光", procSeq: 3, qty: 100, returned: 10, due: "2026-12-09" }]
      },
      {
        no: "GXPF202611250001", person: "李四", date: "2026-11-25", contractor: "深圳市金宝盈珠宝首饰有限公司",
        stats: [100, 80, 20, 0, 0],
        rows: [{ code: "PJ30009", name: "160128 古法金手镯", spec: "圈口:58毫米", req: "", proc: "电镀", procSeq: 4, qty: 100, returned: 80, due: "2026-12-10" }]
      }
    ]
  };

  /* 生产订单演示数据：为部分订单补派发状态与当前工序，便于查看生产看板效果 */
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

  /* 订单 20261200526120005 已与车间排产单 42152050526120196 / 42152050526120197 关联：
   * 老缓存里还是「11 件待审核」，这里升级为 270 件已审核，与两张排产单数量（130 + 140）保持一致 */
  var LINKED_SCHEDULE_ORDER = {
    no: "20261200526120005",
    due: "2026-12-06",
    note: "已排产：车间 2 张 + 委外 2 张",
    stats: [470, 0, 470, 0, 470, 0, 0, 0],
    rows: [
      { custCode: "/", code: "160128", name: "古法金圆满手镯", spec: "圈口:56毫米", qty: 230, done: 75, due: "2026-12-06" },
      { custCode: "/", code: "PJ30002", name: "270196迪士尼转运珠黄金吊坠", spec: "宽:12.7毫米", qty: 240, done: 100, due: "2026-12-06" }
    ],
    /* 车间排产 2 张（内部）+ 工序派发 2 张（委外），合计 470 件，与订单件数一致 */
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
    o.rows = JSON.parse(JSON.stringify(LINKED_SCHEDULE_ORDER.rows));
    o.scheduleTasks = JSON.parse(JSON.stringify(LINKED_SCHEDULE_ORDER.scheduleTasks));
    return true;
  }

  /* 客户订单接入共享数据层：首次用示例数据初始化，之后以本地数据为准 */
  if (page === "customer-order" && window.ProtoStore) {
    DATA[page] = window.ProtoStore.ensure(DATA[page]).orders;
    var seeded = ensureLinkedScheduleOrder(DATA[page]);
    if (ensureRowProgress(DATA[page])) seeded = true;
    if (injectBizDemo(DATA[page])) seeded = true;
    if (ensureDemoProduction(DATA[page])) seeded = true;
    if (seeded) window.ProtoStore.saveOrders(DATA[page]);
  }

  /* 生产订单独立页没有 customer-order 数据脚本，用同一份演示订单初始化共享层 */
  if (!page && document.getElementById("poCardList") && window.ProtoStore) {
    var poSeed = JSON.parse(JSON.stringify(DATA["customer-order"] || []));
    var poOrders = window.ProtoStore.orders();
    if (!poOrders.length) {
      ensureLinkedScheduleOrder(poSeed);
      ensureRowProgress(poSeed);
      injectBizDemo(poSeed);
      ensureDemoProduction(poSeed);
      window.ProtoStore.ensure(poSeed);
      window.ProtoStore.saveOrders(poSeed);
    } else {
      /* 老缓存只有少量订单时，补齐缺失的演示订单，保证生产看板能覆盖各状态 */
      var poMissing = poSeed.filter(function (o) {
        return !poOrders.some(function (x) { return x.no === o.no; });
      });
      if (poMissing.length) {
        ensureRowProgress(poMissing);
        injectBizDemo(poMissing);
        ensureDemoProduction(poMissing);
        poOrders = poOrders.concat(poMissing);
      }
      var poChanged = ensureLinkedScheduleOrder(poOrders);
      if (ensureDemoProduction(poOrders)) poChanged = true;
      if (poMissing.length || poChanged) window.ProtoStore.saveOrders(poOrders);
    }
  }

  var activeTab = "basic";

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* 客户单号独立生成：不沿用产品编码；旧缓存里产品编码型的值在展示时替换 */
  function customerNoOf(r) {
    var c = String(r.customerNo || "").trim();
    var codes = (Array.isArray(r.rows) ? r.rows : []).map(function (x) { return String(x.code || ""); }).filter(Boolean);
    var isProductCode = !c || codes.some(function (code) {
      return c === code || code.indexOf(c) === 0 || c.indexOf(code) === 0;
    });
    if (!isProductCode) return c;
    var date = String(r.date || "").replace(/\D/g, "") || "00000000";
    var seq = String(r.no || "").replace(/\D/g, "").slice(-3) || "001";
    return "KH" + date + seq;
  }

  /* 系统单号 = 客户单号 + 05 + 日期(YYMMDD) + 2 位流水号 */
  function sysNoOf(r) {
    var cust = customerNoOf(r);
    var d = String(r.date || "").replace(/\D/g, "");
    var ymd = d.length >= 8 ? d.slice(2, 8) : "000000";
    var list = DATA[page] || [];
    var idx = list.indexOf(r);
    var seq = 0;
    list.forEach(function (o, i) {
      if (o.date === r.date && i <= idx) seq += 1;
    });
    if (seq <= 0) seq = 1;
    return cust + "05" + ymd + ("0" + seq).slice(-2);
  }

  var ORDER_IMAGE_BASE = "/images/%E6%A1%A3%E6%A1%88-%E4%BA%A7%E5%93%81%E6%A1%A3%E6%A1%88/";
  var ORDER_IMAGES = {
    PJ30001: "u814-0.png", PJ30002: "u814-0.png", PJ30003: "t04-2_u244-0.png",
    PJ30004: "t08_u247.png", PJ30005: "t07_u246.png", PJ30006: "t02_u241-0.png",
    PJ30007: "u206-0.png", PJ30008: "u225.png",
    "160128": "t08_u247.png", "160129": "u225.png", "120069": "t04-2_u244-0.png",
    "120066": "t07_u246.png", "20261200526": "t02_u241-0.png", "120042": "u206-0.png"
  };

  function productThumb(code, name) {
    if (!code || code === "-") {
      return '<span class="order-thumb order-thumb-missing" data-image-label="暂无图片"></span>';
    }
    var file = ORDER_IMAGES[code] || "u814-0.png";
    return '<span class="order-thumb" title="产品示意图，待替换为对应实拍图">' +
      '<img src="' + ORDER_IMAGE_BASE + file + '" alt="' + esc(name) + '示意图" loading="lazy" ' +
      'onerror="this.style.display=\'none\';this.parentNode.classList.add(\'order-thumb-missing\');this.parentNode.setAttribute(\'data-image-label\',\'暂无图片\')">' +
      "</span>";
  }

  /* 产品编码统一为蓝色链接，点击在新页签打开产品档案 */
  function productCodeHtml(code) {
    if (!code || code === "-" || code === "—") return esc(code);
    return '<a class="prod-code-link" target="_blank" rel="noopener" href="../?p=product-archive-proto&productCode=' +
      encodeURIComponent(code) + '">' + esc(code) + "</a>";
  }

  /* 通用产品卡：编码/名称优先 + 任务数字面板 + 进度条 + 三项信息 + 单号行。
     options: code,name,image,status,tone,label,no,parentNo,numbers,state,rate,progressTone,meta,footer,checkbox,sysNo */
  function metric(label, value, received) {
    return '<div class="pd-task-number' + (received ? " pd-task-received" : "") + '"><span>' + esc(label) + "</span><b>" + esc(value) + "</b></div>";
  }

  function productCard(options) {
    options = options || {};
    var nums = options.numbers || [];
    var meta = options.meta || [];
    var tone = options.progressTone || options.tone || "blue";
    var code = options.code || "—";
    var status = options.status
      ? '<span class="pd-status pd-status-' + esc(options.tone || "blue") + '">' + esc(options.status) + "</span>"
      : "";
    var codeHtml = options.codeLink === false
      ? '<span class="pd-code" title="' + esc(code) + '">' + esc(code) + "</span>"
      : '<a class="pd-product-link pd-code" target="_blank" rel="noopener" href="../?p=product-archive-proto&productCode=' +
        encodeURIComponent(code) + '" title="在新页签打开产品档案">' + esc(code) + "</a>";
    var image = options.image
      ? '<span class="pd-product-thumb pc-thumb-wrap">' + options.image + "</span>"
      : '<span class="pd-product-thumb pd-image-missing" data-image-label="暂无图片"></span>';
    var noLine = options.no
      ? '<div class="pc-record-no"><span class="pd-label">' + esc(options.noLabel || "单号: ") + "</span>" +
        (options.noHref
          ? '<a class="co-sysno" href="' + esc(options.noHref) + '" target="_blank" rel="noopener">' + esc(options.no) + "</a>"
          : '<span class="pd-value">' + esc(options.no) + "</span>") + "</div>"
      : "";
    var metaHtml = meta.slice(0, 3).map(function (f) {
      return '<div class="pd-field"><span class="pd-label">' + esc(f[0]) + ": </span>" +
        '<b class="pd-value">' + esc(f[1]) + "</b></div>";
    }).join("");
    return (options.checkbox === false ? "" : '<input type="checkbox" class="ck">') +
      image +
      '<div class="pd-card-head"><div class="pd-code-line"><span class="pd-label">' + esc(options.codeLabel || "产品编号: ") + "</span>" +
        codeHtml + "</div>" + status + "</div>" +
      '<div class="pd-name-line"><span class="pd-label">产品名称: </span><b class="pd-value" title="' + esc(options.name || "") + '">' +
        esc(options.name || "—") + "</b></div>" +
      noLine +
      '<div class="pd-task-panel pd-task-' + esc(tone) + '">' +
        '<div class="pd-task-numbers">' + nums.map(function (n) { return metric(n[0], n[1], n[2]); }).join("") + "</div>" +
        '<div class="pd-task-progress-row"><span class="pd-task-state">' + esc(options.state || "—") + "</span>" +
          '<div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
            (Number(options.rate) || 0) + '" aria-label="' + esc(options.state || "进度") + '"><i style="width:' +
            Math.max(0, Math.min(100, Number(options.rate) || 0)) + '%"></i></div></div>' +
      "</div>" +
      (metaHtml ? '<div class="pd-info-grid pd-meta-grid">' + metaHtml + "</div>" : "") +
      (options.footer ? '<div class="pd-batch-nos">' + options.footer + "</div>" : "");
  }

  window.protoProductCard = productCard;

  window.protoBizProductCode = function (code) { return productCodeHtml(code); };
  window.protoBizProductImage = function (code, name) { return productThumb(code, name); };
  /* 产品示意图地址：供图片/视频预览弹窗取大图 */
  window.protoProductImageSrc = function (code) {
    if (!code || code === "-") return "";
    return ORDER_IMAGE_BASE + (ORDER_IMAGES[code] || "u814-0.png");
  };

  /* 老订单补齐生产完成/已交货：按订单统计推算，保证减少排产有可减少量 */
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

  /* 演示数据：首次进入且没有任何处理记录时写入四条典型处理信息，覆盖数量、日期、状态与合并 */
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

  function info(items, cols) {
    return '<div class="info"' + (cols ? ' style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))"' : "") + ">" +
      items.map(function (it) {
        return "<div><label>" + esc(it[0]) + "</label><b>" + esc(it[1]) + "</b></div>";
      }).join("") + "</div>";
  }

  function stats(list, cls) {
    return '<div class="stats' + (cls || "") + '">' + list.map(function (s) {
      return '<div class="stat"><b>' + (s[2] ? s[0] : esc(s[0])) + "</b><span>" + esc(s[1]) + "</span></div>";
    }).join("") + "</div>";
  }

  function selfCols(text) {
    return '<span class="subacts"><a class="link" data-toast="自定义列">' + text + "</a></span>";
  }

  /* 行级已交件数：明细未存 shipped 时，按订单 stats 的已交件数逐行分摊 */
  function shippedByRow(r) {
    var rows = (r && Array.isArray(r.rows)) ? r.rows : [];
    var remain = Number(((r && r.stats) || [])[3]) || 0;
    return rows.map(function (x) {
      var qty = Number(x.qty) || 0;
      var got = x.shipped != null ? Math.min(qty, Number(x.shipped) || 0) : Math.min(qty, remain);
      remain = Math.max(0, remain - got);
      return got;
    });
  }
  window.protoShippedByRow = shippedByRow;

  function panelDelivery(r) {
    var rows = r && Array.isArray(r.rows) ? r.rows : [];
    var sentList = shippedByRow(r);
    var total = 0;
    var sent = 0;
    var body = rows.map(function (x, i) {
      var qty = Number(x.qty) || 0;
      var shipped = sentList[i] || 0;
      total += qty;
      sent += shipped;
      return "<tr><td>" + (i + 1) + "</td><td>" + productCodeHtml(x.code) + "</td><td>" + esc(x.name) +
        '</td><td class="order-img">' + productThumb(x.code, x.name) + "</td><td>" + esc(x.spec || "无") +
        "</td><td></td><td></td><td>" + qty +
        '</td><td><a href="javascript:;" class="stat-link" data-delivery-total title="查看总交货明细">' + shipped +
        "</a></td><td>" + (qty - shipped) + "</td></tr>";
    }).join("");
    return '<h3 class="sec">交货出库' + selfCols("自定义列") + "</h3>" +
      stats([[total, "订单件数"],
        ['<a href="javascript:;" class="stat-link" data-delivery-total title="查看总交货明细">' + sent + "</a>", "总交货件数", true],
        [total - sent, "未交件数"]], " compact") +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th>' +
      '<th style="width:150px">规格信息</th><th style="width:140px">最近出货日期</th><th style="width:110px">出货人</th>' +
      '<th style="width:100px">订单件数</th><th style="width:100px">交货数量</th><th style="width:110px">待交货数量</th>' +
      "</tr></thead><tbody>" +
      (body || '<tr><td colspan="10"><div class="empty">暂无交货信息</div></td></tr>') +
      "</tbody></table></div>";
  }

  function panelCancel() {
    return '<h3 class="sec">取消信息' + selfCols("自定义列") + "</h3>" +
      stats([[0, "订单总数"], [0, "取消数量"], [0, "取消后数量"]], " compact") +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th>' +
      '<th style="width:150px">规格信息</th><th style="width:140px">最近取消日期</th><th style="width:110px">操作人</th>' +
      '<th style="width:100px">订单数量</th><th style="width:100px">取消数量</th>' +
      '</tr></thead><tbody><tr><td colspan="9"><div class="empty">暂无数据</div></td></tr></tbody></table></div>';
  }

  function panelReturn() {
    return '<h3 class="sec">退货信息' + selfCols("自定义列") + "</h3>" +
      stats([[0, "退货件数"], [0, "需要补货数"], [0, "已补件数"], [0, "未补件数"], [0, "不补货"]], " compact") +
      '<div class="twrap"><table><thead><tr>' +
      '<th style="width:56px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th>' +
      '<th style="width:150px">规格信息</th><th style="width:100px">订单数量</th><th style="width:100px">交货件数</th>' +
      '<th style="width:100px">退货数量</th><th style="width:100px">需补件数</th><th style="width:100px">已补件数</th>' +
      '<th style="width:110px">不补货数量</th><th style="width:90px">操作</th>' +
      '</tr></thead><tbody><tr><td colspan="12"><div class="empty">暂无数据</div></td></tr></tbody></table></div>';
  }

  /* 旧处理记录沿用旧类型名，展示时统一为新名称 */
  var BIZ_TYPE_RENAME = {
    "增加排产": "增加单量", "减少排产": "减少单量", "暂停生产": "暂停订单",
    "继续生产": "继续订单", "加急生产": "加急订单", "延期生产": "延期订单"
  };
  function bizTypeName(type) { return BIZ_TYPE_RENAME[type] || type; }

  function bizSummary(type, log, x, i) {
    var d = log.detail;
    if (d && Array.isArray(d.changes)) {
      var change = null;
      d.changes.forEach(function (c) {
        if (!change && (c.index === i || c.code === x.code)) change = c;
      });
      if (change) {
        if (type === "增加单量") return "增加 " + change.amount + " 件，总单量 " + change.after;
        if (type === "减少单量") return "减少 " + change.amount + " 件，总单量 " + change.after;
        if (type === "暂停订单" || type === "继续订单") return change.paused ? "暂停生产" : "恢复正常生产";
        if (type === "加急订单") return "加急日期 " + change.date;
        if (type === "延期订单") return "延期日期 " + change.date;
      }
    }
    if (type === "订单合并" && d) return "合并 " + d.count + " 单 → " + d.newNo;
    if (type === "订单拆分" && d) return "拆出 " + d.count + " 条 → " + d.newNo;
    if (type === "催单") {
      var fb = Array.isArray(log.urges) ? log.urges[i] : null;
      if (!fb) return "已发起催单";
      var when = fb.time ? String(fb.time).replace("T", " ") : "—";
      return "反馈完成时间 " + when + (fb.note ? "；反馈说明：" + fb.note : "");
    }
    if (type === "退货补货") return "申请退货补货";
    return "—";
  }

  function panelProcess(r) {
    var logs = r && Array.isArray(r.bizLogs) ? r.bizLogs : [];
    var body = "";

    function detailHtml(type, log) {
      var d = log.detail || {};
      var items = [["处理类型", type], ["处理时间", log.time], ["处理人", log.operator || "—"],
        ["审核状态", log.audit || "待审核"], ["审核人", log.auditor || "—"],
        ["审核时间", log.auditTime || "—"], ["审核说明", log.auditOpinion || "—"]];
      if (d.orderNos) items.push(["关联订单", d.orderNos.join("、")]);
      if (d.newNo) items.push(["新订单", d.newNo]);
      return '<div class="biz-detail">' + items.map(function (it) {
        return "<span>" + esc(it[0]) + "：<b>" + esc(it[1]) + "</b></span>";
      }).join("") + "</div>";
    }

    logs.forEach(function (log, i) {
      var type = bizTypeName(log.type);
      var rows = Array.isArray(log.rows) && log.rows.length ? log.rows : [{ code: "—", name: "—", spec: "—", qty: 0 }];
      var audit = log.audit || "待审核";
      var tone = audit === "已审核" ? "pass" : audit === "不通过" ? "reject" : "wait";
      rows.forEach(function (x, ri) {
        body += "<tr><td>" + (i + 1) +
          "</td><td>" + productCodeHtml(x.code) + "</td><td>" + esc(displayProductName(x.name)) + "</td>" +
          '<td class="order-img">' + productThumb(x.code, x.name) + "</td><td>" +
          esc(x.spec || "无") + "</td><td>" + (Number(x.qty) || 0) + "</td><td>" + esc(type) +
          "</td><td>" + esc(bizSummary(type, log, x, ri)) + '</td><td><span class="biz-audit ' + tone + '">' + esc(audit) +
          "</span></td><td>" + esc(x.reason || log.reason || "—") + "</td></tr>";
      });
      body += '<tr class="biz-detail-row" data-biz-detail-row="' + i + '" hidden><td colspan="10">' +
        detailHtml(type, log) + "</td></tr>";
    });

    return '<h3 class="sec">处理明细' + selfCols("自定义列") + "</h3>" +
      '<div class="twrap"><table><thead><tr><th style="width:56px">序号</th>' +
      '<th style="width:120px">产品编码</th>' +
      '<th>产品名称</th><th style="width:64px">产品图片</th><th style="width:160px">规格信息</th><th style="width:90px">订单件数</th>' +
      '<th style="width:110px">处理类型</th><th style="width:220px">处理内容</th>' +
      '<th style="width:100px">审核状态</th><th style="width:220px">说明原因</th>' +
      "</tr></thead><tbody>" +
      (body || '<tr><td colspan="10"><div class="empty">暂无处理信息</div></td></tr>') +
      "</tbody></table></div>";
  }

  /* 产品名称展示：编码已单独成列，名称前重复的数字编码不再显示 */
  function displayProductName(name) {
    var text = String(name == null ? "—" : name).replace(/^\s*\d{4,}[\s\-—]*/, "").trim();
    return text || String(name == null ? "—" : name);
  }
  window.protoProductName = displayProductName;

  /* 业务审核弹窗：按处理记录汇总展示 */
  window.protoBizLogInfo = function (log) {
    if (!log) return null;
    var type = bizTypeName(log.type);
    var rows = Array.isArray(log.rows) && log.rows.length ? log.rows : [];
    var qty = rows.reduce(function (a, x) { return a + (Number(x.qty) || 0); }, 0);
    var contents = rows.map(function (x, i) { return bizSummary(type, log, x, i); })
      .filter(function (v) { return v && v !== "—"; });
    return {
      type: type,
      codes: rows.map(function (x) { return x.code || "—"; }),
      names: rows.map(function (x) { return x.name || "—"; }),
      specs: rows.map(function (x) { return x.spec || "无"; }),
      reasons: rows.map(function (x) { return x.reason || ""; }),
      qty: qty,
      content: contents.length ? contents.join("；") : "—",
      audit: log.audit || "待审核"
    };
  };

  var EXTRA = {
    "customer-order": { delivery: panelDelivery, process: panelProcess, cancel: panelCancel, return: panelReturn }
  };

  /* 客户订单：按钮显隐/顺序/色调统一来自 UiStandard；
   * 「取消订单」是订单专属扩展，仅在已审核时追加，不进入通用矩阵。 */
  function customerActs(r) {
    var U = window.UiStandard;
    if (!U) return null;
    var extra = r && r.audit === "已审核" && !r.archived
      ? [{ id: "bizProcess", label: "业务处理", tone: "default", order: 50 },
         { id: "bizAuditAll", label: "业务审核", tone: "default", order: 51 }]
      : [];
    var BEHAVIOR = {
      edit: { toast: "编辑客户订单" },
      audit: { dialog: "audit" },
      cancelAudit: { dialog: "cancel-audit" },
      del: { toast: "删除客户订单" },
      bizProcess: { dialog: "biz" },
      bizAuditAll: { dialog: "biz-audit-list" }
    };
    return U.actionsFor(r && r.audit, { extra: extra }).map(function (a) {
      var b = BEHAVIOR[a.id] || { toast: a.label };
      return { label: a.label, tone: a.tone, dialog: b.dialog, toast: b.toast };
    });
  }

  function head(r) {
    var tabs = TABS[page] || [];
    var acts = ACTS[page] || [];
    var unified = page === "customer-order" ? customerActs(r) : null;
    return '<div class="dhead"><div class="dtabs">' + tabs.map(function (t) {
      return '<button type="button" class="dtab' + (t[0] === activeTab ? " on" : "") + '" data-panel="' + t[0] + '">' + t[1] + "</button>";
    }).join("") + '</div><div class="dacts">' + (unified || acts).map(function (a) {
      if (a && !Array.isArray(a)) {
        var cls = "btn" + (a.tone === "primary" ? " primary" : a.tone === "danger" ? " danger" : "");
        var attr = a.dialog ? 'data-dialog="' + a.dialog + '"' : 'data-toast="' + esc(a.toast || a.label) + '"';
        return '<button type="button" class="' + cls + '" ' + attr + ">" + esc(a.label) + "</button>";
      }
      var act = a[3] === "audit" ? 'data-dialog="audit"'
        : a[3] === "cancelAudit" ? 'data-dialog="cancel-audit"'
        : 'data-toast="' + esc(a[1]) + '"';
      return '<button type="button" class="btn' + (a[2] ? " primary" : "") + '" ' + act + ">" + a[0] + "</button>";
    }).join("") + "</div></div>";
  }

  function panelLogs(r) {
    var logs = r && Array.isArray(r.logs) ? r.logs : [];
    if (!logs.length) return '<div class="muted" style="padding:30px 8px">暂无操作日志</div>';
    return '<div class="twrap"><table><thead><tr><th style="width:170px">操作时间</th><th style="width:110px">操作</th>' +
      '<th style="width:210px">状态变化</th><th>审核意见</th><th style="width:110px">操作人</th></tr></thead><tbody>' +
      logs.map(function (log) {
        return "<tr><td>" + esc(log.time) + "</td><td>" + esc(log.action) + "</td><td>" +
          esc(log.from) + " → " + esc(log.to) + "</td><td>" + esc(log.opinion || "—") + "</td><td>" +
          esc(log.operator) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function panels(basicHTML, rec) {
    var tabs = TABS[page] || [];
    return tabs.map(function (t) {
      var on = t[0] === activeTab;
      var extra = (EXTRA[page] || {})[t[0]];
      var body = t[0] === "basic" ? basicHTML
        : page === "customer-order" && t[0] === "logs" ? panelLogs(rec)
        : extra ? extra(rec)
        : '<div class="muted" style="padding:30px 8px">' + (EMPTY[page][t[0]] || "暂无数据") + '（原型演示）</div>';
      return '<div class="panel' + (on ? " on" : "") + '" data-panel="' + t[0] + '">' + body + "</div>";
    }).join("");
  }

  function renderCustomer(r) {
    // 兼容本地历史数据/外部注入数据：展示字段缺失时补默认值，避免整页渲染中断
    r.rows = Array.isArray(r.rows) ? r.rows : [];
    r.stats = Array.isArray(r.stats) ? r.stats : [];
    while (r.stats.length < 8) r.stats.push(0);
    var sum = r.rows.reduce(function (a, b) { return a + (Number(b.qty) || 0); }, 0);
    var rows = r.rows.map(function (x, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + productCodeHtml(x.code) + "</td><td>" +
        esc(x.name) + '</td><td class="order-img">' + productThumb(x.code, x.name) + "</td><td>" +
        esc(x.custCode) + "</td><td>" + esc(x.spec) + "</td><td>" + x.qty + "</td><td>" + esc(x.due) + "</td>" +
        '<td class="biz-status">' + (x.paused ? '<span class="biz-paused">暂停生产</span>' : "正常") + "</td></tr>";
    }).join("");
    var s = r.stats;
    /* 预计交货日期取明细中的最早与最晚日期；只有一个日期时只显示一个 */
    var dues = r.rows.map(function (x) { return x.due; }).filter(function (v) { return !!v; })
      .slice().sort();
    var dueRange = dues.length
      ? (dues[0] === dues[dues.length - 1] ? dues[0] : dues[0] + " ~ " + dues[dues.length - 1])
      : (r.due || "—");
    var basic = '<h3 class="sec">订单信息</h3>' + info([
      ["客户单号", customerNoOf(r)], ["审核状态", r.archived ? "归档" : r.audit], ["交货状态", r.delivery],
      ["客户名称", r.customer], ["发单对接人", r.contact || "—"], ["订单日期", r.date], ["预计交货日期", dueRange],
      ["系统单号", sysNoOf(r)], ["备注", r.note]
    ].filter(function (it) {
      return !(it[0] === "系统单号" && r.audit === "待审核");
    }), 4) +
      '<h3 class="sec">订单状态</h3>' +
      stats([[s[0], "订单件数"], [s[3], "已交件数"], [s[4], "未交件数"], [s[5], "超交件数"], [s[6], "退货件数"], [s[7], "补货未交件数"], [s[1], "取消件数"]]) +
      '<h3 class="sec">产品明细<span class="subacts"><button type="button" class="btn primary sm" data-toast="全屏预览">全屏预览</button><a class="link" data-toast="自定义列">自定义列</a></span></h3>' +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th style="width:150px">产品编码</th><th>产品名称</th><th style="width:72px">产品图片</th><th style="width:150px">客户产品编码</th><th style="width:180px">规格信息</th><th style="width:100px">订单件数</th><th style="width:150px">预计交货日期</th><th style="width:100px">状态</th></tr></thead><tbody>' +
      rows + '<tr class="total-row"><td colspan="6" class="muted">合计</td><td>' + sum + "</td><td></td><td></td></tr></tbody></table></div>";
    return head(r) + panels(basic, r);
  }

  function renderDispatch(r) {
    var sum = r.rows.reduce(function (a, b) { return a + b.qty; }, 0);
    var rows = r.rows.map(function (x, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(x.dispatchNo) + "</td><td>" +
        productCodeHtml(x.code) + "</td><td>" + esc(x.name) + "</td>" +
        '<td class="order-img">' + productThumb(x.code, x.name) + "</td><td>" + esc(x.custNo) +
        "</td><td>" + esc(x.spec) + "</td><td>" + x.qty + "</td></tr>";
    }).join("");
    var s = r.stats;
    var basic = '<h3 class="sec">派发信息</h3>' + info([
      ["派发批次", r.no], ["派发人", r.person], ["派发日期", r.date], ["加工商", r.contractor],
      ["审核状态", r.audit], ["交货状态", r.delivery]
    ], 4) +
      '<h3 class="sec">派发明细<span class="subacts"><button type="button" class="btn primary sm" data-toast="全屏预览">全屏预览</button><a class="link" data-toast="自定义列">自定义列</a></span></h3>' +
      stats([[s[0], "派发件数"], [s[1], "取消派发件数"], [s[2], "已交件数"], [s[3], "未交件数"], [s[4], "超交件数"], [s[5], "退货件数"], [s[6], "补交件数"]]) +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th style="width:170px">派发单号</th><th style="width:140px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th><th style="width:150px">客户单号</th><th style="width:180px">规格信息</th><th style="width:100px">派发件数</th></tr></thead><tbody>' +
      rows + '<tr class="total-row"><td colspan="7" class="muted">合计</td><td>' + sum + "</td></tr></tbody></table></div>";
    return head() + panels(basic);
  }

  function ratioRow(label, arr) {
    return '<div class="rrow"><span class="rlabel">' + label + '</span>' +
      '<i class="lv red">高</i><b>' + arr[0] + '%</b><i class="lv orange">中</i><b>' + arr[1] + '%</b><i class="lv green">低</i><b>' + arr[2] + "%</b></div>";
  }

  function renderWorkshop(r) {
    var ws = r.workshops.map(function (w) {
      return '<div class="ws"><span>' + esc(w.name) + "</span><b>" + w.count + "</b></div>";
    }).join("");
    var rows = r.products.map(function (p) {
      var parts = String(p.code || "").split("-");
      var pcode = parts.shift() || "—";
      var pname = parts.join("-") || p.code || "—";
      var html = '<tr class="product"><td class="blue">' + esc(pcode) + "</td><td>" + esc(pname) +
        '</td><td class="order-img">' + productThumb(pcode, pname) + "</td><td>" + esc(p.spec) +
        "</td><td></td><td></td><td></td></tr>";
      p.groups.forEach(function (g) {
        html += '<tr class="group"><td></td><td></td><td></td><td></td><td class="proc"><span class="ribbon">' + esc(g.proc) + "</span>" + esc(g.ws) + "</td><td></td><td></td></tr>";
        g.rows.forEach(function (x) {
          html += '<tr><td></td><td></td><td></td><td></td><td class="proc">' + esc(x.proc) + "</td><td>" + x.qty + "</td><td>" + x.done + "</td></tr>";
        });
      });
      return html;
    }).join("");
    var basic = '<h3 class="sec">排产信息</h3>' + info([
      ["排产单号", r.no], ["排产人员", r.person], ["排产日期", r.date]
    ], 3) +
      '<h3 class="sec">排产明细</h3>' +
      '<div class="seg"><button type="button" class="on">按BOM</button><button type="button">按车间</button></div>' +
      '<div class="summary"><div class="wscards">' + ws + '</div><div class="ratios">' +
      ratioRow("生产难度", r.diff) + ratioRow("耗料占比", r.mat) + "</div></div>" +
      '<div class="twrap"><table><thead><tr><th style="width:110px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th><th style="width:260px">规格</th><th style="width:170px">排产车间/工序</th><th style="width:110px">实际排产</th><th style="width:100px">已完成</th></tr></thead><tbody>' +
      rows + "</tbody></table></div>";
    return head() + panels(basic);
  }

  function renderProcess(r) {
    var s = r.stats;
    var rows = r.rows.map(function (x, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + productCodeHtml(x.code) + "</td><td>" + esc(x.name) + "</td>" +
        '<td class="order-img">' + productThumb(x.code, x.name) + "</td><td>" +
        esc(x.spec) + "</td><td>" + esc(x.req) + "</td><td>" + esc(x.proc) + "</td><td>" + x.procSeq + "</td><td>" +
        x.qty + "</td><td>" + x.returned + "</td><td>" + (x.qty - x.returned) + "</td><td>" + esc(x.due) + "</td></tr>";
    }).join("");
    var basic = '<h3 class="sec">派发信息</h3>' + info([
      ["审核状态", "已审核"], ["交货状态", s[2] === 0 ? "已完成" : "未完成"], ["派发单号", r.no],
      ["派发人", r.person], ["派发日期", r.date], ["关联生产订单", r.orderNo || "—"]
    ], 3) +
      '<h3 class="sec">派发明细<span class="subacts"><button type="button" class="btn primary sm" data-toast="全屏预览">全屏预览</button><a class="link" data-toast="自定义列">自定义列</a></span></h3>' +
      stats([[s[0], "派发数量"], [s[1], "已交回"], [s[2], "未交货"], [s[3], "退货件数"], [s[4], "取消件数"]]) +
      '<div class="twrap"><table style="min-width:1310px"><thead><tr><th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th><th style="width:130px">规格信息</th><th style="width:120px">生产要求</th><th style="width:110px">派发工序</th><th style="width:90px">工序序号</th><th style="width:95px">派发数量</th><th style="width:85px">已交回</th><th style="width:85px">待交回</th><th style="width:120px">预计交期</th></tr></thead><tbody>' +
      rows + "</tbody></table></div>";
    return head() + panels(basic);
  }

  var RENDER = {
    "customer-order": renderCustomer,
    "dispatch-order": renderDispatch,
    "workshop-produce": renderWorkshop,
    "process-dispatch": renderProcess
  };

  if (!detail || !DATA[page] || !RENDER[page]) return;

  var currentIdx = 0;
  function render(idx) {
    currentIdx = idx;
    var list = DATA[page] || [];
    var rec = list[idx] || list[0];
    window.protoCurrentRecord = rec || null;
    if (!rec) {
      detail.innerHTML = '<div class="empty" style="padding:60px 20px;text-align:center">暂无数据</div>';
      return;
    }
    detail.innerHTML = RENDER[page](rec);
  }

  window.protoShowCard = render;
  window.protoCustomerNoOf = customerNoOf;
  window.protoRecordAt = function (idx) { return (DATA[page] || [])[idx] || null; };
  /* 外部写入订单数据后刷新当前详情（如催单反馈回写处理信息） */
  window.protoRefreshOrder = function (no, tab) {
    if (page !== "customer-order") return false;
    if (window.ProtoStore) DATA[page] = window.ProtoStore.orders();
    rebuildCards();
    var list = DATA[page] || [];
    var key = String(no || "");
    var idx = -1;
    list.forEach(function (o, i) {
      if (idx < 0 && (o.no === key || o.customerNo === key || customerNoOf(o) === key)) idx = i;
    });
    if (idx < 0) idx = currentIdx;
    cards.forEach(function (c, i) { c.classList.toggle("on", i === idx); });
    if (tab) activeTab = tab;
    render(idx);
    return true;
  };
  /* 待办中心直达业务审核：按客户单号定位订单并打开业务审核弹窗 */
  window.protoOpenBizAuditFor = function (target) {
    if (page !== "customer-order") return false;
    var name = String(target || "").trim();
    var list = DATA[page] || [];
    var idx = -1;
    list.forEach(function (o, i) {
      if (idx < 0 && (o.customerNo === name || o.no === name || customerNoOf(o) === name)) idx = i;
    });
    if (idx < 0) idx = 0;
    cards.forEach(function (c, i) { c.classList.toggle("on", i === idx); });
    activeTab = "process";
    render(idx);
    if (window.protoOpenDialog) window.protoOpenDialog("dlg-biz-audit-list");
    return true;
  };

  function nowText() {
    var d = new Date();
    function p(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " +
      p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  function todayIso() {
    var d = new Date();
    function p(n) { return n < 10 ? "0" + n : String(n); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function nextBizNo(list, prefix, field) {
    var d = new Date();
    function p2(n) { return n < 10 ? "0" + n : String(n); }
    var base = prefix + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate());
    var n = list.length + 1;
    var no = base + ("000" + n).slice(-3);
    while (list.some(function (o) { return String(o[field] || "") === no; })) {
      n += 1;
      no = base + ("000" + n).slice(-3);
    }
    return no;
  }

  function syncOrderTotals(r) {
    if (!Array.isArray(r.rows)) r.rows = [];
    if (!Array.isArray(r.stats)) r.stats = [];
    while (r.stats.length < 8) r.stats.push(0);
    r.rows.forEach(function (x) {
      x.done = Math.min(Number(x.done) || 0, Number(x.qty) || 0);
      x.shipped = Math.min(Number(x.shipped) || 0, x.done);
    });
    var sum = r.rows.reduce(function (a, x) { return a + (Number(x.qty) || 0); }, 0);
    r.stats[0] = sum;
    r.stats[4] = Math.max(0, sum - (Number(r.stats[3]) || 0));
    return sum;
  }

  function cloneRow(x) {
    return {
      custCode: x.custCode, code: x.code, name: x.name, spec: x.spec,
      qty: Number(x.qty) || 0, done: Number(x.done) || 0, shipped: Number(x.shipped) || 0,
      due: x.due, paused: !!x.paused,
      urgentDate: x.urgentDate, delayDate: x.delayDate
    };
  }

  function pushBizLog(r, type, rows, detail, reason, rowReasons) {
    r.bizLogs = Array.isArray(r.bizLogs) ? r.bizLogs : [];
    r.bizLogs.unshift({
      type: type,
      time: nowText(),
      operator: "张三",
      reason: String(reason || "").trim(),
      detail: detail || null,
      rows: (rows || []).map(function (x, i) {
        return {
          code: x.code, name: x.name, spec: x.spec, qty: Number(x.qty) || 0,
          reason: (rowReasons && rowReasons[i]) || ""
        };
      })
    });
  }

  function saveAndShow(orderNo) {
    if (window.ProtoStore && window.ProtoStore.saveOrders) window.ProtoStore.saveOrders(DATA[page]);
    rebuildCards();
    var idx = (DATA[page] || []).findIndex(function (o) { return o.no === orderNo; });
    if (idx < 0) idx = 0;
    cards.forEach(function (c, i) { c.classList.toggle("on", i === idx); });
    activeTab = "process";
    render(idx);
  }

  /* 业务处理：按类型调整明细、暂停状态、交期，或合并/拆分订单后写入处理信息 */
  window.protoApplyBiz = function (type, payload, orderNo) {
    payload = payload || {};
    var bizReason = String(payload.reason || "").trim();
    if (page !== "customer-order") return { ok: false, message: "当前页面不支持业务处理" };
    var list = DATA[page] || [];
    var r = orderNo ? list.filter(function (o) { return o.no === orderNo; })[0] : list[currentIdx];
    if (!r) return { ok: false, message: "未找到当前订单" };
    if (r.archived) return { ok: false, message: "归档订单不可再处理" };
    var rows = Array.isArray(r.rows) ? r.rows : [];
    if (!rows.length) return { ok: false, message: "当前订单没有产品明细" };
    var changed = 0;
    var changes = [];

    if (type === "增加单量" || type === "减少单量") {
      var amounts = Array.isArray(payload.amounts) ? payload.amounts : [];
      rows.forEach(function (x, i) {
        var v = Math.floor(Number(amounts[i]) || 0);
        if (v <= 0) return;
        if (type === "减少单量") {
          v = Math.min(v, Math.max(0, (Number(x.qty) || 0) - (Number(x.done) || 0)));
          if (v <= 0) return;
        }
        var before = Number(x.qty) || 0;
        x.qty = type === "增加单量" ? before + v : Math.max(0, before - v);
        changes.push({ index: i, code: x.code, name: x.name, amount: v, before: before, after: x.qty });
        changed += 1;
      });
      if (!changed) return { ok: false, message: "请填写" + (type === "增加单量" ? "增加单量" : "减少单量") };
      syncOrderTotals(r);
    } else if (type === "暂停订单" || type === "继续订单") {
      var flags = Array.isArray(payload.paused) ? payload.paused : [];
      rows.forEach(function (x, i) {
        if (typeof flags[i] === "boolean") {
          x.paused = flags[i];
          changes.push({ index: i, code: x.code, name: x.name, paused: x.paused });
          changed += 1;
        }
      });
      if (!changed) return { ok: false, message: "没有需要更新的产品" };
    } else if (type === "加急订单" || type === "延期订单") {
      var dates = Array.isArray(payload.dates) ? payload.dates : [];
      rows.forEach(function (x, i) {
        var d = String(dates[i] || "").trim();
        if (!d) return;
        if (type === "加急订单") x.urgentDate = d;
        else { x.delayDate = d; x.due = d; }
        changes.push({ index: i, code: x.code, name: x.name, date: d });
        changed += 1;
      });
      if (!changed) return { ok: false, message: "请选择" + (type === "加急订单" ? "加急日期" : "延期日期") };
    } else if (type === "订单合并") {
      var nos = Array.isArray(payload.orderNos) ? payload.orderNos : [];
      var parts = [r];
      nos.forEach(function (no) {
        var o = list.filter(function (x) { return x.no === no && !x.archived; })[0];
        if (o && parts.indexOf(o) < 0) parts.push(o);
      });
      if (parts.length < 2) return { ok: false, message: "请选择要合并的订单" };
      var mergedRows = [];
      parts.forEach(function (o) {
        (o.rows || []).forEach(function (x) { mergedRows.push(cloneRow(x)); });
      });
      var mergedTotal = mergedRows.reduce(function (a, x) { return a + x.qty; }, 0);
      var mergedShipped = mergedRows.reduce(function (a, x) { return a + (Number(x.shipped) || 0); }, 0);
      var mergedOrder = {
        no: nextBizNo(list, "SO", "no"),
        customerNo: nextBizNo(list, "KH", "customerNo"),
        audit: "已审核", audited: true,
        delivery: "未完成",
        customer: r.customer, contact: r.contact,
        date: todayIso(), due: r.due,
        note: "由订单合并生成：" + parts.map(function (o) { return o.customerNo || o.no; }).join("、"),
        stats: [mergedTotal, 0, mergedShipped, Math.max(0, mergedTotal - mergedShipped), 0, 0, 0, 0],
        rows: mergedRows, logs: [], bizLogs: [],
        mergedFrom: parts.map(function (o) { return o.no; })
      };
      parts.forEach(function (o) {
        o.archived = true;
        o.archivedInto = mergedOrder.no;
      });
      list.unshift(mergedOrder);
      pushBizLog(mergedOrder, "订单合并", mergedRows, {
        count: parts.length - 1,
        orderNos: parts.map(function (o) { return o.customerNo || o.no; }),
        fromNos: parts.map(function (o) { return o.no; }),
        newNo: mergedOrder.customerNo
      }, bizReason);
      saveAndShow(mergedOrder.no);
      return { ok: true, message: "已合并 " + parts.length + " 个订单，生成新订单 " + mergedOrder.customerNo };
    } else if (type === "订单拆分") {
      var idxs = (Array.isArray(payload.rowIndexes) ? payload.rowIndexes : [])
        .map(function (n) { return Number(n); })
        .filter(function (n, i, arr) { return n >= 0 && n < rows.length && arr.indexOf(n) === i; })
        .sort(function (a, b) { return a - b; });
      if (!idxs.length) return { ok: false, message: "请勾选要拆出的产品行" };
      if (idxs.length >= rows.length) return { ok: false, message: "至少保留一条产品明细" };
      var moved = idxs.map(function (i) { return rows[i]; });
      var movedRows = moved.map(cloneRow);
      var movedTotal = movedRows.reduce(function (a, x) { return a + x.qty; }, 0);
      var movedShipped = movedRows.reduce(function (a, x) { return a + (Number(x.shipped) || 0); }, 0);
      r.rows = rows.filter(function (x, i) { return idxs.indexOf(i) < 0; });
      syncOrderTotals(r);
      var splitOrder = {
        no: nextBizNo(list, "SO", "no"),
        customerNo: nextBizNo(list, "KH", "customerNo"),
        audit: r.audit || "已审核", audited: true,
        delivery: r.delivery || "未完成",
        customer: r.customer, contact: r.contact,
        date: todayIso(), due: r.due,
        note: "由订单 " + (r.customerNo || r.no) + " 拆分生成",
        stats: [movedTotal, 0, movedShipped, Math.max(0, movedTotal - movedShipped), 0, 0, 0, 0],
        rows: movedRows, logs: [], bizLogs: []
      };
      list.unshift(splitOrder);
      pushBizLog(r, "订单拆分", moved, {
        count: moved.length,
        orderNos: [(r.customerNo || r.no) + " → " + splitOrder.customerNo],
        newNo: splitOrder.customerNo
      }, bizReason);
      saveAndShow(r.no);
      return { ok: true, message: "已拆出 " + moved.length + " 条产品，生成新订单 " + splitOrder.customerNo };
    } else if (type === "催单" || type === "退货补货") {
      changed = rows.length;
    } else {
      return { ok: false, message: "不支持的处理类型" };
    }

    pushBizLog(r, type, rows, changes.length ? { changes: changes } : null, bizReason, payload.rowReasons);
    saveAndShow(r.no);
    return { ok: true, message: "业务处理已提交" };
  };

  /* 处理信息审核：按处理记录更新审核状态 */
  window.protoAuditBiz = function (index, pass, opinion) {
    if (page !== "customer-order") return false;
    var r = DATA[page] && DATA[page][currentIdx];
    if (!r || !Array.isArray(r.bizLogs) || !r.bizLogs[index]) return false;
    var log = r.bizLogs[index];
    log.audit = pass ? "已审核" : "不通过";
    log.auditTime = nowText();
    log.auditor = "张三";
    log.auditOpinion = String(opinion || "").trim();
    if (window.ProtoStore && window.ProtoStore.saveOrders) window.ProtoStore.saveOrders(DATA[page]);
    rebuildCards();
    cards.forEach(function (c, i) { c.classList.toggle("on", i === currentIdx); });
    render(currentIdx);
    return true;
  };

  /* 审核与取消审核都通过共享状态机执行，并同步卡片、详情与日志 */
  function applyOrderTransition(action, payload) {
    var r = DATA[page] && DATA[page][currentIdx];
    if (!r || !window.ProtoStore) return false;
    var result = window.ProtoStore.transition(action, r.no, payload);
    if (!result.ok) {
      if (window.protoToast) window.protoToast(result.message);
      return false;
    }
    DATA[page] = window.ProtoStore.orders();
    currentIdx = DATA[page].findIndex(function (o) { return o.no === result.order.no; });
    var card = cards[currentIdx];
    var chip = card && card.querySelector(".chip");
    if (chip) {
      chip.textContent = result.order.audit;
      chip.className = "chip " + chipClass(result.order.audit);
    }
    render(currentIdx);
    return true;
  }

  window.protoAuditResult = function (pass, opinion) {
    return applyOrderTransition("audit", { pass: pass, opinion: opinion });
  };

  window.protoCancelAudit = function () {
    return applyOrderTransition("cancelAudit");
  };

  /* 新增订单保存后，插入卡片并展示详情 */
  window.protoAddOrder = function (o) {
    var list = DATA[page];
    if (!list) return null;
    var rec = {
      no: o.no, audit: "待审核", reorder: "未返单", delivery: "未完成",
      customer: o.customer, contact: o.contact || "", date: o.date, due: o.due || o.date,
      customerNo: o.no, lock: "未锁价", note: o.note || "",
      stats: [o.qty, 0, 0, 0, o.qty, 0, 0, 0],
      rows: o.rows && o.rows.length ? o.rows : [{ custCode: "/", code: "-", name: "-", spec: "无", qty: o.qty, due: o.due || o.date }]
    };
    if (!window.ProtoStore) return null;
    var result = window.ProtoStore.transition("create", rec.no, { order: rec });
    if (!result.ok) {
      if (window.protoToast) window.protoToast(result.message);
      return null;
    }
    DATA[page] = window.ProtoStore.orders();
    activeTab = "basic";
    rebuildCards();
    render(0);
    return result.order;
  };

  /* 记住当前详情页签，切换卡片后保持 */
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".detail .dtab");
    if (b) activeTab = b.getAttribute("data-panel");
  });

  function chipClass(audit) {
    if (window.UiStandard) return window.UiStandard.tone(audit);
    return audit === "已审核" ? "green" : audit === "不通过" ? "red" : "blue";
  }

  function cardInner(r) {
    var qty = r.stats && r.stats.length ? r.stats[0]
      : (Array.isArray(r.rows) ? r.rows.reduce(function (a, b) { return a + (Number(b.qty) || 0); }, 0) : 0);
    var pending = (Array.isArray(r.bizLogs) ? r.bizLogs : []).filter(function (log) {
      return (log.audit || "待审核") === "待审核";
    }).length;
    if (page === "customer-order") {
      var s = r.stats || [];
      var total = Number(s[0]) || qty || 0;
      var shipped = Number(s[3]) || 0;
      var unshipped = s[4] == null ? Math.max(0, total - shipped) : Number(s[4]) || 0;
      /* 退货未交数取「补货未交件数」；总未交数 = 未交数 + 退货未交数 */
      var returnUnshipped = Number(s[7]) || 0;
      var totalUnshipped = unshipped + returnUnshipped;
      var rate = total > 0 ? Math.min(100, Math.round(shipped * 100 / total)) : 0;
      var delivery = r.archived ? "归档" : (r.delivery || "未完成");
      var tone = delivery === "已完成" ? "green" : delivery === "部分交货" ? "blue" : "orange";
      var coClickable = !r.archived && (r.audit === "待审核" || r.audit === "已审核");
      var coChipAttr = coClickable
        ? ' class="pd-status pd-status-' + chipClass(r.audit) + ' chip-action" data-card-status="' + esc(r.audit) + '" title="单击打开审核弹窗"'
        : ' class="pd-status pd-status-gray"';
      var sysHref = "";
      try {
        if (window.parent && window.parent !== window && window.parent.location) {
          var pu = new URL(window.parent.location.href);
          pu.searchParams.set("p", "sys-dispatch-order");
          sysHref = pu.pathname + pu.search + pu.hash;
        }
      } catch (e) { sysHref = ""; }
      if (!sysHref) sysHref = location.pathname.replace(/\/pages\/[^/]*$/, "/") + "?p=sys-dispatch-order";
      /* 已进行的业务处理类型：取处理记录里的「处理类型」枚举值去重 */
      var bizTypes = [];
      (Array.isArray(r.bizLogs) ? r.bizLogs : []).forEach(function (log) {
        var t = log && log.type ? String(log.type) : "";
        if (t && bizTypes.indexOf(t) === -1) bizTypes.push(t);
      });
      var bizRow = bizTypes.length
        ? '<div class="co-biz-row" title="共 ' + bizTypes.length + " 种业务处理：" + esc(bizTypes.join("、")) + '">' +
            '<span class="co-biz-label">业务处理 ' + bizTypes.length + " 种</span>" +
            bizTypes.slice(0, 3).map(function (t) {
              return '<span class="co-biz-tag">' + esc(t) + "</span>";
            }).join("") +
            (bizTypes.length > 3 ? '<span class="co-biz-tag">+' + (bizTypes.length - 3) + "</span>" : "") +
          "</div>"
        : "";
      return '<input type="checkbox" class="ck">' +
        '<div class="pd-card-head"><div class="pd-code-line"><span class="pd-label">客户单号: </span>' +
          '<span class="pd-code co-custno" title="' + esc(customerNoOf(r)) + '">' + esc(customerNoOf(r)) + "</span></div>" +
          "<span" + coChipAttr + ">" + esc(r.archived ? "归档" : r.audit) + "</span></div>" +
        bizRow +
        '<div class="pd-name-line"><span class="pd-label">客户名称: </span><b class="pd-value" title="' + esc(r.customer) + '">' + esc(r.customer) + "</b></div>" +
        (r.audit === "待审核" ? "" :
          '<div class="co-no-line"><span class="pd-label">系统单号: </span>' +
            '<a class="co-sysno" href="' + esc(sysHref) + '" target="_blank" rel="noopener" title="在新页签打开生产订单列表">' +
            esc(sysNoOf(r)) + "</a></div>") +
        '<div class="pd-task-panel pd-task-' + tone + '">' +
          '<div class="pd-task-numbers">' +
            '<div class="pd-task-number"><span>订单件数</span><b>' + total + "</b></div>" +
            '<div class="pd-task-number"><span>未交数</span><b>' + totalUnshipped + "</b></div>" +
            '<div class="pd-task-number pd-task-received"><span>已交件数</span><b>' + shipped + "</b></div>" +
            '<div class="pd-task-number"><span>交货率</span><b>' + rate + "%</b></div>" +
          "</div>" +
          '<div class="pd-task-progress-row"><span class="pd-task-state">' + esc(delivery) + "</span>" +
            '<div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + rate + '" aria-label="' + esc(delivery) + '，交货率"><i style="width:' + rate + '%"></i></div></div>' +
        "</div>" +
        '<div class="pd-info-grid pd-meta-grid">' +
          '<div class="pd-field"><span class="pd-label">订单日期: </span><b class="pd-value">' + esc(r.date) + "</b></div>" +
          '<div class="pd-field"><span class="pd-label">产品数: </span><b class="pd-value">' +
            (Array.isArray(r.rows) ? r.rows.length : 0) + " 种</b></div>" +
          '<div class="pd-field"><span class="pd-label">预计交货日期: </span><b class="pd-value">' + esc(r.due) + "</b></div>" +
          (pending > 0 ? '<div class="pd-field"><em class="co-pending" data-card-pending="1" title="单击打开业务审核">' +
            "待审核处理 " + pending + " 条</em></div>" : "") +
        "</div>";
    }
    var title = r.no;
    var chipText = r.archived ? "归档" : r.audit;
    var tone = r.archived ? "gray" : chipClass(r.audit);
    var statusClickable = !r.archived && (r.audit === "待审核" || r.audit === "已审核");
    var chipAttr = statusClickable
      ? ' data-card-status="' + esc(r.audit) + '" title="单击打开审核弹窗"'
      : "";
    var first = (r.rows || [])[0] || {};
    var total = qty;
    var done = (r.rows || []).reduce(function (a, x) { return a + (Number(x.done) || 0); }, 0);
    var returned = (r.rows || []).reduce(function (a, x) { return a + (Number(x.returned) || 0); }, 0);
    var meta = [
      ["日期", r.date],
      ["客户/加工商", r.customer || r.contractor],
      ["交货日期", r.due]
    ];
    var numbers = [];
    var state = r.delivery || r.audit || "—";
    var rate = total > 0 ? Math.round(done * 100 / total) : 0;
    var progressTone = tone === "green" ? "green" : tone === "orange" ? "orange" : "blue";
    var noLabel = page === "dispatch-order" ? "派发批次: " : page === "process-dispatch" ? "派发单号: " : "排产单号: ";
    if (page === "process-dispatch") {
      var outstanding = Math.max(0, total - returned);
      var returnRate = total > 0 ? Math.min(100, Math.round(returned * 100 / total)) : 0;
      numbers = [["未交回", outstanding], ["派发数", total], ["已交回", returned, true], ["交回率", returnRate + "%"]];
      rate = returnRate;
      state = r.delivery || (outstanding === 0 ? "已交清" : "部分交回");
      meta = [["规格数", new Set((r.rows || []).map(function (x) { return x.spec || "无"; })).size + " 个"],
        ["派发人", r.person], ["派发日期", r.date]];
    } else if (page === "dispatch-order") {
      var shipped = (r.rows || []).reduce(function (a, x) { return a + (Number(x.shipped) || 0); }, 0);
      if (!shipped) shipped = Number((r.stats || [])[2]) || 0;
      var unshipped = Math.max(0, total - shipped);
      var shipRate = total > 0 ? Math.min(100, Math.round(shipped * 100 / total)) : 0;
      numbers = [["未交货", unshipped], ["派发数", total], ["已交货", shipped, true], ["交货率", shipRate + "%"]];
      rate = shipRate;
      meta = [["规格数", new Set((r.rows || []).map(function (x) { return x.spec || "无"; })).size + " 个"],
        ["派发人", r.person], ["派发日期", r.date]];
    } else {
      var pendingQty = Math.max(0, total - done);
      var doneRate = total > 0 ? Math.min(100, Math.round(done * 100 / total)) : 0;
      numbers = [["未完成", pendingQty], ["排产数", total], ["已完成", done, true], ["完成率", doneRate + "%"]];
      rate = doneRate;
      state = doneRate >= 100 ? "已完成" : done > 0 ? "生产中" : "待生产";
      meta = [["规格数", (r.products || []).length + " 个"], ["排产人", r.person], ["排产日期", r.date]];
    }
    return productCard({
      code: first.code || title,
      name: first.name || ((r.products || [])[0] && (r.products[0].code || "").split("-").slice(1).join("-")) || "—",
      image: first.code ? productThumb(first.code, first.name) : "",
      status: chipText,
      tone: tone,
      no: title,
      noLabel: noLabel,
      numbers: numbers,
      state: state,
      rate: rate,
      progressTone: progressTone,
      meta: meta,
      footer: pending > 0
        ? '<em class="co-pending" data-card-pending="1" title="单击打开业务审核">待审核处理 ' + pending + " 条</em>"
        : "",
      checkbox: true
    }).replace('<span class="pd-status pd-status-' + esc(tone) + '">', '<span class="pd-status pd-status-' + esc(tone) + '"' + chipAttr + '>');
  }

  function rebuildCards() {
    var wrap = document.getElementById("cards");
    if (!wrap) return;
    wrap.innerHTML = (DATA[page] || []).map(function (r) {
      return '<div class="card-item' + (page === "customer-order" ? " co-card" : "") + '">' + cardInner(r) + "</div>";
    }).join("");
    cards = Array.prototype.slice.call(wrap.querySelectorAll(".card-item"));
    if (cards[0]) cards[0].classList.add("on");
  }

  /* 卡片快捷交互：待审核处理→处理信息页签；审核标签→对应审核弹窗 */
  if (page === "customer-order") {
    /* 系统单号链接走新页签跳转，不触发卡片选中 */
    document.addEventListener("click", function (e) {
      if (e.target.closest("#cards .co-sysno")) e.stopPropagation();
    }, true);
    document.addEventListener("click", function (e) {
      var pending = e.target.closest("#cards [data-card-pending]");
      var chip = e.target.closest("#cards [data-card-status]");
      if (!pending && !chip) return;
      var card = (pending || chip).closest(".card-item");
      setTimeout(function () {
        var i = cards.indexOf(card);
        if (pending) {
          cards.forEach(function (c, k) { c.classList.toggle("on", k === i); });
          render(i);
          if (window.protoOpenDialog) window.protoOpenDialog("dlg-biz-audit-list");
          return;
        }
        var kind = chip.getAttribute("data-card-status") === "已审核" ? "cancel-audit" : "audit";
        if (window.protoOpenDialog) {
          window.protoOpenDialog("dlg-" + kind);
        } else {
          var btn = detail.querySelector('[data-dialog="' + kind + '"]');
          if (btn) btn.click();
        }
      }, 0);
    });
  }

  var cards = [];
  if (page === "customer-order") {
    rebuildCards();
    render(0);
    if (window.ProtoStore) {
      window.ProtoStore.subscribe(function () {
        DATA[page] = window.ProtoStore.orders();
        rebuildCards();
        activeTab = "basic";
        render(0);
      });
    }
  } else if (DATA[page] && DATA[page].length && document.getElementById("cards")) {
    /* 其余主从页用同一份数据重建为统一产品卡，替换 HTML 里的静态旧卡 */
    rebuildCards();
    render(0);
  } else {
    cards = Array.prototype.slice.call(document.querySelectorAll("#cards .card-item"));
    var init = 0;
    cards.forEach(function (c, i) { if (c.classList.contains("on")) init = i; });
    render(init);
  }
})();
