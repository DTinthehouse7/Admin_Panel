/* 产品档案：卡片列表 + 9-tab 详情面板 + 审核/取消审核/删除/新增 弹窗交互
 *         接 ProtoStore.products，持久化 + 跨页面同步 */
(function () {
  "use strict";

  /* 首次进入 localStorage 为空时的种子数据 */
  var SEED_PRODUCTS = [
    { code: "270001", name: "周大福字镜面锁包", audit: "已审核",
      category: "素金类 > 戒指 > 甜甜圈系列", purity: "999.9", material: "足金", craft: "油压",
      createTime: "2026-12-01 10:23:15", creator: "张三", updateTime: "2026-12-04 15:42:08", updater: "张三",
      weight: "3.25g", unit: "件", picCount: 6, spec: "圈口:17号 * 宽度:3.0mm", remark: "镜面锁包，字印定制",
      logs: [{ time: "2026-12-04 15:42:08", action: "审核通过", from: "待审核", to: "已审核", opinion: "符合设计规范", operator: "张三" },
             { time: "2026-12-01 10:23:15", action: "新增", from: "无", to: "待审核", opinion: "", operator: "张三" }] },
    { code: "270002", name: "花形挂坠", audit: "已审核",
      category: "素金类 > 吊坠 > 花形系列", purity: "999.9", material: "足金", craft: "油压",
      createTime: "2026-12-01 10:35:02", creator: "张三", updateTime: "2026-12-03 11:15:30", updater: "李四",
      weight: "2.80g", unit: "件", picCount: 4, spec: "直径:15mm * 厚度:2mm", remark: "",
      logs: [{ time: "2026-12-03 11:15:30", action: "审核通过", from: "待审核", to: "已审核", opinion: "", operator: "李四" },
             { time: "2026-12-01 10:35:02", action: "新增", from: "无", to: "待审核", opinion: "", operator: "张三" }] },
    { code: "270003", name: "长命百岁车花锁包", audit: "未通过",
      category: "素金类 > 锁包 > 车花系列", purity: "999.9", material: "足金", craft: "车花",
      createTime: "2026-12-02 09:12:48", creator: "王五", updateTime: "2026-12-04 16:08:20", updater: "张三",
      weight: "4.12g", unit: "件", picCount: 5, spec: "宽度:22mm * 高度:18mm", remark: "车花纹路需要重新设计",
      logs: [{ time: "2026-12-04 16:08:20", action: "审核不通过", from: "待审核", to: "未通过", opinion: "车花纹路效果不合格，请重新设计", operator: "张三" },
             { time: "2026-12-02 09:12:48", action: "新增", from: "无", to: "待审核", opinion: "", operator: "王五" }] },
    { code: "270004", name: "福字挂坠", audit: "已审核",
      category: "素金类 > 吊坠 > 字印系列", purity: "999.9", material: "足金", craft: "油压",
      createTime: "2026-12-02 09:45:33", creator: "王五", updateTime: "2026-12-04 14:22:50", updater: "张三",
      weight: "1.98g", unit: "件", picCount: 4, spec: "直径:12mm * 厚度:2mm", remark: "",
      logs: [{ time: "2026-12-04 14:22:50", action: "审核通过", from: "待审核", to: "已审核", opinion: "", operator: "张三" },
             { time: "2026-12-02 09:45:33", action: "新增", from: "无", to: "待审核", opinion: "", operator: "王五" }] },
    { code: "270005", name: "多边菱形转运珠", audit: "已审核",
      category: "素金类 > 转运珠 > 多边系列", purity: "999.9", material: "足金", craft: "CNC",
      createTime: "2026-12-03 08:30:15", creator: "李四", updateTime: "2026-12-05 10:02:40", updater: "李四",
      weight: "1.55g", unit: "件", picCount: 6, spec: "直径:10mm * 内孔:4mm", remark: "多面菱形切割",
      logs: [{ time: "2026-12-05 10:02:40", action: "审核通过", from: "待审核", to: "已审核", opinion: "", operator: "李四" },
             { time: "2026-12-03 08:30:15", action: "新增", from: "无", to: "待审核", opinion: "", operator: "李四" }] },
    { code: "270007", name: "小心形钥匙", audit: "待审核",
      category: "素金类 > 钥匙 > 心形系列", purity: "999.9", material: "足金", craft: "油压",
      createTime: "2026-12-04 14:15:22", creator: "王五", updateTime: "2026-12-04 14:15:22", updater: "王五",
      weight: "2.30g", unit: "件", picCount: 3, spec: "长度:20mm * 宽度:8mm", remark: "新系列设计",
      logs: [{ time: "2026-12-04 14:15:22", action: "新增", from: "无", to: "待审核", opinion: "", operator: "王五" }] },
    { code: "270008", name: "心形钥匙挂坠", audit: "已审核",
      category: "素金类 > 钥匙 > 心形系列", purity: "999.9", material: "足金", craft: "油压+车花",
      createTime: "2026-12-04 15:20:30", creator: "王五", updateTime: "2026-12-05 09:18:12", updater: "张三",
      weight: "2.45g", unit: "件", picCount: 5, spec: "长度:22mm * 宽度:9mm", remark: "",
      logs: [{ time: "2026-12-05 09:18:12", action: "审核通过", from: "待审核", to: "已审核", opinion: "", operator: "张三" },
             { time: "2026-12-04 15:20:30", action: "新增", from: "无", to: "待审核", opinion: "", operator: "王五" }] }
  ];

  var store = window.ProtoStore;
  if (!store) { console.warn("ProtoStore 未加载"); return; }

  /* 兼容：如果其它页面先把 products 设为空数组，手动替换为种子 */
  try {
    var raw = localStorage.getItem("mes_proto_v1");
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.products) && parsed.products.length === 0) {
        parsed.products = SEED_PRODUCTS.slice();
        localStorage.setItem("mes_proto_v1", JSON.stringify(parsed));
      }
    }
  } catch (e) { console.warn("store pre-check fail:", e.message); }
  store.ensure(null, SEED_PRODUCTS);

  var activeTab = "basic";
  var activeIdx = 0;
  var cardsWrap = document.getElementById("cards");
  var detail = document.getElementById("detail");

  function list() {
    var arr = store.products();
    arr.forEach(function (p) {
      if (window.UiStandard) p.audit = window.UiStandard.canonical(p.audit);
    });
    return arr;
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function chipClass(audit) {
    if (window.UiStandard) return window.UiStandard.tone(audit);
    return audit === "已审核" ? "green" : audit === "不通过" ? "red" : "blue";
  }

  function cardInner(r) {
    return window.RecordCard.productCard({
      code: r.code,
      name: r.name,
      image: window.RecordCard.productImage(r.code, r.name),
      codeLink: false,
      status: r.audit,
      tone: chipClass(r.audit),
      no: "",
      noLabel: "产品分类: ",
      numbers: [],
      meta: [
        ["成色标准", r.purity],
        ["工艺技术", r.craft],
        ["产品分类", r.category]
      ],
      checkbox: true
    });
  }

  function rebuildCards() {
    var arr = list();
    cardsWrap.innerHTML = arr.map(function (r) {
      return '<div class="card-item" onclick="window.__proto.selectCard(' + arr.indexOf(r) + ')">' + cardInner(r) + "</div>";
    }).join("");
    var cardEls = cardsWrap.querySelectorAll(".card-item");
    if (cardEls[activeIdx]) cardEls[activeIdx].classList.add("on");
    else if (cardEls[0]) { activeIdx = 0; cardEls[0].classList.add("on"); }
    else activeIdx = -1;
    document.getElementById("totalCount").textContent = arr.length;
    document.getElementById("selCount").textContent = "0";
  }

  function info(items, cols) {
    return '<div class="info"' + (cols ? ' style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))"' : "") + ">" +
      items.map(function (it) {
        return "<div><label>" + esc(it[0]) + "</label><b>" + esc(it[1]) + "</b></div>";
      }).join("") + "</div>";
  }

  function stats(list) {
    return '<div class="stats">' + list.map(function (s) {
      return '<div class="stat"><b>' + esc(s[0]) + "</b><span>" + esc(s[1]) + "</span></div>";
    }).join("") + "</div>";
  }

  function panelLogs(r) {
    var logs = r.logs || [];
    if (!logs.length) return '<div class="empty">暂无操作日志</div>';
    return '<div class="twrap"><table><thead><tr>' +
      '<th style="width:170px">操作时间</th><th style="width:110px">操作</th>' +
      '<th style="width:210px">状态变化</th><th>说明</th><th style="width:110px">操作人</th></tr></thead><tbody>' +
      logs.map(function (log) {
        return "<tr><td>" + esc(log.time) + "</td><td>" + esc(log.action) + "</td><td>" +
          esc(log.from) + " → " + esc(log.to) + "</td><td>" + esc(log.opinion || "—") + "</td><td>" +
          esc(log.operator) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function renderBasic(r) {
    return '<h3 class="sec">基本信息</h3>' + info([
      ["产品编码", r.code], ["产品名称", r.name], ["审核状态", r.audit], ["成色标准", r.purity],
      ["原料属性", r.material], ["工艺技术", r.craft], ["规格信息", r.spec], ["产品分类", r.category],
      ["创建人", r.creator], ["创建时间", r.createTime], ["更新人", r.updater], ["更新时间", r.updateTime]
    ], 4) + '<h3 class="sec">产品统计</h3>' + stats([
      [r.weight + "g", "单件重量"], [r.picCount, "产品图片"], [0, "订单关联"], [0, "库存数量"]
    ]) + '<h3 class="sec">工艺明细</h3>' +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th>工艺名称</th><th style="width:120px">加工商</th><th style="width:140px">使用设备</th><th>工艺标准</th></tr></thead><tbody>' +
      '<tr><td>1</td><td>油压</td><td>本厂油压车间</td><td>HY-001</td><td>GB/T 16552</td></tr>' +
      '<tr><td>2</td><td>执模</td><td>本厂执模车间</td><td>ZM-03</td><td>QB/T 1689</td></tr>' +
      '<tr><td>3</td><td>抛光</td><td>本厂抛光车间</td><td>PG-07</td><td>QB/T 1690</td></tr>' +
      "</tbody></table></div>";
  }

  /* ========= 5 个按截图还原的页签 ========= */

  /* 截图1：生产工序 — SOP时间轴 + 工序详情表单 */
  function renderProcess(r) {
    var processCards = [
      { idx: "1", name: "委外成品", code: "GXB M0059", tag: "外厂", tagCls: "blue", vendor: "深圳市顺誉珠宝有限公司" },
      { idx: "2", name: "油压", code: "GXB M0060", tag: "本厂", tagCls: "green", vendor: "本厂油压车间" },
      { idx: "3", name: "车花", code: "GXB M0061", tag: "外协", tagCls: "orange", vendor: "深圳市金筑时代创新科技有限公司" }
    ];
    var cur = processCards[0];
    return (
      '<div class="p-head-row">' +
        '<span class="p-head-label">产品编码</span><b>' + esc(r.code) + '</b>' +
        '<span class="p-head-label">产品名称</span><b>' + esc(r.name) + '</b>' +
        '<button type="button" class="btn" style="margin-left:auto">⛶ 全屏预览</button>' +
      '</div>' +
      '<h3 class="sec">SOP-标准作业流程指导</h3>' +
      '<div class="sop-timeline">' +
        '<button type="button" class="sop-nav" onclick="return false">‹</button>' +
        '<div class="sop-cards">' +
          processCards.map(function (p, i) {
            var active = i === 0 ? " on" : "";
            return '<div class="sop-card' + active + '">' +
              '<span class="sop-idx">' + p.idx + '</span>' +
              '<span class="sop-name">' + esc(p.name) + '</span>' +
              '<span class="sop-tag ' + p.tagCls + '">' + esc(p.tag) + '</span>' +
              '<div class="sop-vendor">' + esc(p.vendor) + '</div>' +
            '</div>';
          }).join("") +
        '</div>' +
        '<button type="button" class="sop-nav" onclick="return false">›</button>' +
      '</div>' +
      '<h3 class="sec">工序详情</h3>' +
      '<div class="proc-meta">' +
        '<div><label>工序名称</label><b>' + esc(cur.name) + '</b></div>' +
        '<div><label>工序编码</label><b>' + esc(cur.code) + '</b></div>' +
        '<div><label>关联前身</label><b>—</b></div>' +
      '</div>' +
      '<div class="proc-form">' +
        '<div class="pf-row"><label class="req">主/副主加工商</label>' +
          '<div class="pf-field blue-cell">深圳市顺誉珠宝有限公司 <span class="caret">▾</span></div></div>' +
        '<div class="pf-row"><label class="req">最小生产克重</label><div class="pf-field">1.6</div></div>' +
        '<div class="pf-row"><label class="req">最大生产克重</label><div class="pf-field">2.6</div></div>' +
        '<div class="pf-row"><label>工序启用</label><div class="pf-field">启用</div></div>' +
        '<div class="pf-row"><label>QC 质检</label><div class="pf-field">未启用</div></div>' +
        '<div class="pf-row"><label>QA 质检</label><div class="pf-field">启用</div></div>' +
        '<div class="pf-row"><label>均质</label><div class="pf-field">2.1</div></div>' +
        '<div class="pf-row"><label>损耗率</label><div class="pf-field">0</div></div>' +
        '<div class="pf-row"><label class="req">单价</label><div class="pf-field">52</div></div>' +
        '<div class="pf-row"><label class="req">计量单位</label><div class="pf-field">按数量(计件)</div></div>' +
        '<div class="pf-row"><label class="req">超产比例</label><div class="pf-field">200</div></div>' +
        '<div class="pf-row"><label class="req">合作方式</label><div class="pf-field">委托加工</div></div>' +
        '<div class="pf-row"><label>质检标准</label><div class="pf-field"><a class="link">点击查看</a></div></div>' +
        '<div class="pf-row"><label>质控标准指导书</label><div class="pf-field"></div></div>' +
      '</div>'
    );
  }

  /* 截图2：规格信息 — 规格属性表 + 规格组合表（空态） */
  function renderSpec(r) {
    return (
      '<div class="p-head-row">' +
        '<span class="p-head-label">产品分类</span><b>' + esc(r.category || "素金类/耳钉") + '</b>' +
      '</div>' +
      '<h3 class="sec">规格属性</h3>' +
      '<div class="twrap"><table><thead><tr>' +
        '<th style="width:220px">属性名称</th><th>属性值</th>' +
      '</tr></thead><tbody>' +
        '<tr><td>成色标准</td><td>' + esc(r.purity) + '</td></tr>' +
        '<tr><td>原料属性</td><td>' + esc(r.material) + '</td></tr>' +
        '<tr><td>单件重量</td><td>' + esc(r.weight) + 'g</td></tr>' +
        '<tr><td>规格描述</td><td>' + esc(r.spec) + '</td></tr>' +
        '<tr><td>单位</td><td>' + esc(r.unit) + '</td></tr>' +
      '</tbody></table></div>' +
      '<h3 class="sec">规格组合</h3>' +
      '<div class="twrap"><table><thead><tr>' +
        '<th style="width:60px">序号</th><th>规格名称</th><th>启用客户</th>' +
        '<th>未启用客户</th><th style="width:110px">启用状态</th>' +
      '</tr></thead><tbody>' +
        '<tr><td colspan="5"><div class="empty" style="padding:56px 0">暂无数据</div></td></tr>' +
      '</tbody></table></div>'
    );
  }

  /* 截图3：物料清单 — BOM 表格 */
  function renderBom(r) {
    return (
      '<div class="bar-right">' +
        '<button type="button" class="btn">⛶ 全屏预览</button>' +
        '<button type="button" class="btn">🔗 物料关系</button>' +
      '</div>' +
      '<div class="twrap"><table><thead><tr>' +
        '<th>规格信息</th><th>配料</th><th>规格</th><th style="width:130px">数量/重量</th><th style="width:80px">单位</th>' +
      '</tr></thead><tbody>' +
        '<tr><td>无</td><td class="blue">YL10001-定金板料</td><td>999.9</td><td>1</td><td>克</td></tr>' +
      '</tbody></table></div>'
    );
  }

  /* 截图4：加工商 — 全工序外排 + 部分工序外排 横向卡片 */
  function renderProcessor(r) {
    var allOutsource = [
      { name: "深圳市顺誉珠宝有限公司", ratio: "100%", feeMode: "按数量", unit: "克", price: 58, status: "启用", main: true, remark: "" },
      { name: "深圳市金筑时代创新科技有限公司", ratio: "100%", feeMode: "按数量", unit: "克", price: 59, status: "启用", main: false, remark: "" },
      { name: "深圳市恒金源科技有限公司", ratio: "100%", feeMode: "按数量", unit: "克", price: 58, status: "启用", main: false, remark: "" },
      { name: "深圳市尚崛珠宝有限公司", ratio: "100%", feeMode: "按数量", unit: "克", price: 58, status: "启用", main: false, remark: "" }
    ];
    var partOutsource = [
      { name: "深圳市兄弟铸造珠宝有限公司", ratio: "100%", feeMode: "按计件数量", unit: "克", price: 68, status: "启用", main: false, remark: "委托加工" },
      { name: "深圳市金筑时代创新科技有限公司", ratio: "100%", feeMode: "按数量", unit: "克", price: 65, status: "启用", main: false, remark: "" },
      { name: "深圳市恒金源科技有限公司", ratio: "100%", feeMode: "按数量", unit: "克", price: 71, status: "启用", main: false, remark: "" }
    ];
    function vendorCard(v) {
      var tag = '<span class="vd-tag ' + (v.main ? "main" : "sub") + '">' + (v.main ? "主" : "副") + "</span>";
      return '<div class="vd-card">' + tag +
        '<div class="vd-head"><b class="vd-name">' + esc(v.name) + '</b>' +
          '<span class="vd-status">' + esc(v.status) + '</span></div>' +
        '<div class="vd-ratio">超产比例：<b>' + esc(v.ratio) + '</b></div>' +
        '<div class="vd-remark">备注：<span>' + esc(v.remark || "") + '</span></div>' +
        '<div class="vd-foot">' +
          '<span>' + esc(v.feeMode) + '</span><span>单位：' + esc(v.unit) + '</span>' +
          '<b class="vd-price">单价：¥' + v.price + '</b>' +
        '</div>' +
      '</div>';
    }
    function vendorRow(title, list) {
      return '<h3 class="sec">' + title + '</h3>' +
        '<div class="vd-scroll">' +
          '<button type="button" class="sop-nav" onclick="return false">‹</button>' +
          '<div class="vd-track">' + list.map(vendorCard).join("") + '</div>' +
          '<button type="button" class="sop-nav" onclick="return false">›</button>' +
        '</div>';
    }
    return vendorRow("全工序外排", allOutsource) + vendorRow("部分工序外排", partOutsource);
  }

  /* 截图5：客户属性 — 产品信息网格 + 4张产品图片 */
  function renderCustomer(r) {
    var imgBoxes = ["正面图", "背面图", "左侧图", "右侧图"].map(function (label) {
      return '<div class="pic-box">' +
        '<div class="pic-empty">404<br><small>not found</small></div>' +
        '<div class="pic-label">' + label + '</div>' +
      '</div>';
    }).join("");
    return (
      '<h3 class="sec">产品信息</h3>' +
      info([
        ["产品编码", r.code], ["产品名称", r.name], ["关联仓库", "黄金仓"], ["产品系列", "耳钉"],
        ["产品分类", r.category], ["单位", r.unit], ["生产难度", r.difficulty || "999.5"], ["耗料", "否"],
        ["工艺技术", r.craft], ["原料属性", r.material], ["成色标准", r.purity], ["是否空心", "否"],
        ["是否焊点", "是"], ["产品版权", "自研"], ["预计用金", "3.3 克"], ["标准工费", "0 元"],
        ["生产成本", "0 元"], ["耗料比", "0%"], ["排产超量比", "100%"], ["专利号", ""],
        ["最小生产重", "2.1 克"], ["最大生产重", "3.3 克"], ["成品均重", "2.7 克"], ["备注", r.remark || ""]
      ], 4) +
      '<h3 class="sec">产品图片</h3>' +
      '<div class="pic-row">' + imgBoxes + '</div>'
    );
  }
  function renderCycle(r) {
    return '<h3 class="sec">生产周期</h3>' + stats([["7 天", "标准周期"], ["5 天", "紧急周期"], ["10 天", "常规交期"]]) +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th>阶段</th><th style="width:140px">预计工时</th><th>负责部门</th></tr></thead><tbody>' +
      '<tr><td>1</td><td>开模</td><td>1 天</td><td>模具车间</td></tr>' +
      '<tr><td>2</td><td>油压/铸造</td><td>1 天</td><td>油压车间</td></tr>' +
      '<tr><td>3</td><td>执模</td><td>1 天</td><td>执模车间</td></tr>' +
      '<tr><td>4</td><td>车花/压光</td><td>2 天</td><td>车花车间</td></tr>' +
      '<tr><td>5</td><td>抛光/电镀</td><td>1 天</td><td>抛光车间</td></tr>' +
      '<tr><td>6</td><td>质检</td><td>1 天</td><td>品质部</td></tr>' +
      "</tbody></table></div>";
  }
  function renderDesign(r) {
    var imgBank = ["u1762.png","u1764.png","u1766.png","u1767.png","u1779-0.png","u1785.png","u1788.png","u1790.png","u1793.png","u1800.png","u2004.png","u5702.png"];
    var picBoxes = Array.from({ length: 4 }).map(function (_, i) {
      var label = ["正面图", "侧面图", "背面图", "细节图"][i];
      if (i < r.picCount) {
        var imgName = imgBank[(r.code.charCodeAt(0) + i) % imgBank.length];
        return '<div style="width:140px;height:140px;border:1px solid #e5e8ee;border-radius:4px;overflow:hidden;background:#fff">' +
          '<img src="media/images/%E6%A1%A3%E6%A1%88-%E4%BA%A7%E5%93%81%E6%A1%A3%E6%A1%88/' + imgName + '" onerror="this.style.display=\'none\';this.parentNode.innerHTML=\'<div style=\\\'width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#b4bbc4;font-size:12px\\\'>' + label + '</div>\'" style="width:100%;height:100%;object-fit:cover">' +
          "</div>";
      }
      return '<div style="width:140px;height:140px;border:1px dashed #d9dee6;border-radius:4px;display:flex;align-items:center;justify-content:center;color:#b4bbc4;font-size:12px">' + label + "</div>";
    }).join("");
    return '<h3 class="sec">设计数据</h3>' + info([
      ["设计编码", "DES-" + r.code], ["设计版本", "V1.0"], ["设计人", "产品设计部"],
      ["设计日期", r.createTime.slice(0, 10)], ["3D 文件", r.code + ".step"], ["渲染图", r.code + ".png"]
    ], 3) + '<h3 class="sec">产品图片</h3>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap">' + picBoxes + "</div>";
  }

  var TAB_PANELS = { basic: renderBasic, customer: renderCustomer, processor: renderProcessor,
    process: renderProcess, spec: renderSpec, bom: renderBom,
    cycle: renderCycle, logs: panelLogs, design: renderDesign };
  /* 页签顺序按用户上传的截图对齐：基本信息 → 生产工序 → 规格信息 → 物料清单 → 加工商 → 客户属性 → 生产周期 → 设计数据 → 操作日志 */
  var TABS = [
    ["basic", "基本信息"], ["process", "生产工序"], ["spec", "规格信息"], ["bom", "物料清单"],
    ["processor", "加工商"], ["customer", "客户属性"], ["cycle", "生产周期"],
    ["design", "设计数据"], ["logs", "操作日志"]
  ];

  function head(r) {
    /* 按钮显隐/顺序统一来自 UiStandard 严格版矩阵；仅映射到本页已有弹窗 */
    var acts = window.UiStandard
      ? window.UiStandard.actionsFor(r.audit)
      : (r.audit === "已审核"
          ? [{ id: "cancelAudit", label: "取消审核", tone: "default" }]
          : r.audit === "不通过"
            ? [{ id: "audit", label: "审核", tone: "default" }, { id: "del", label: "删除", tone: "danger" }]
            : [{ id: "edit", label: "编辑", tone: "default" }, { id: "audit", label: "审核", tone: "default" }]);
    var dlgMap = { audit: "dlg-audit", cancelAudit: "dlg-cancel-audit", del: "dlg-delete" };

    return '<div class="dhead"><div class="dtabs">' + TABS.map(function (t) {
      return '<button type="button" class="dtab' + (t[0] === activeTab ? " on" : "") +
        '" onclick="window.__proto.setTab(\'' + t[0] + '\')">' + t[1] + "</button>";
    }).join("") + '</div><div class="dacts">' + acts.map(function (a) {
      var cls = "btn" + (a.tone === "primary" ? " primary" : a.tone === "danger" ? " danger" : "");
      if (a.id === "edit") {
        return '<button type="button" class="' + cls + '" onclick="event.stopPropagation();window.__proto.openEdit()">编辑</button>';
      }
      var dlgId = dlgMap[a.id];
      if (!dlgId) return "";
      return '<button type="button" class="' + cls + '" ' +
        'onclick="event.stopPropagation();window.__proto.open(\'' + dlgId + '\')">' + a.label + "</button>";
    }).join("") + "</div></div>";
  }

  function render() {
    var arr = list();
    var r = arr[activeIdx];
    if (!r) { detail.innerHTML = '<div class="empty" style="padding:40px 0">暂无选中产品</div>'; return; }
    var body = (TAB_PANELS[activeTab] || renderBasic)(r);
    detail.innerHTML = head(r) + body;
  }

  /* ========== 最稳方案：全局 window.__proto 对象 + HTML inline onclick ========== */

  function toast(msg) {
    if (!window.__toastEl) {
      window.__toastEl = document.createElement("div");
      window.__toastEl.style.cssText = "position:fixed;left:50%;top:14%;transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;padding:8px 16px;border-radius:4px;font-size:13px;z-index:99999;opacity:0;transition:opacity .18s ease;pointer-events:none";
      document.body.appendChild(window.__toastEl);
    }
    window.__toastEl.textContent = msg;
    window.__toastEl.style.opacity = "1";
    clearTimeout(window.__toastEl.__t);
    window.__toastEl.__t = setTimeout(function () { window.__toastEl.style.opacity = "0"; }, 1800);
  }

  function closeAll() {
    document.querySelectorAll(".dlg-mask").forEach(function (m) { m.classList.remove("open"); });
  }

  function open(dlgId) {
    if (!dlgId) { console.warn("[产品档案] open(): 缺少弹窗ID"); return; }
    closeAll();
    var m = document.getElementById(dlgId);
    if (!m) { console.warn("[产品档案] open(): 找不到 " + dlgId); return; }
    m.classList.add("open");
  }

  function selectCard(idx) {
    var arr = list();
    if (idx < 0 || idx >= arr.length) return;
    activeIdx = idx;
    var cardEls = cardsWrap.querySelectorAll(".card-item");
    cardEls.forEach(function (c, i) { c.classList.toggle("on", i === idx); });
    render();
  }

  function setTab(tabKey) {
    activeTab = tabKey;
    render();
  }

  /* ===== 编辑弹窗（多页签）===== */
  var EDIT_TABS = [
    ["basic", "基本信息"], ["process", "生产工序"], ["spec", "规格信息"], ["bom", "物料清单"],
    ["processor", "加工商"], ["customer", "客户属性"], ["cycle", "生产周期"], ["design", "设计数据"]
  ];
  var editTab = "basic";
  var editMode = "edit"; // "edit" | "add" — 新增/编辑共用同一表单，仅标题与数据来源不同

  function blankProduct() {
    // 新增模式：全部字段留空，只保留字段结构，不带截图示例值
    return {
      code: "", name: "", customer: "", contact: "", date: "", due: "",
      audit: "待审核", category: "", material: "", weight: "",
      unit: "", picCount: 0, spec: "", remark: "", purity: "",
      craft: "", logs: []
    };
  }
  // 值回填助手：新增模式返回空字符串（走 placeholder），编辑模式保留原值
  function V(x) { return editMode === "add" ? "" : x; }

  function ef(label, value, o) {
    o = o || {};
    var star = o.req ? '<i class="req">*</i>' : "";
    var ctrl;
    if (o.type === "select") {
      var first = value ? esc(value) : esc(o.ph || "请选择");
      ctrl = '<select class="ei' + (value ? "" : " ph") + '"><option>' + first + "</option></select>";
    } else {
      ctrl = '<input class="ei" value="' + esc(value == null ? "" : value) + '" placeholder="' + esc(o.ph || "") + '">';
    }
    return '<div class="ef' + (o.span2 ? " span2" : "") + '"><label>' + star + esc(label) + "</label>" + ctrl + "</div>";
  }

  function efSwitch(label, on) {
    return '<div class="ef"><label>' + esc(label) + '</label><div class="sw-wrap"><span class="switch' +
      (on ? " on" : "") + '"></span><em class="sw-txt">' + (on ? "启用" : "停用") + "</em></div></div>";
  }

  function editBasic(r) {
    return '<h3 class="sec">产品信息</h3>' +
      '<div class="ef-grid">' +
        ef("产品编码", r.code, { req: true, ph: "请输入产品编码" }) +
        '<div class="ef"><label><i class="req">*</i>产品分类</label><div class="ei select-val">' +
          esc(V(r.category)) + '<span class="clear">×</span></div></div>' +
        ef("产品名称", r.name, { req: true, ph: "请输入产品名称" }) +
        ef("产品系列", V("耳钉"), { ph: "请选择产品系列" }) +
        ef("关联仓库", V("黄金仓"), { req: true, type: "select" }) +
        ef("标准工费(元)", V("0"), { ph: "请输入" }) +
        ef("原料属性", r.material, { req: true, type: "select" }) +
        ef("成色标准", r.purity, { req: true, type: "select" }) +
        ef("单位", r.unit, { ph: "请选择单位" }) +
        ef("生产难度", "", { type: "select", ph: "请选择生产难度" }) +
        ef("耗料", "", { type: "select", ph: "请选择耗料" }) +
        ef("工艺技术", r.craft, { ph: "请输入工艺技术" }) +
        ef("是否空心", V("否"), { type: "select" }) +
        ef("是否焊点", V("是"), { type: "select" }) +
        ef("产品版权", V("自研"), { type: "select" }) +
        ef("预计用金(克)", V("3.3"), { req: true, ph: "请输入" }) +
        ef("生产成本(元)", V("0"), { ph: "请输入" }) +
        ef("排产超量比(%)", V("100"), { ph: "请输入" }) +
        ef("耗料比(%)", V("0"), { ph: "请输入" }) +
        ef("专利号", "", { ph: "请输入专利号" }) +
        ef("最小生产克重(克)", V("2.1"), { ph: "请输入" }) +
        ef("最大生产克重(克)", V("3.3"), { ph: "请输入" }) +
        ef("成品均重(克)", V("2.7"), { ph: "请输入" }) +
        ef("备注1", "", { ph: "请输入备注1" }) +
        ef("备注2", "", { ph: "请输入备注2" }) +
      "</div>" +
      '<h3 class="sec">产品图片</h3>' +
      '<div class="img-row">' +
        [1, 2, 3, 4].map(function () {
          return '<div class="img-up"><span class="up-ic">⬆</span><div class="img-404">404<br><small>not found</small></div></div>';
        }).join("") +
      "</div>";
  }

  function editProcess(r) {
    var isAdd = editMode === "add";
    var ck = isAdd ? "" : " checked";
    var steps = isAdd ? [] : [
      ["1", "车么打", "车花车间"], ["2", "压丝", "字印组"], ["3", "注水", "焊金车间"],
      ["4", "委外半成品", "车花车间"], ["5", "压丝", "车花车间"],
      ["6", "红蜡3D打印", "深圳市盛世金珠宝有限公司"]
    ];
    var cardsHtml = steps.length ? steps.map(function (s, i) {
      var last = i === steps.length - 1;
      return '<div class="sop-card' + (last ? " on" : "") + '">' +
        '<span class="sop-idx">' + s[0] + "</span>" +
        '<span class="sop-name">' + s[1] + "</span>" +
        (last ? '<span class="sop-tag orange">外</span>' : "") +
        '<div class="sop-vendor">' + esc(s[2]) + "</div></div>";
    }).join("") : '<div class="empty" style="padding:30px 0;width:100%">暂无工序，点击「＋ 添加工序」新增</div>';
    return '<div class="p-head-row"><span class="p-head-label">产品编码</span><b>' + esc(V(r.code)) + "</b>" +
        '<span class="p-head-label">产品名称</span><b>' + esc(r.name) + "</b></div>" +
      '<h3 class="sec">SOP-标准作业流程指导</h3>' +
      '<div class="p-head-row"><span class="p-head-label">产品编码</span><b>' + esc(V(r.code)) + "</b>" +
        '<span class="p-head-label">产品名称</span><b>' + esc(r.name) + "</b>" +
        '<button type="button" class="btn ml-auto">⛶ 全屏预览</button></div>' +
      '<div class="sop-timeline">' +
        '<button type="button" class="sop-nav">‹</button>' +
        '<div class="sop-cards">' + cardsHtml + "</div>" +
        '<button type="button" class="sop-nav">›</button>' +
        '<button type="button" class="btn">＋ 添加工序</button>' +
      "</div>" +
      '<div class="proc-row">' +
        "<span>工序名称：<b>" + esc(V("红蜡3D打印")) + "</b></span>" +
        "<span>工序编码：<b>" + esc(V("GXBM0056")) + "</b></span>" +
        '<label class="rad"><input type="radio" name="procType"' + ck + "> 本厂加工</label>" +
        '<label class="rad"><input type="radio" name="procType"> 委外加工</label>' +
        '<span>关联前身</span><select class="ei sm"><option>请选择</option></select>' +
      "</div>" +
      (isAdd ? "" : '<div class="subbar"><span class="sub-chip on">本厂加工</span>' +
        '<button type="button" class="btn danger sm ml-auto">删除</button></div>') +
      '<div class="ef-grid">' +
        '<div class="ef"><label><i class="req">*</i>工序类型</label><div class="radios">' +
          '<label class="rad"><input type="radio" name="ptype"' + ck + ">生产工艺</label>" +
          '<label class="rad"><input type="radio" name="ptype">生产流程</label></div></div>' +
        efSwitch("QC质检", false) +
        efSwitch("QC质检", false) +
        efSwitch("工序启用", false) +
        ef("车间", "", { req: true, type: "select", ph: "请选择" }) +
        ef("损耗率(%)", "", { ph: "请输入" }) +
        ef("计损方式", "", { type: "select", ph: "请选择" }) +
        ef("最小生产克重", "", { ph: "请输入" }) +
        ef("最大生产克重", "", { ph: "请输入" }) +
        ef("工时", "", { ph: "请输入" }) +
        ef("计费方式", "", { req: true, type: "select", ph: "请选择" }) +
        ef("计费单位", "", { req: true, type: "select", ph: "请选择" }) +
        ef("临时工单价(元)", "", { ph: "请输入" }) +
        ef("标准单价(元)", "", { ph: "请输入" }) +
        ef("规格", "", { ph: "请输入" }) +
      "</div>" +
      '<div class="ef"><label>工序标准</label><textarea class="ei" rows="4"></textarea></div>';
  }

  function editSpec(r) {
    return '<div class="p-head-row"><span class="p-head-label">产品分类</span><b>' + esc(V(r.category)) + "</b></div>" +
      '<div class="subbar"><span class="sub-chip on">基础信息</span>' +
        '<button type="button" class="btn primary sm">添加规格</button></div>' +
      '<div class="twrap"><table><thead><tr><th style="width:240px">属性名称</th><th>属性值</th></tr></thead><tbody>' +
        '<tr><td>&nbsp;</td><td></td></tr><tr><td>&nbsp;</td><td></td></tr>' +
      "</tbody></table></div>" +
      '<h3 class="sec">规格组合</h3>' +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th>规格名称</th>' +
        '<th>启用客户</th><th>未启用客户</th><th style="width:110px">启用状态</th></tr></thead><tbody>' +
        '<tr><td>1</td><td></td><td></td><td></td><td></td></tr>' +
        '<tr><td>2</td><td></td><td></td><td></td><td></td></tr>' +
        '<tr><td>3</td><td></td><td></td><td></td><td></td></tr>' +
      "</tbody></table></div>";
  }

  function editProcessor(r) {
    var isAdd = editMode === "add";
    var allOut = isAdd ? [] : [
      { name: "深圳市顺誉珠宝有限公司", price: 58, main: true },
      { name: "深圳市金筑时代创新科技有限公司", price: 59, main: false },
      { name: "深圳市恒金源科技有限公司", price: 58, main: false },
      { name: "深圳市尚品金业有限公司", price: 60, main: false }
    ];
    var partOut = isAdd ? [] : [
      { name: "深圳市兄弟铸造有限公司", price: 68, main: false },
      { name: "深圳市金筑时代创新科技有限公司", price: 65, main: false },
      { name: "深圳市恒金源科技有限公司", price: 71, main: false }
    ];
    function vcard(v) {
      var tag = '<span class="vd-tag ' + (v.main ? "main" : "sub") + '">' + (v.main ? "主" : "副") + "</span>";
      return '<div class="vd-card edit">' + tag +
        '<div class="vd-head"><b class="vd-name">' + esc(v.name) + '</b><span class="vd-status">启用</span></div>' +
        '<div class="vd-ratio">超产比例：<b>100%</b></div>' +
        '<div class="vd-remark">备注：<span></span></div>' +
        '<div class="vd-foot"><span>计费方式：按数量</span><span>单位：克</span>' +
          '<b class="vd-price">单价：¥' + v.price + "</b></div>" +
        '<div class="vd-ops"><span class="op-del">🗑</span><span class="op-edit">✎</span></div>' +
      "</div>";
    }
    function row(title, list) {
      var track = list.length ? list.map(vcard).join("")
        : '<div class="empty" style="padding:30px 0;width:100%">暂无数据，点击「＋ 新增」添加加工商</div>';
      return '<div class="sec-row"><h3 class="sec">' + title + '</h3>' +
          '<button type="button" class="btn primary sm">＋ 新增</button></div>' +
        '<div class="vd-scroll"><button type="button" class="sop-nav">‹</button>' +
          '<div class="vd-track">' + track + "</div>" +
          '<button type="button" class="sop-nav">›</button></div>';
    }
    return row("全工序外排", allOut) + row("部分工序外排", partOut);
  }

  function editCustomer(r) {
    var isAdd = editMode === "add";
    var chip = isAdd ? "" : '<span class="cust-chip on">安盛华集团 <i>×</i></span>';
    return '<div class="cust-tabs">' + chip +
        '<button type="button" class="btn sm">＋ 添加客户</button></div>' +
      '<div class="ef-grid">' +
        ef("客户产品编码", "", { ph: "请输入客户产品编码" }) +
        ef("成品最小克重(克)", V("2.08"), { ph: "请输入" }) +
        ef("成品最大克重(克)", V("3.08"), { ph: "请输入" }) +
        ef("成品均重(克)", V("2.58"), { ph: "请输入" }) +
        ef("工资/工值(元)", V("81"), { ph: "请输入" }) +
        ef("毛利率", V("100%"), { ph: "请输入" }) +
        ef("订单超量比(%)", V("100"), { req: true, ph: "请输入" }) +
        ef("合作方式", V("委托加工"), { req: true, type: "select" }) +
        ef("发单形式", V("一订单多件制"), { req: true, ph: "请选择发单形式" }) +
        ef("配石来源", "", { type: "select", ph: "请选择配石来源" }) +
        ef("备注", "", { ph: "请输入备注" }) +
        efSwitch("按规格信息流转", false) +
      "</div>" +
      '<div class="sub-tabs"><span class="sub-chip on">客户规格</span><span class="sub-chip">字印信息</span>' +
        '<button type="button" class="btn primary sm ml-auto">添加规格</button></div>' +
      '<div class="twrap"><table><thead><tr><th style="width:60px">序号</th><th>规格名称</th>' +
        '<th style="width:140px">启用状态</th><th style="width:120px">操作</th></tr></thead><tbody>' +
        '<tr><td colspan="4"><div class="empty" style="padding:64px 0">暂无数据</div></td></tr>' +
      "</tbody></table></div>";
  }

  function editPlaceholder(name) {
    return '<div class="empty" style="padding:90px 0">「' + esc(name) + '」页签内容待补充（本次未提供截图）</div>';
  }

  function renderEdit() {
    var root = document.getElementById("editRoot");
    if (!root) return;
    var titleEl = document.getElementById("editTitle");
    if (titleEl) titleEl.textContent = editMode === "add" ? "新增产品" : "编辑";
    var r;
    if (editMode === "add") {
      r = blankProduct();
    } else {
      r = list()[activeIdx];
      if (!r) { root.innerHTML = '<div class="empty" style="padding:60px 0">请先在产品列表中选择一个产品</div>'; return; }
    }
    var body;
    if (editTab === "basic") body = editBasic(r);
    else if (editTab === "process") body = editProcess(r);
    else if (editTab === "spec") body = editSpec(r);
    else if (editTab === "processor") body = editProcessor(r);
    else if (editTab === "customer") body = editCustomer(r);
    else {
      var nm = "页签";
      EDIT_TABS.forEach(function (t) { if (t[0] === editTab) nm = t[1]; });
      body = editPlaceholder(nm);
    }
    root.innerHTML =
      '<div class="edit-tabs">' + EDIT_TABS.map(function (t) {
        return '<button type="button" class="edit-tab' + (t[0] === editTab ? " on" : "") +
          '" onclick="window.__proto.setEditTab(\'' + t[0] + '\')">' + t[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="edit-body">' + body + "</div>";
  }

  function openEdit() {
    editMode = "edit";
    editTab = "basic";
    renderEdit();
    open("dlg-edit");
  }

  function openAdd() {
    editMode = "add";
    editTab = "basic";
    renderEdit();
    open("dlg-edit");
  }

  function setEditTab(k) {
    editTab = k;
    renderEdit();
  }

  function saveEdit() {
    closeAll();
    toast(editMode === "add" ? "新增成功（原型演示）" : "保存成功（原型演示）");
  }

  function submit(kind) {
      var arr = list();
    var r = arr[activeIdx];
    if (!r) { toast("请先选择产品"); return; }

    if (kind === "audit") {
      var checked = document.querySelector('#dlg-audit input[name="auditResult"]:checked');
      var pass = !checked || checked.value === "pass";
      var opinion = document.querySelector("#dlg-audit textarea");
      var res = store.transitionProduct("audit", r.code, { pass: pass, opinion: opinion ? opinion.value : "" });
      if (!res.ok) { toast(res.message); return; }
      closeAll(); rebuildCards(); render();
      toast("审核" + (pass ? "通过" : "不通过") + "完成");
    } else if (kind === "cancelAudit") {
      var res2 = store.transitionProduct("cancelAudit", r.code, {});
      if (!res2.ok) { toast(res2.message); return; }
      closeAll(); rebuildCards(); render();
      toast("取消审核完成");
    } else if (kind === "delete") {
      var res3 = store.transitionProduct("delete", r.code, {});
      if (!res3.ok) { toast(res3.message); return; }
      activeIdx = Math.min(activeIdx, Math.max(0, list().length - 1));
      closeAll(); rebuildCards(); render();
      toast("已删除");
    } else {
      toast("未知操作：" + kind);
    }
  }

  // 暴露全局对象
  window.__proto = {
    open: open,
    close: closeAll,
    submit: submit,
    toast: toast,
    selectCard: selectCard,
    setTab: setTab,
    openEdit: openEdit,
    openAdd: openAdd,
    setEditTab: setEditTab,
    saveEdit: saveEdit,
    list: list,
    activeIdx: function () { return activeIdx; }
  };

  /* mask 点击关闭（遮罩本身） */
  document.querySelectorAll(".dlg-mask").forEach(function (m) {
    m.addEventListener("click", function (e) {
      if (e.target === m) { closeAll(); }
    });
  });

  /* ESC 关闭 */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll();
  });

  /* checkbox / 全选 */
  var checkAll = document.getElementById("checkAll");
  var selCount = document.getElementById("selCount");
  var clearSel = document.getElementById("clearSel");
  checkAll.addEventListener("change", function () {
    var cks = cardsWrap.querySelectorAll(".card-item .ck");
    cks.forEach(function (c) { c.checked = checkAll.checked; });
    selCount.textContent = checkAll.checked ? cks.length : 0;
  });
  cardsWrap.addEventListener("change", function (e) {
    if (e.target.classList.contains("ck")) {
      selCount.textContent = cardsWrap.querySelectorAll(".card-item .ck:checked").length;
    }
  });
  clearSel.addEventListener("click", function () {
    cardsWrap.querySelectorAll(".card-item .ck").forEach(function (c) { c.checked = false; });
    selCount.textContent = 0;
    checkAll.checked = false;
  });
  document.getElementById("btnBatchAudit").addEventListener("click", function () {
    var arr = list();
    var selected = [];
    cardsWrap.querySelectorAll(".card-item").forEach(function (card, index) {
      var ck = card.querySelector(".ck");
      if (ck && ck.checked && arr[index]) selected.push(arr[index]);
    });
    if (!selected.length) { toast("请先勾选需要审核的产品"); return; }
    var eligible = [], skipped = [];
    selected.forEach(function (p) {
      var status = window.UiStandard ? window.UiStandard.canonical(p.audit) : p.audit;
      if (status === "待审核" || status === "不通过") eligible.push(p);
      else skipped.push({ label: p.code + " " + p.name, reason: status === "已审核" ? "已审核；如需修改请先取消审核" : "当前状态不可审核" });
    });
    if (!eligible.length) { toast("所选产品均不可审核：" + skipped.map(function (x) { return x.label; }).join("、")); return; }
    window.ProtoUI.audit({
      count: selected.length, skip: skipped.length, skipDetails: skipped,
      onSubmit: function (pass, opinion) {
        var ok = 0, failed = [];
        eligible.forEach(function (p) {
          var res = store.transitionProduct("audit", p.code, { pass: pass, opinion: opinion });
          if (res.ok) ok++; else failed.push(p.code + "：" + res.message);
        });
        closeAll(); rebuildCards(); render();
        toast("已处理 " + ok + " 条" + (skipped.length ? "，跳过 " + skipped.length + " 条" : "") + (failed.length ? "，失败 " + failed.length + " 条" : ""));
      }
    });
  });

  document.getElementById("btnReset").addEventListener("click", function () {
    document.querySelectorAll(".filters input").forEach(function (i) { i.value = ""; });
    document.querySelectorAll(".filters select").forEach(function (s) { s.selectedIndex = 0; });
    toast("已重置筛选条件");
  });

  /* store 订阅 */
  store.subscribe(function () {
    var arr = list();
    if (activeIdx >= arr.length) activeIdx = arr.length - 1;
    rebuildCards();
    render();
  });

  /* 支持从工序派发等页面带 ?code= 打开并定位产品；
     演示编码（PJ300xx）在产品档案中没有对应记录时，补一条只读演示档案，避免打开后仍是无关产品。 */
  function locateByCode() {
    var code = new URLSearchParams(location.search).get("code");
    if (!code) return;
    var arr = list();
    var idx = arr.findIndex(function (p) { return String(p.code) === code; });
    if (idx < 0 && /^PJ\d+$/i.test(code)) {
      var demoNames = {
        PJ30002: "迪士尼转运珠黄金吊坠", PJ30003: "CNC车花喷星耳饰",
        PJ30004: "古法金圆满手镯", PJ30005: "黄金转运珠吊坠",
        PJ30006: "黄金素圈戒指", PJ30007: "3D硬金生肖吊坠", PJ30008: "古法金祥云手镯"
      };
      arr.unshift({
        code: code, name: demoNames[code] || "工序派发产品", audit: "已审核",
        category: "素金类 > 吊坠 > 转运珠系列", purity: "999.9", material: "足金", craft: "CNC",
        createTime: "2026-12-01 09:30:00", creator: "张三", updateTime: "", updater: "",
        weight: "—", unit: "件", picCount: 1, spec: "以派发明细中的规格为准", remark: "由工序派发产品编码打开的演示档案",
        logs: [{ time: "2026-12-01 09:30:00", action: "新增", from: "无", to: "待审核", opinion: "", operator: "张三" }]
      });
      store.saveProducts(arr);
      idx = 0;
    }
    if (idx >= 0) {
      activeIdx = idx;
      activeTab = "basic";
      rebuildCards();
      render();
      var selected = cardsWrap.querySelectorAll(".card-item")[idx];
      if (selected && selected.scrollIntoView) selected.scrollIntoView({ block: "nearest" });
    }
  }

  rebuildCards();
  render();
  locateByCode();

})();
