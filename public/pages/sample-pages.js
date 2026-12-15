/* 样品档案、入库、出库与只读库存：仅使用原型本地数据，不连接真实库存或硬件 */
(function () {
  "use strict";

  var UI = window.ProtoUI;
  var store = window.ProtoStore;
  var ARCHIVE = "sample-archives";
  var INBOUND = "sample-inbound";
  var OUTBOUND = "sample-outbound";
  var DOC = "sample-records";

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function asText(value) { return value == null ? "" : String(value); }
  function orDash(value) { return value == null || value === "" ? "—" : value; }
  function withUnit(value, unit) { return value == null || value === "" ? "" : value + (unit || ""); }
  function newId(prefix) { return prefix + Date.now() + "-" + Math.floor(Math.random() * 10000); }

  function numericError(data, keys) {
    for (var i = 0; i < keys.length; i++) {
      var value = data[keys[i]];
      if (value != null && value !== "" && (!isFinite(Number(value)) || Number(value) < 0)) {
        return "数值字段不能为负数或非数字";
      }
    }
    return "";
  }

  function codeUnique(data, old, list, label, field) {
    field = field || "code";
    if (list.some(function (r) { return r[field] === data[field] && (!old || r.id !== old.id); })) {
      return label + "已存在";
    }
    return "";
  }

  function dateInRange(r, query) {
    var date = asText(r[query.field || "bizDate"]).slice(0, 10);
    if (query.from && (!date || date < query.from)) return false;
    if (query.to && (!date || date > query.to)) return false;
    return true;
  }

  function itemText(r) {
    return (r.items || []).map(function (it) {
      return [it.code, it.name, it.sampleCategory, it.goldType, it.series, it.spec, it.size, it.concept, it.remark].join(" ");
    }).join(" ");
  }

  function itemSummary(r) {
    if (!r.items || !r.items.length) return "原页未提供明细";
    return r.items.map(function (it) {
      return (it.code || "—") + " " + (it.name || "");
    }).join("；");
  }

  function stampBeforeSave(data, old) {
    var d = new Date();
    function pad(n) { return n < 10 ? "0" + n : String(n); }
    var now = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " +
      pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
    if (old) {
      data.updater = "演示用户";
      data.updateTime = now;
    } else {
      if (!data.creator) data.creator = "演示用户";
      if (!data.createTime) data.createTime = now;
      data.updater = "";
      data.updateTime = "";
    }
  }

  function snapshotNote(text) {
    return function (root) {
      var card = root.querySelector(".pc-filter-card");
      if (!card) return;
      var note = document.createElement("div");
      note.className = "sample-data-note";
      note.textContent = text;
      card.insertAdjacentElement("afterend", note);
    };
  }

  function seedLog(time, action, from, to) {
    return { time: time, action: action, from: from || "", to: to || "", opinion: "", operator: "周八" };
  }

  /* ------------------------------ 样品档案 ------------------------------ */

  var archiveFieldGroups = [
    {
      title: "基本信息",
      fields: [
        { name: "code", label: "样版编码", required: true },
        { name: "name", label: "样版名称", required: true },
        { name: "source", label: "样版来源", type: "select", options: ["市场购买", "客户样版", "加工商来版", "研发设计"] },
        { name: "sampleType", label: "样版类型", type: "select", options: ["金版", "蜡件", "数据"] },
        { name: "customer", label: "所属客户" },
        { name: "producer", label: "加工商" },
        { name: "goldType", label: "样版金类", type: "select", options: ["素金", "硬金", "镶嵌", "其他"] },
        { name: "category", label: "产品分类", type: "select", options: ["吊坠", "耳钉", "戒指", "手链", "手镯", "项链", "婚庆/手串"] },
        { name: "series", label: "产品系列", type: "select", options: ["吊坠", "耳钉", "戒指", "手链", "手镯", "项链", "婚庆/手串", "花语系列", "纯净之美", "幸运象征", "甜甜圈系列", "其他"] },
        { name: "unit", label: "单位", placeholder: "如：件" },
        { name: "specCategory", label: "规格分类", placeholder: "如：项链类>黄金项链" },
        { name: "spec", label: "规格信息", placeholder: "如：长12mm*宽22mm" },
        { name: "enabled", label: "启用状态", type: "select", options: ["启用", "停用"] },
        { name: "concept", label: "款式概念元素", placeholder: "如：甜甜圈系列" },
        { name: "craft", label: "工艺技术", type: "select", options: ["5D烧氰", "油压", "倒模", "3D", "5D", "古法", "5G", "5GCNC"] },
        { name: "purity", label: "成色标准", type: "select", options: ["999.3", "999.5", "999", "980", "970", "950", "920", "999.9", "锌zn", "铜cu", "钛"] },
        { name: "supplyBrand", label: "供应链品牌" },
        { name: "hollow", label: "是否空心", type: "select", options: ["是", "否"] },
        { name: "materialCategory", label: "原料分类", type: "select", options: ["足金", "K金", "24K金"] },
        { name: "issueMode", label: "发单形式", type: "select", options: ["一单一件制", "一单多件制"] },
        { name: "settlement", label: "结算方式", type: "select", options: ["工费结算", "工费加抵价"] },
        { name: "welded", label: "是否焊点", type: "select", options: ["是", "否"] },
        { name: "copyright", label: "产品版权" },
        { name: "patent", label: "专利号" }
      ]
    },
    {
      title: "克重、工费与备注",
      fields: [
        { name: "minWeight", label: "最小生产克重", type: "number", min: 0, step: "any", unit: "克" },
        { name: "maxWeight", label: "最大生产克重", type: "number", min: 0, step: "any", unit: "克" },
        { name: "stamp", label: "生产字印" },
        { name: "finishedMin", label: "成品最小克重", type: "number", min: 0, step: "any", unit: "克" },
        { name: "finishedMax", label: "成品最大克重", type: "number", min: 0, step: "any", unit: "克" },
        { name: "finishedAvg", label: "成品均重", type: "number", min: 0, step: "any", unit: "克" },
        { name: "productionFee", label: "生产工费", type: "number", min: 0, step: "any" },
        { name: "productionCost", label: "生产成本", type: "number", min: 0, step: "any" },
        { name: "grossMargin", label: "毛利率", type: "number", min: 0, step: "any", unit: "%" },
        { name: "remark1", label: "备注1", type: "textarea", full: true },
        { name: "remark2", label: "备注2", type: "textarea", full: true }
      ]
    },
    {
      title: "列表卡片快照（原页）",
      fields: [
        { name: "cardSeries", label: "卡片产品系列" },
        { name: "cardSpec", label: "卡片规格原文", full: true }
      ]
    },
    {
      title: "图片与附件",
      fields: [
        { name: "productImage", label: "产品图片", type: "file", accept: "image/*" },
        { name: "stampFile", label: "字印文件", type: "file", accept: "*/*" },
        { name: "stampImage", label: "字印图片", type: "file", accept: "image/*" },
        { name: "frontImage", label: "正面图", type: "file", accept: "image/*" },
        { name: "backImage", label: "背面图", type: "file", accept: "image/*" },
        { name: "leftImage", label: "左侧图", type: "file", accept: "image/*" },
        { name: "rightImage", label: "右侧图", type: "file", accept: "image/*" },
        { name: "attachment", label: "其他附件", type: "file", accept: "*/*" }
      ]
    }
  ];

  var archiveCollections = [
    {
      key: "producers", tab: "生产商", title: "生产商 / 加工商", add: "添加生产商",
      columns: [
        { key: "name", label: "加工商名称", width: 150 },
        { key: "type", label: "主/副", width: 80, options: ["主", "副"] },
        { key: "deliveryDays", label: "交货周期", width: 90 },
        { key: "minWeight", label: "最小克重", width: 90 },
        { key: "maxWeight", label: "最大克重", width: 90 },
        { key: "craft", label: "工艺技术", width: 110 },
        { key: "unitPrice", label: "单价/元", width: 90 },
        { key: "loss", label: "损耗/克", width: 90 },
        { key: "overRate", label: "超产比例/%", width: 100 },
        { key: "remark", label: "备注", width: 140 }
      ]
    },
    {
      key: "accessories", tab: "辅料配件", title: "辅料配件", add: "添加辅料配件",
      columns: [
        { key: "name", label: "配件名称", width: 190 },
        { key: "spec", label: "规格", width: 130 },
        { key: "unit", label: "单位", width: 70 },
        { key: "qty", label: "数量/重量", width: 100 },
        { key: "originalCategory", label: "原始分类", width: 110 },
        { key: "remark", label: "备注", width: 170 }
      ]
    },
    {
      key: "bom", tab: "物料清单", title: "物料关系 / 配料", add: "添加物料",
      columns: [
        { key: "name", label: "配料", width: 210 },
        { key: "category", label: "分类", width: 100 },
        { key: "qty", label: "数量/重量", width: 110 },
        { key: "unit", label: "单位", width: 80 },
        { key: "spec", label: "规格", width: 150 },
        { key: "remark", label: "备注", width: 160 }
      ]
    },
    {
      key: "specs", tab: "规格信息", title: "规格组合", add: "添加规格",
      columns: [
        { key: "code", label: "规格编码", width: 145 },
        { key: "name", label: "规格名称", width: 250 },
        { key: "length", label: "长度", width: 90 },
        { key: "thickness", label: "厚度", width: 90 },
        { key: "width", label: "宽度", width: 90 },
        { key: "status", label: "启用状态", width: 100, options: ["启用", "停用"] }
      ]
    },
    {
      key: "processes", tab: "生产工序", title: "生产工序", add: "添加工序",
      columns: [
        { key: "name", label: "工序名称", width: 110 },
        { key: "standard", label: "工序标准", width: 210 },
        { key: "workTime", label: "工序工时", width: 100 },
        { key: "standardPrice", label: "标准单价", width: 100 },
        { key: "tempPrice", label: "临时工单价", width: 110 },
        { key: "processType", label: "工序类型", width: 100 },
        { key: "qualityStandard", label: "质检标准", width: 180 }
      ]
    }
  ];

  function blankArchive() {
    var data = {};
    archiveFieldGroups.forEach(function (group) {
      group.fields.forEach(function (f) { data[f.name] = ""; });
    });
    archiveCollections.forEach(function (c) { data[c.key] = []; });
    data.lockStatus = "";
    data.audit = "待审核";
    data.logs = [];
    return data;
  }

  function archiveRecord(code, name, extra) {
    return Object.assign(blankArchive(), {
      id: "sample-archive-" + code,
      code: code,
      name: name,
      audit: "待审核",
      creator: "",
      createTime: "",
      updater: "",
      updateTime: ""
    }, extra || {});
  }

  var firstSpecs = [
    ["270001-001", "长度10mm*厚度10mm*宽度10mm", "启用"],
    ["270001-002", "长度10mm*厚度10mm*宽度12mm", ""],
    ["270001-003", "长度10mm*厚度12mm*宽度10mm", ""],
    ["270001-004", "长度12mm*厚度10mm*宽度10mm", ""],
    ["270001-005", "长度12mm*厚度12mm*宽度10mm", ""],
    ["270001-006", "长度10mm*厚度12mm*宽度12mm", ""],
    ["270001-007", "长度12mm*厚度10mm*宽度12mm", ""],
    ["270001-008", "长度12mm*厚度12mm*宽度12mm", ""]
  ].map(function (row) {
    return { code: row[0], name: row[1], status: row[2], length: "", thickness: "", width: "" };
  });

  var archiveSeed = [
    archiveRecord("270001", "周大福字镜面锁包", {
      source: "市场购买", sampleType: "金版", customer: "周大福", producer: "兄弟珠宝",
      goldType: "素金", category: "吊坠", series: "戒指", unit: "件",
      spec: "长12mm*宽22mm", cardSeries: "吊坠", cardSpec: "长:47.5宽:42.7 高:13",
      concept: "甜甜圈系列", craft: "油压", purity: "999.9", supplyBrand: "供应商1",
      hollow: "是", materialCategory: "足金", issueMode: "一单多件制", settlement: "工费结算",
      welded: "", copyright: "无", patent: "", minWeight: "22.22", maxWeight: "",
      stamp: "ash", finishedMin: "", finishedMax: "", finishedAvg: "",
      productionFee: "35", productionCost: "10.17", grossMargin: "70.94",
      lockStatus: "待锁定",
      creators: "",
      producers: [
        { name: "加工商1", type: "主", deliveryDays: "2天", minWeight: "2.3", maxWeight: "4.5", craft: "普通工艺", unitPrice: "6", loss: "0.07", overRate: "15", remark: "" },
        { name: "加工商2", type: "副", deliveryDays: "", minWeight: "", maxWeight: "", craft: "", unitPrice: "7", loss: "0.08", overRate: "20", remark: "" }
      ],
      accessories: [
        { name: "线芯4.0mm", spec: "", unit: "克", qty: "2.32", originalCategory: "", remark: "" },
        { name: "红色小号72号线", spec: "", unit: "克", qty: "4.56", originalCategory: "", remark: "" }
      ],
      bom: [
        { name: "10001-镀金貔貅蜡珠", category: "配件", qty: "", unit: "", spec: "", remark: "" },
        { name: "30001-蜡板", category: "原料", qty: "235.56", unit: "克", spec: "", remark: "" },
        { name: "30003-纯金", category: "原料", qty: "2.22", unit: "克", spec: "", remark: "" },
        { name: "10003-光沙电铸铜", category: "", qty: "", unit: "", spec: "", remark: "" },
        { name: "30001-弹力线", category: "辅料", qty: "", unit: "", spec: "", remark: "" }
      ],
      specs: firstSpecs,
      processes: [
        { name: "上圈", standard: "1，绕线：戴劳..", workTime: "3.5分钟", standardPrice: "6.00", tempPrice: "4.00", processType: "", qualityStandard: "" }
      ],
      logs: [
        seedLog("2024-05-05 14:22:12", "创建"),
        seedLog("2024-05-05 16:32:11", "锁定"),
        seedLog("2024-05-05 18:22:22", "解锁"),
        seedLog("2024-05-05 19:22:16", "修改")
      ]
    }),
    archiveRecord("270002", "花形挂坠", { lockStatus: "已锁定" }),
    archiveRecord("270003", "长命百岁车花锁包"),
    archiveRecord("270004", "福字挂坠"),
    archiveRecord("270005", "多边菱形转运珠"),
    archiveRecord("270007", "小心形钥匙"),
    archiveRecord("270008", "心形钥匙挂坠"),
    archiveRecord("240012", "光沙电铸吊坠")
  ];

  function archiveInfoFields() {
    var fields = [
      { label: "样版编码", key: "code" }, { label: "样版名称", key: "name" },
      { label: "审核状态", key: "audit" }, { label: "锁版状态（原页）", key: "lockStatus" }
    ];
    archiveFieldGroups.forEach(function (group) {
      group.fields.forEach(function (f) {
        if (["code", "name", "productImage", "stampFile", "stampImage", "frontImage", "backImage", "leftImage", "rightImage", "attachment"].indexOf(f.name) >= 0) return;
        fields.push({
          label: f.label,
          value: function (r) {
            var value = r[f.name];
            if (f.unit) return withUnit(value, f.unit);
            return value;
          }
        });
      });
    });
    fields.push(
      { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
      { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" }
    );
    return fields;
  }

  function detailTable(columns, rows, emptyText) {
    var head = columns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("");
    var body = rows && rows.length ? rows.map(function (row) {
      return "<tr>" + columns.map(function (c) {
        var value = c.value ? c.value(row) : row[c.key];
        return "<td>" + UI.esc(orDash(value)) + "</td>";
      }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="' + columns.length + '"><div class="empty">' + UI.esc(emptyText || "暂无数据") + "</div></td></tr>";
    return '<div class="pc-table-wrap sample-sub-wrap"><table class="pc-table sample-sub-table"><thead><tr>' +
      head + "</tr></thead><tbody>" + body + "</tbody></table></div>";
  }

  function archiveTab(r, tab) {
    var collection = archiveCollections.filter(function (c) { return c.key === tab; })[0];
    if (collection) {
      return '<h3 class="pc-sec">' + UI.esc(collection.title) + "</h3>" +
        detailTable(collection.columns, r[collection.key], "原页未展示或尚未录入明细");
    }
    if (tab === "files") {
      var fileColumns = archiveFieldGroups.filter(function (g) { return g.title === "图片与附件"; })[0].fields
        .map(function (f) { return { label: f.label, key: f.name }; });
      return '<h3 class="pc-sec">附件信息</h3>' +
        detailTable(fileColumns, [r], "暂无附件") +
        '<div class="sample-data-note">原页图片只保留字段与文件名示例，未迁移图片内容；原型不会真正上传、预览或校验文件。</div>';
    }
    return "";
  }

  function formControl(field, value) {
    var name = UI.esc(field.name);
    var val = value == null ? "" : value;
    if (field.type === "select") {
      return '<select data-field="' + name + '"><option value="">请选择</option>' +
        field.options.map(function (o) {
          return '<option value="' + UI.esc(o) + '"' + (String(o) === String(val) ? " selected" : "") + ">" + UI.esc(o) + "</option>";
        }).join("") + "</select>";
    }
    if (field.type === "textarea") {
      return '<textarea data-field="' + name + '" placeholder="请输入' + UI.esc(field.label) + '">' + UI.esc(val) + "</textarea>";
    }
    if (field.type === "file") {
      return '<input type="file" data-field="' + name + '" accept="' + UI.esc(field.accept || "*/*") + '">' +
        '<div class="sample-file-name">当前：' + UI.esc(val || "未选择") + "；仅记录文件名，不上传文件</div>";
    }
    return '<input type="' + UI.esc(field.type || "text") + '" data-field="' + name + '" value="' + UI.esc(val) + '"' +
      (field.min != null ? ' min="' + field.min + '"' : "") +
      (field.step ? ' step="' + field.step + '"' : "") +
      ' placeholder="' + UI.esc(field.placeholder || ("请输入" + field.label)) + '">';
  }

  function fieldHtml(field, value) {
    return '<div class="pc-form-item' + (field.full ? " full" : "") + '"><label>' +
      (field.required ? "<i>*</i>" : "") + UI.esc(field.label) + "</label>" + formControl(field, value) + "</div>";
  }

  function collectionForm(collection, draft) {
    var rows = draft[collection.key] || [];
    var head = collection.columns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("");
    var body = rows.length ? rows.map(function (row, index) {
      var cells = collection.columns.map(function (c) {
        var value = row[c.key] == null ? "" : row[c.key];
        var input;
        if (c.options) {
          input = '<select class="sample-cell-input" data-collection="' + collection.key + '" data-index="' + index + '" data-key="' + c.key + '">' +
            '<option value="">请选择</option>' + c.options.map(function (o) {
              return '<option value="' + UI.esc(o) + '"' + (o === value ? " selected" : "") + ">" + UI.esc(o) + "</option>";
            }).join("") + "</select>";
        } else {
          input = '<input class="sample-cell-input" style="min-width:' + (c.width || 110) + 'px" data-collection="' +
            collection.key + '" data-index="' + index + '" data-key="' + c.key + '" value="' + UI.esc(value) +
            '" placeholder="' + UI.esc(c.label) + '">';
        }
        return "<td>" + input + "</td>";
      }).join("");
      return "<tr><td>" + (index + 1) + "</td>" + cells +
        '<td><button type="button" class="link danger" data-collection-del="' + collection.key + '" data-index="' + index + '">删除</button></td></tr>';
    }).join("") : '<tr><td colspan="' + (collection.columns.length + 2) + '"><div class="empty">暂无明细，可点击“' +
      UI.esc(collection.add) + "”</div></td></tr>";
    return '<section class="sample-edit-section"><div class="sample-section-head"><h4>' + UI.esc(collection.title) +
      '</h4><button type="button" class="btn sm primary" data-collection-add="' + collection.key + '">+ ' +
      UI.esc(collection.add) + "</button></div>" +
      '<div class="pc-table-wrap"><table class="pc-table sample-edit-table"><thead><tr><th>序号</th>' + head +
      "<th>操作</th></tr></thead><tbody>" + body + "</tbody></table></div></section>";
  }

  function openArchiveForm(old, persist) {
    var isEdit = !!old;
    var draft = old ? clone(old) : blankArchive();
    archiveCollections.forEach(function (c) {
      if (!Array.isArray(draft[c.key])) draft[c.key] = [];
    });
    var mask = UI.modal({
      title: isEdit ? "编辑样品档案" : "新增样版",
      wide: true, right: true,
      body: '<div id="sample-archive-body"></div>',
      footer: '<span class="sample-form-note">' + (isEdit ? "编辑保留原审核状态与日志" : "新增表单为空，保存后进入待审核") + "</span>" +
        '<button type="button" class="btn" data-pc-close>取消</button>' +
        '<button type="button" class="btn primary" id="sample-archive-save">保存</button>',
      onMount: function (m) {
        mask = m;
        m.querySelector(".pc-dialog").classList.add("sample-archive-dialog");
        m.querySelector("#sample-archive-save").onclick = save;
        paint();
      }
    });

    function paint() {
      var body = mask.querySelector("#sample-archive-body");
      body.innerHTML = archiveFieldGroups.map(function (group) {
        return '<section class="sample-form-section"><h4>' + UI.esc(group.title) + '</h4><div class="pc-form-grid three">' +
          group.fields.map(function (f) { return fieldHtml(f, draft[f.name]); }).join("") +
          "</div></section>";
      }).join("") + archiveCollections.map(function (c) { return collectionForm(c, draft); }).join("");

      body.querySelectorAll("[data-field]").forEach(function (el) {
        var eventName = el.type === "file" || el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(eventName, function () {
          draft[el.getAttribute("data-field")] = el.type === "file"
            ? (el.files && el.files[0] ? el.files[0].name : draft[el.getAttribute("data-field")])
            : el.value;
        });
      });
      body.querySelectorAll("[data-collection]").forEach(function (el) {
        var eventName = el.tagName === "SELECT" ? "change" : "input";
        el.addEventListener(eventName, function () {
          var key = el.getAttribute("data-collection");
          var index = Number(el.getAttribute("data-index"));
          draft[key][index][el.getAttribute("data-key")] = el.value;
        });
      });
      body.querySelectorAll("[data-collection-add]").forEach(function (btn) {
        btn.onclick = function () {
          draft[btn.getAttribute("data-collection-add")].push({});
          paint();
        };
      });
      body.querySelectorAll("[data-collection-del]").forEach(function (btn) {
        btn.onclick = function () {
          var key = btn.getAttribute("data-collection-del");
          draft[key].splice(Number(btn.getAttribute("data-index")), 1);
          paint();
        };
      });
    }

    function save() {
      var res = persist(draft, old);
      if (!res.ok) { UI.toast(res.message, true); return; }
      UI.closeModal();
    }
  }

  function initArchive() {
    store.ensureRecords(ARCHIVE, archiveSeed);
    var page;
    page = window.ProtoRecordPage.init({
      title: "样品档案", storageKey: ARCHIVE, idPrefix: "sample-archive-",
      filters: [
        { name: "code", label: "样版编码", placeholder: "请输入样版编码" },
        { name: "name", label: "样版名称", placeholder: "请输入样版名称", match: function (r) { return [r.name, r.series, r.goldType, r.concept, r.stamp].join(" "); } },
        { name: "category", label: "产品分类", type: "select", options: ["吊坠", "耳钉", "戒指", "手链", "手镯", "项链", "婚庆/手串"] },
        { name: "source", label: "样版来源", type: "select", options: ["市场购买", "客户样版", "加工商来版", "研发设计"] },
        { name: "spec", label: "规格", placeholder: "请输入规格信息", match: function (r) { return [r.spec, r.cardSpec, r.specCategory].join(" "); } },
        { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"] }
      ],
      cardTitle: function (r) {
        return [r.code, r.name].filter(Boolean).join("-") || "未命名样版";
      },
      cardLines: [
        { label: "产品系列", value: function (r) { return r.cardSeries || r.category || r.series; } },
        { label: "样版来源", key: "source" },
        { label: "规格", value: function (r) { return r.cardSpec || r.spec; } },
        { label: "锁版状态", key: "lockStatus" }
      ],
      infoTitle: "样品信息",
      infoFields: archiveInfoFields(),
      tabs: [
        { id: "base", label: "基本信息" }, { id: "producers", label: "生产商" },
        { id: "accessories", label: "辅料配件" }, { id: "bom", label: "物料清单" },
        { id: "specs", label: "规格信息" }, { id: "processes", label: "生产工序" },
        { id: "files", label: "附件信息" }, { id: "log", label: "操作日志" }
      ],
      renderTab: archiveTab,
      customForm: openArchiveForm,
      validateSave: function (data, old, list) {
        if (!data.code) return "请填写样版编码";
        if (!data.name) return "请填写样版名称";
        var unique = codeUnique(data, old, list, "样版编码");
        if (unique) return unique;
        var numericKeys = archiveFieldGroups.filter(function (g) { return g.title === "克重、工费与备注"; })[0]
          .fields.filter(function (f) { return f.type === "number"; }).map(function (f) { return f.name; });
        var err = numericError(data, numericKeys);
        if (err) return err;
        for (var i = 0; i < archiveCollections.length; i++) {
          var c = archiveCollections[i];
          var rows = data[c.key] || [];
          for (var j = 0; j < rows.length; j++) {
            if (c.key === "specs" && !rows[j].code) return "规格第 " + (j + 1) + " 行请填写规格编码";
            if (c.key !== "specs" && !rows[j].name) return c.title + "第 " + (j + 1) + " 行请填写名称";
          }
        }
        stampBeforeSave(data, old);
        return "";
      },
      extraActions: [{ id: "print", label: "打印" }],
      onAction: function (action) { if (action === "print") UI.print(); },
      showExport: true, exportName: "样品档案", doc: DOC,
      exportColumns: [
        { label: "样版编码", key: "code" }, { label: "样版名称", key: "name" }, { label: "审核状态", key: "audit" },
        { label: "锁版状态", key: "lockStatus" }, { label: "样版来源", key: "source" },
        { label: "样版类型", key: "sampleType" }, { label: "所属客户", key: "customer" },
        { label: "加工商", key: "producer" }, { label: "样版金类", key: "goldType" },
        { label: "产品分类", key: "category" }, { label: "产品系列", key: "series" },
        { label: "卡片产品系列", key: "cardSeries" }, { label: "单位", key: "unit" },
        { label: "规格分类", key: "specCategory" }, { label: "启用状态", key: "enabled" },
        { label: "规格信息", key: "spec" }, { label: "卡片规格原文", key: "cardSpec" },
        { label: "款式概念元素", key: "concept" }, { label: "工艺技术", key: "craft" },
        { label: "成色标准", key: "purity" }, { label: "是否空心", key: "hollow" },
        { label: "原料分类", key: "materialCategory" }, { label: "发单形式", key: "issueMode" },
        { label: "结算方式", key: "settlement" }, { label: "最小生产克重", key: "minWeight" },
        { label: "最大生产克重", key: "maxWeight" }, { label: "生产字印", key: "stamp" },
        { label: "生产工费", key: "productionFee" }, { label: "生产成本", key: "productionCost" },
        { label: "毛利率", key: "grossMargin" }, { label: "生产商", value: function (r) { return (r.producers || []).map(function (x) { return x.name; }).join("；"); } },
        { label: "规格", value: function (r) { return (r.specs || []).map(function (x) { return x.code + " " + x.name; }).join("；"); } }
      ],
      onRender: snapshotNote("原档案页标注共 168 条，仅保留可辨认的 8 个样版名称/编码；首条详情、8 条规格及生产商等示例来自原页不同区域，未证明属于同一时点。锁版、图片和复杂 BOM 关系仅作只读保留。")
    });
    return page;
  }

  /* ------------------------------ 出入库单据 ------------------------------ */

  function sampleItem(extra) {
    return Object.assign({
      code: "", name: "", qty: "", goldWeight: "", sampleCategory: "", goldType: "",
      series: "", size: "", sendDate: "", returnDate: "", concept: "", remark: ""
    }, extra || {});
  }

  function billRecord(id, code, sourceListCode, nature, extra) {
    return Object.assign({
      id: id,
      code: code || "",
      sourceListCode: sourceListCode || "",
      nature: nature || "",
      customer: "",
      warehouse: "",
      company: "",
      purchaser: "",
      deliverer: "",
      deliveryNo: "",
      receiver: "",
      bizDate: "",
      operator: "",
      remark: "",
      attachment: "",
      audit: "待审核",
      creator: "",
      createTime: "",
      updater: "",
      updateTime: "",
      totalQtyText: "",
      totalWeightText: "",
      totalAmountText: "",
      items: []
    }, extra || {});
  }

  var inboundNames = [
    ["110001", "花形挂坠", "金版", "素金"],
    ["110002", "长命百岁车花锁包", "金版", "素金"],
    ["110003", "福字挂坠", "金版", "素金"],
    ["110004", "长命百岁拉丝锁包", "金版", "素金"],
    ["110005", "多边菱形转运珠", "金版", "硬金"],
    ["110006", "小心形钥匙", "蜡件", "硬金"],
    ["110007", "心形钥匙挂坠", "蜡件", "硬金"],
    ["110008", "长命富贵锁包", "蜡件", "硬金"],
    ["110009", "长命百岁拉丝锁包", "蜡件", "硬金"],
    ["110010", "福字苹果挂坠", "蜡件", "硬金"]
  ];

  function inboundItems() {
    return inboundNames.map(function (row) {
      return sampleItem({
        code: row[0], name: row[1], qty: "1", goldWeight: "21.21",
        sampleCategory: row[2], goldType: row[3], series: "吊坠", size: "2.25cm",
        sendDate: "2024-05-07", returnDate: "2024-05-07", remark: "-"
      });
    });
  }

  function outboundItems() {
    return inboundNames.map(function (row, index) {
      return sampleItem({
        code: row[0], name: row[1], qty: "1", goldWeight: "21.21",
        sampleCategory: row[2], goldType: row[3], series: "吊坠", size: "2.25cm",
        concept: index < 2 ? "花语系列" : "甜甜圈系列", remark: "-"
      });
    });
  }

  var inboundSeed = [
    billRecord("sample-in-1", "RK202401010001", "FS2024051700004", "采购入库", {
      customer: "周大福", warehouse: "样版仓1", company: "深圳安盛华集团",
      purchaser: "王宝祥", deliverer: "李逵天", deliveryNo: "DD20240402110",
      bizDate: "2025-04-11", operator: "赵六", audit: "已审核",
      totalQtyText: "120", totalWeightText: "52.55", items: inboundItems(),
      logs: [
        seedLog("2024-05-05 14:22:12", "创建"),
        seedLog("2024-05-05 16:32:11", "锁定"),
        seedLog("2024-05-05 18:22:22", "解锁"),
        seedLog("2024-05-05 19:22:16", "修改")
      ]
    }),
    billRecord("sample-in-2", "", "FS2024051700005", "客户样板", { warehouse: "样版仓1" }),
    billRecord("sample-in-3", "", "FS2024051700006", ""),
    billRecord("sample-in-4", "", "FS2024051700007", ""),
    billRecord("sample-in-5", "", "FS2024051700008", "研发设计", { warehouse: "样版仓1" }),
    billRecord("sample-in-6", "", "FS2024051700009", ""),
    billRecord("sample-in-7", "", "FS2024051700010", "")
  ];

  var outboundSeed = [
    billRecord("sample-out-1", "FS202401010001", "FC2024051600005", "领用出库", {
      customer: "周大福", warehouse: "样版仓1", company: "深圳安盛华集团",
      receiver: "王宝祥", bizDate: "2024-04-12", operator: "赵六", audit: "待审核",
      remark: "-", totalQtyText: "120", totalWeightText: "52.55", totalAmountText: "500.55",
      items: outboundItems(),
      logs: [
        seedLog("2024-05-05 14:22:12", "创建"),
        seedLog("2024-05-05 16:32:11", "锁定"),
        seedLog("2024-05-05 18:22:22", "解锁"),
        seedLog("2024-05-05 19:22:16", "修改")
      ]
    }),
    billRecord("sample-out-2", "", "FC2024051600006", ""),
    billRecord("sample-out-3", "", "FC2024051600007", ""),
    billRecord("sample-out-4", "", "FC2024051600008", ""),
    billRecord("sample-out-5", "", "FC2024051600009", ""),
    billRecord("sample-out-6", "", "FC2024051600010", ""),
    billRecord("sample-out-7", "", "FC2024051600011", "")
  ];

  function billItemsHtml(r, kind) {
    var isIn = kind === "in";
    var columns = [
      { label: "序号", value: function (row, i) { return i + 1; } },
      { label: "样板编码", key: "code" }, { label: "样版名称", key: "name" },
      { label: "数量", key: "qty" },
      { label: "金重", value: function (it) { return withUnit(it.goldWeight, "克"); } },
      { label: isIn ? "样版分类" : "版类", key: "sampleCategory" },
      { label: "样版金类 / 金类", key: "goldType" }, { label: "产品系列 / 系列", key: "series" },
      { label: "圈口/尺寸", key: "size" }
    ];
    if (isIn) {
      columns.push({ label: "送版日期", key: "sendDate" }, { label: "归还日期", key: "returnDate" });
    } else {
      columns.push({ label: "款式概念/设计特点/元素", key: "concept" });
    }
    columns.push({ label: "备注", key: "remark" });
    var rows = r.items || [];
    var head = columns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("");
    var body = rows.length ? rows.map(function (it, rowIndex) {
      return "<tr>" + columns.map(function (c) {
        var value = c.value ? c.value(it, rowIndex) : it[c.key];
        return "<td>" + UI.esc(orDash(value)) + "</td>";
      }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="' + columns.length + '"><div class="empty">原静态页未展示该单明细，可在编辑时补录</div></td></tr>';
    var totals = [];
    if (r.totalQtyText) totals.push("数量 " + r.totalQtyText);
    if (r.totalWeightText) totals.push("金重 " + r.totalWeightText + " 克");
    if (r.totalAmountText) totals.push("金额 ¥" + r.totalAmountText);
    return '<h3 class="pc-sec sample-bill-sec">' + (isIn ? "入库明细" : "出库明细") + "</h3>" +
      '<div class="pc-table-wrap"><table class="pc-table sample-bill-table"><thead><tr>' + head + "</tr></thead><tbody>" +
      body + "</tbody></table></div>" +
      '<div class="sample-total-note">' + (totals.length ? "原页合计快照：" + UI.esc(totals.join("；")) + "。" : "") +
      "合计不按当前可见明细自动重算，不联动库存。</div>";
  }

  function billHeaderFields(kind) {
    var isIn = kind === "in";
    var fields = [
      { name: "code", label: "单据编号", required: true, placeholder: "详情页编号；唯一性待确认" },
      { name: "sourceListCode", label: "列表编码（原页）", placeholder: "如原列表 FS/FC 编号" },
      { name: "nature", label: isIn ? "入库性质" : "出库性质", required: true, list: isIn ? "sample-in-natures" : "sample-out-natures" },
      { name: "customer", label: isIn ? "所属客户" : "客户名称" },
      { name: "warehouse", label: isIn ? "入库仓库" : "出库仓库", required: true, list: "sample-warehouses" },
      { name: "company", label: "所属公司", required: true },
      { name: "bizDate", label: isIn ? "入库日期" : "出库日期", type: "date", required: true },
      { name: "operator", label: "操作人员" }
    ];
    if (isIn) {
      fields.push({ name: "purchaser", label: "采购人员" }, { name: "deliverer", label: "来货送货人" },
        { name: "deliveryNo", label: "来货单号" });
    } else {
      fields.push({ name: "receiver", label: "交收人" });
    }
    fields.push({ name: "remark", label: "备注", type: "textarea", full: true });
    fields.push({ name: "attachment", label: isIn ? "入库附件" : "出库附件", type: "file", full: true, accept: "*/*" });
    return fields;
  }

  function billItemColumns(kind) {
    var isIn = kind === "in";
    var columns = [
      { key: "code", label: "样板编码", width: 110 }, { key: "name", label: "样版名称", width: 170 },
      { key: "qty", label: "数量", width: 80, type: "number", min: 0, step: "any" },
      { key: "goldWeight", label: "金重/克", width: 95, type: "number", min: 0, step: "any" },
      { key: "sampleCategory", label: isIn ? "样版分类" : "版类", width: 95, list: "sample-version-types" },
      { key: "goldType", label: "金类", width: 90, list: "sample-gold-types" },
      { key: "series", label: "系列", width: 100 }, { key: "size", label: "圈口/尺寸", width: 105 }
    ];
    if (isIn) {
      columns.push({ key: "sendDate", label: "送版日期", width: 125, type: "date" });
      columns.push({ key: "returnDate", label: "归还日期", width: 125, type: "date" });
    } else {
      columns.push({ key: "concept", label: "款式概念/元素", width: 150 });
    }
    columns.push({ key: "remark", label: "备注", width: 130 });
    return columns;
  }

  function openBillForm(kind, old, persist) {
    var isIn = kind === "in";
    var isEdit = !!old;
    var draft = old ? clone(old) : billRecord("", "", "", "");
    if (!Array.isArray(draft.items)) draft.items = [];
    var headerFields = billHeaderFields(kind);
    var itemColumns = billItemColumns(kind);
    var mask = UI.modal({
      title: (isEdit ? "编辑" : "新增") + (isIn ? "入库单" : "出库单"),
      wide: true, right: true,
      body: '<div id="sample-bill-body"></div>',
      footer: '<span class="sample-form-note">' + (isEdit ? "编辑保留原审核状态与日志" : "新增表头与明细均为空，保存后进入待审核") + "</span>" +
        '<button type="button" class="btn" data-pc-close>取消</button>' +
        '<button type="button" class="btn primary" id="sample-bill-save">保存单据</button>',
      onMount: function (m) {
        mask = m;
        m.querySelector(".pc-dialog").classList.add("sample-bill-dialog");
        m.querySelector("#sample-bill-save").onclick = save;
        paint();
      }
    });

    function dataLists() {
      var inNatures = ["采购入库", "生产入库", "调拨入库", "退货入库", "退料入库", "其他入库", "市场购买", "客户样板", "研发设计"];
      var outNatures = ["领用出库", "调拨出库", "盘盈出库", "退货出库", "其他出库"];
      function list(id, values) {
        return '<datalist id="' + id + '">' + values.map(function (v) { return '<option value="' + UI.esc(v) + '">'; }).join("") + "</datalist>";
      }
      return list("sample-in-natures", inNatures) + list("sample-out-natures", outNatures) +
        list("sample-warehouses", ["样版仓1", "样版仓2", "样版仓3"]) +
        list("sample-version-types", ["金版", "蜡件", "数据"]) +
        list("sample-gold-types", ["素金", "硬金", "镶嵌", "其他"]) +
        list("sample-archive-codes", archiveSeed.map(function (r) { return r.code; }).concat(inboundNames.map(function (r) { return r[0]; })));
    }

    function headerHtml() {
      return dataLists() + '<h4 class="sample-form-title">' + (isIn ? "入库信息" : "出库信息") +
        '</h4><div class="pc-form-grid three">' + headerFields.map(function (f) {
          var value = draft[f.name];
          var control;
          if (f.type === "textarea") control = '<textarea data-bill="' + f.name + '">' + UI.esc(value || "") + "</textarea>";
          else if (f.type === "file") control = '<input type="file" data-bill="' + f.name + '">' +
            '<div class="sample-file-name">当前：' + UI.esc(value || "未选择") + "；仅记录文件名</div>";
          else control = '<input type="' + (f.type || "text") + '" data-bill="' + f.name + '" value="' + UI.esc(value || "") + '"' +
            (f.list ? ' list="' + f.list + '"' : "") + ' placeholder="请输入' + UI.esc(f.label) + '">';
          return '<div class="pc-form-item' + (f.full ? " full" : "") + '"><label>' + (f.required ? "<i>*</i>" : "") +
            UI.esc(f.label) + "</label>" + control + "</div>";
        }).join("") + "</div>";
    }

    function itemsHtml() {
      var head = itemColumns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("");
      var rows = draft.items;
      var body = rows.length ? rows.map(function (it, index) {
        return "<tr><td>" + (index + 1) + "</td>" + itemColumns.map(function (c) {
          var value = it[c.key] == null ? "" : it[c.key];
          return '<td><input class="sample-cell-input" style="min-width:' + (c.width || 110) + 'px" type="' + (c.type || "text") +
            '" data-item-index="' + index + '" data-item-key="' + c.key + '" value="' + UI.esc(value) + '"' +
            (c.list ? ' list="' + c.list + '"' : c.key === "code" ? ' list="sample-archive-codes"' : "") +
            (c.min != null ? ' min="' + c.min + '"' : "") + (c.step ? ' step="' + c.step + '"' : "") +
            ' placeholder="' + UI.esc(c.label) + '"></td>';
        }).join("") + '<td><button type="button" class="link danger" data-item-del="' + index + '">删除</button></td></tr>';
      }).join("") : '<tr><td colspan="' + (itemColumns.length + 2) + '"><div class="empty">暂无明细，请点击“添加样版”</div></td></tr>';
      return '<section class="sample-edit-section"><div class="sample-section-head"><h4>' + (isIn ? "入库明细" : "出库明细") +
        '</h4><button type="button" class="btn sm primary" id="sample-item-add">+ 添加样版</button></div>' +
        '<div class="pc-table-wrap"><table class="pc-table sample-edit-table"><thead><tr><th>序号</th>' + head +
        "<th>操作</th></tr></thead><tbody>" + body + "</tbody></table></div>" +
        '<div class="sample-form-tip">可手工录入或参照样版编码；原型不校验档案是否存在、不占用库存，也不自动计算合计。新单至少一条明细，历史缺明细单据可在编辑时补录。</div></section>';
    }

    function paint() {
      var body = mask.querySelector("#sample-bill-body");
      body.innerHTML = headerHtml() + itemsHtml();
      body.querySelectorAll("[data-bill]").forEach(function (el) {
        el.addEventListener(el.type === "file" ? "change" : "input", function () {
          draft[el.getAttribute("data-bill")] = el.type === "file"
            ? (el.files && el.files[0] ? el.files[0].name : draft[el.getAttribute("data-bill")])
            : el.value;
        });
      });
      body.querySelectorAll("[data-item-index]").forEach(function (el) {
        el.addEventListener("input", function () {
          var index = Number(el.getAttribute("data-item-index"));
          draft.items[index][el.getAttribute("data-item-key")] = el.value;
        });
      });
      var add = body.querySelector("#sample-item-add");
      if (add) add.onclick = function () { draft.items.push(sampleItem()); paint(); };
      body.querySelectorAll("[data-item-del]").forEach(function (btn) {
        btn.onclick = function () {
          draft.items.splice(Number(btn.getAttribute("data-item-del")), 1);
          paint();
        };
      });
    }

    function save() {
      var res = persist(draft, old);
      if (!res.ok) { UI.toast(res.message, true); return; }
      UI.closeModal();
    }
  }

  function initBill(kind) {
    var isIn = kind === "in";
    var pageKey = isIn ? INBOUND : OUTBOUND;
    var title = isIn ? "样品入库管理" : "样品出库管理";
    var root = document.getElementById("pc-app");
    store.ensureRecords(pageKey, isIn ? inboundSeed : outboundSeed);
    var dateQuery = { from: "", to: "" };
    var page;

    function dateMatch(field, boundary) {
      return function (r) {
        var active = boundary === "from" ? dateQuery.from : dateQuery.to;
        if (!active) return "";
        var query = { field: "bizDate", from: dateQuery.from, to: dateQuery.to };
        return dateInRange(r, query) ? active : "__sample_date_no_match__";
      };
    }

    var infoFields = [
      { label: "单据编号", key: "code" }, { label: "列表编码（原页）", key: "sourceListCode" },
      { label: isIn ? "入库性质" : "出库性质", key: "nature" },
      { label: isIn ? "所属客户" : "客户名称", key: "customer" },
      { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" },
      { label: "所属公司", key: "company" }, { label: "审核状态", key: "audit" }
    ];
    if (isIn) {
      infoFields.push({ label: "采购人员", key: "purchaser" }, { label: "来货送货人", key: "deliverer" },
        { label: "来货单号", key: "deliveryNo" });
    } else {
      infoFields.push({ label: "交收人", key: "receiver" });
    }
    infoFields.push(
      { label: isIn ? "入库日期" : "出库日期", key: "bizDate" }, { label: "操作人员", key: "operator" },
      { label: "备注", key: "remark" }, { label: "创建人", key: "creator" },
      { label: "创建时间", key: "createTime" }, { label: "更新人", key: "updater" },
      { label: "更新时间", key: "updateTime" }
    );

    var natureOptions = isIn
      ? ["采购入库", "生产入库", "调拨入库", "退货入库", "退料入库", "其他入库", "市场购买", "客户样板", "研发设计"]
      : ["领用出库", "调拨出库", "盘盈出库", "退货出库", "其他出库"];

    page = window.ProtoRecordPage.init({
      title: title, storageKey: pageKey, idPrefix: isIn ? "sample-in-" : "sample-out-",
      filters: [
        { name: "code", label: isIn ? "入库编码" : "出库编码", placeholder: "单据编号 / 列表编码", match: function (r) { return [r.code, r.sourceListCode].join(" "); } },
        { name: "nature", label: isIn ? "入库性质" : "出库性质", type: "select", options: natureOptions },
        { name: "customer", label: isIn ? "所属客户" : "客户名称", placeholder: "请输入客户" },
        { name: "sample", label: "样版信息", placeholder: "编码 / 名称 / 系列", match: itemText },
        { name: "dateFrom", label: isIn ? "入库日期起" : "出库日期起", type: "date", match: dateMatch("bizDate", "from") },
        { name: "dateTo", label: isIn ? "入库日期止" : "出库日期止", type: "date", match: dateMatch("bizDate", "to") },
        { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"] }
      ],
      cardTitle: function (r) { return r.sourceListCode || r.code || "未填写单据编号"; },
      cardLines: [
        { label: "单据编号", value: function (r) { return r.code || (r.sourceListCode ? "详情编号未展示" : "原页未展示"); } },
        { label: isIn ? "入库性质" : "出库性质", key: "nature" },
        { label: isIn ? "入库仓库" : "出库仓库", key: "warehouse" },
        { label: "日期 / 操作", value: function (r) { return asText(r.bizDate || "—") + " / " + asText(r.operator || "—"); } }
      ],
      infoTitle: isIn ? "入库信息" : "出库信息",
      infoFields: infoFields,
      afterInfo: function (r) { return billItemsHtml(r, kind); },
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      customForm: function (old, persist) { openBillForm(kind, old, persist); },
      validateSave: function (data, old, list) {
        if (!data.code) return "请填写单据编号";
        var unique = codeUnique(data, old, list, "单据编号");
        if (unique) return unique;
        if (!data.nature) return "请填写单据性质";
        if (!data.warehouse) return "请填写仓库";
        if (!data.company) return "请填写所属公司";
        if (!data.bizDate) return "请选择日期";
        if (!old && !(data.items || []).length) return "请至少添加一条样版明细";
        for (var i = 0; i < (data.items || []).length; i++) {
          var it = data.items[i];
          if (!it.code || !it.name) return "第 " + (i + 1) + " 行请填写样板编码和样版名称";
          if (it.qty === "" || Number(it.qty) <= 0) return "第 " + (i + 1) + " 行数量必须大于 0";
          var err = numericError(it, ["qty", "goldWeight"]);
          if (err) return "第 " + (i + 1) + " 行：" + err;
        }
        stampBeforeSave(data, old);
        return "";
      },
      extraActions: [{ id: "export-items", label: "导出明细" }, { id: "print", label: "打印" }],
      onAction: function (action, r) {
        if (action === "print") { UI.print(); return; }
        if (action !== "export-items") return;
        var rows = (r.items || []).map(function (it) {
          return Object.assign({}, it, { billCode: r.code, sourceListCode: r.sourceListCode, bizDate: r.bizDate, customer: r.customer, audit: r.audit });
        });
        UI.downloadCsv((r.code || r.sourceListCode || "未命名单据") + "-样品明细.csv", [
          { label: "单据编号", key: "billCode" }, { label: "列表编码", key: "sourceListCode" },
          { label: "日期", key: "bizDate" }, { label: "客户", key: "customer" },
          { label: "样板编码", key: "code" }, { label: "样版名称", key: "name" },
          { label: "数量", key: "qty" }, { label: "金重/克", key: "goldWeight" },
          { label: "样版分类/版类", key: "sampleCategory" }, { label: "金类", key: "goldType" },
          { label: "系列", key: "series" }, { label: "圈口/尺寸", key: "size" },
          { label: "送版日期", key: "sendDate" }, { label: "归还日期", key: "returnDate" },
          { label: "款式概念", key: "concept" }, { label: "备注", key: "remark" },
          { label: "审核状态", key: "audit" }
        ], rows);
        UI.toast(rows.length ? "已导出当前单据明细" : "当前单据没有可导出的明细", !rows.length);
      },
      showExport: true, exportName: title, doc: DOC,
      exportColumns: [
        { label: "单据编号", key: "code" }, { label: "列表编码", key: "sourceListCode" },
        { label: isIn ? "入库性质" : "出库性质", key: "nature" },
        { label: "客户", key: "customer" }, { label: "仓库", key: "warehouse" },
        { label: "所属公司", key: "company" }, { label: "日期", key: "bizDate" },
        { label: "操作人员", key: "operator" }, { label: "审核状态", key: "audit" },
        { label: "明细", value: itemSummary }, { label: "备注", key: "remark" }
      ],
      onRender: snapshotNote(isIn
        ? "原入库页标注共 168 条，仅保留 7 个可辨认列表编码及 1 张详情单据的 10 行示例；FS 列表编号与 RK 详情编号同时保留，未擅自合并。其余空白不补造。"
        : "原出库页标注共 168 条，仅保留 7 个可辨认列表编码及 1 张详情单据的 10 行示例；FC 列表编号与 FS 详情编号同时保留。审核、导出和明细均为本地原型交互。")
    });

    function syncDateQuery() {
      var from = root.querySelector('[data-query="dateFrom"]');
      var to = root.querySelector('[data-query="dateTo"]');
      dateQuery.from = from ? from.value : "";
      dateQuery.to = to ? to.value : "";
    }
    root.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-action");
      if (action === "search") syncDateQuery();
      if (action === "reset") { dateQuery.from = ""; dateQuery.to = ""; }
    }, true);
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches('[data-query="dateFrom"],[data-query="dateTo"]')) syncDateQuery();
    }, true);
    return page;
  }

  /* ------------------------------ 只读库存 ------------------------------ */

  var stockSeed = [
    {
      id: "sample-stock-270012", warehouseCode: "CK003", warehouseName: "样版仓1",
      code: "270012", name: "龙凤福字手镯", goldWeight: "12.22", series: "手镯",
      qty: "25", sampleCategory: "蜡件", spec: "10cm", createDate: "2024-03-28",
      goldType: "素金", unitPrice: "563.22", amount: "13242.00",
      detail: {
        name: "240012-光沙电铸吊坠", source: "市场购买", sampleType: "金版", customer: "周大福",
        producer: "兄弟珠宝", goldType: "素金", series: "戒指", spec: "36cm，15cm，",
        concept: "甜甜圈系列", craft: "油压", purity: "999.9", supplyBrand: "供应商1",
        hollow: "是", materialCategory: "足金", issueMode: "一单多件制", settlement: "工费结算",
        welded: "是", copyright: "无", patent: "无", stamp: "ash", ringSize: "21mm", length: "22mm",
        unit: "件", minWeight: "22.22", maxWeight: "", finishedMin: "", finishedMax: "",
        finishedAvg: "", productionFee: "35", productionCost: "10.17", grossMargin: "70.94",
        remark1: "", remark2: "", stock: "25", stockGoldWeight: "56.33",
        stockUnitPrice: "569.32", stockAmount: "12563.00"
      }
    }
  ];

  var stockColumns = [
    { label: "仓库编码", key: "warehouseCode" }, { label: "仓库名称", key: "warehouseName" },
    { label: "样版编码", key: "code" }, { label: "样版名称", key: "name" },
    { label: "数量", key: "qty" }, { label: "金重/克", key: "goldWeight" },
    { label: "单价/元", key: "unitPrice" }, { label: "金额/元", key: "amount" },
    { label: "样板类型", key: "sampleCategory" }, { label: "金类", key: "goldType" },
    { label: "系列", key: "series" }, { label: "规格", key: "spec" },
    { label: "创建日期", key: "createDate" }
  ];

  function initStock() {
    var root = document.getElementById("sample-stock-app");
    if (!root) return;
    var emptyQuery = function () {
      return { code: "", name: "", source: "", category: "" };
    };
    var state = { page: 1, pageSize: 10, query: emptyQuery() };

    function filtered() {
      return stockSeed.filter(function (r) {
        var q = state.query;
        var fields = ["code", "name"];
        for (var i = 0; i < fields.length; i++) {
          var keyword = String(q[fields[i]] || "").trim().toLowerCase();
          if (keyword && String(r[fields[i]] || "").toLowerCase().indexOf(keyword) < 0) return false;
        }
        if (q.source && r.source !== q.source && !(r.detail && r.detail.source === q.source)) return false;
        if (q.category && r.sampleCategory !== q.category) return false;
        return true;
      });
    }

    function filterHtml() {
      var q = state.query;
      function input(key, label, placeholder, type) {
        return '<div class="field"><span>' + label + '</span><input type="' + (type || "text") +
          '" data-stock-query="' + key + '" value="' + UI.esc(q[key]) + '" placeholder="' + UI.esc(placeholder || "请输入") + '"></div>';
      }
      return '<section class="card pc-filter-card"><div class="pc-filters">' +
        input("code", "样版编码") + input("name", "样版名称") +
        '<div class="field"><span>样版来源</span><select data-stock-query="source"><option value="">全部</option>' +
        ["市场购买", "客户样版", "研发设计"].map(function (v) {
          return '<option value="' + v + '"' + (q.source === v ? " selected" : "") + ">" + v + "</option>";
        }).join("") + "</select></div>" +
        '<div class="field"><span>样版分类</span><select data-stock-query="category"><option value="">全部</option>' +
        ["金类", "蜡件", "数据"].map(function (v) {
          return '<option value="' + v + '"' + (q.category === v ? " selected" : "") + ">" + v + "</option>";
        }).join("") + "</select></div>" +
        '<button type="button" class="btn primary" data-stock-action="search">搜索</button>' +
        '<button type="button" class="btn" data-stock-action="reset">重置</button>' +
        '<button type="button" class="btn" data-doc="' + DOC + '">需求文档</button><span class="grow"></span>' +
        '<button type="button" class="btn" data-stock-action="export">导出</button></div></section>';
    }

    function render() {
      var list = filtered();
      var pages = Math.max(1, Math.ceil(list.length / state.pageSize));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * state.pageSize;
      var rows = list.slice(start, start + state.pageSize);
      root.innerHTML = filterHtml() +
        '<div class="sample-data-note">原库存页同时出现“共 168 条”和“共 50 条”，中继器仅保留 1 行可辨认示例。以下为只读快照；库存行与详情弹窗的样版、金重、单价、金额并不一致，均原样保留，不自动对账。</div>' +
        '<section class="card pc-table-card sample-stock-card"><div class="pc-table-meta"><span>共 ' + list.length +
        ' 条可见示例</span><span class="grow"></span><span>只读库存，不提供新增、编辑、审核或库存变动</span></div>' +
        '<div class="pc-table-wrap"><table class="pc-table sample-stock-table"><thead><tr><th>序号</th>' +
        stockColumns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("") +
        "<th>操作</th></tr></thead><tbody>" +
        (rows.length ? rows.map(function (r, i) {
          return "<tr><td>" + (start + i + 1) + "</td>" + stockColumns.map(function (c) {
            var value = r[c.key];
            return '<td class="' + (c.key === "code" ? "pc-no" : "") + '">' + UI.esc(orDash(value)) + "</td>";
          }).join("") + '<td><button type="button" class="btn sm" data-stock-detail="' + UI.esc(r.id) + '">详情</button></td></tr>';
        }).join("") : '<tr><td colspan="' + (stockColumns.length + 2) + '"><div class="empty">暂无数据</div></td></tr>') +
        "</tbody></table></div><div class=\"pc-pager\" id=\"sample-stock-pager\"></div></section>";
      UI.pager(root.querySelector("#sample-stock-pager"), state, list.length, render);
    }

    function saveQuery() {
      root.querySelectorAll("[data-stock-query]").forEach(function (el) {
        state.query[el.getAttribute("data-stock-query")] = el.value;
      });
      state.page = 1;
    }

    root.addEventListener("click", function (e) {
      var detail = e.target.closest("[data-stock-detail]");
      if (detail) {
        var record = stockSeed.filter(function (r) { return r.id === detail.getAttribute("data-stock-detail"); })[0];
        if (record) showStockDetail(record);
        return;
      }
      var btn = e.target.closest("[data-stock-action]");
      if (!btn) return;
      var action = btn.getAttribute("data-stock-action");
      if (action === "search") { saveQuery(); render(); }
      else if (action === "reset") { state.query = emptyQuery(); state.page = 1; render(); }
      else if (action === "export") {
        UI.downloadCsv("样品库存快照.csv", stockColumns, filtered());
        UI.toast("已导出当前筛选结果（仅原型可见示例）");
      }
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.matches("[data-stock-query]")) { saveQuery(); render(); }
    });
    render();
  }

  function infoGrid(fields, data) {
    return '<div class="pc-info-grid sample-stock-detail-grid">' + fields.map(function (f) {
      var value = typeof f.value === "function" ? f.value(data) : data[f.key];
      return '<div class="pc-info-item"><label>' + UI.esc(f.label) + "</label><b>" + UI.esc(orDash(value)) + "</b></div>";
    }).join("") + "</div>";
  }

  function showStockDetail(r) {
    var rowFields = stockColumns.concat([
      { label: "数据性质", value: function () { return "库存列表只读快照"; } }
    ]);
    var d = r.detail || {};
    var detailFields = [
      { label: "样品名称", key: "name" }, { label: "样版来源", key: "source" },
      { label: "样版类型", key: "sampleType" }, { label: "所属客户", key: "customer" },
      { label: "加工商", key: "producer" }, { label: "样版金类", key: "goldType" },
      { label: "产品系列", key: "series" }, { label: "规格", key: "spec" },
      { label: "款式概念元素", key: "concept" }, { label: "工艺技术", key: "craft" },
      { label: "成色标准", key: "purity" }, { label: "供应链品牌", key: "supplyBrand" },
      { label: "是否空心", key: "hollow" }, { label: "原料分类", key: "materialCategory" },
      { label: "发单形式", key: "issueMode" }, { label: "结算方式", key: "settlement" },
      { label: "是否焊点", key: "welded" }, { label: "产品版权", key: "copyright" },
      { label: "专利号", key: "patent" }, { label: "生产字印", key: "stamp" },
      { label: "圈口", key: "ringSize" }, { label: "长度", key: "length" }, { label: "单位", key: "unit" },
      { label: "最小生产克重", value: function (x) { return withUnit(x.minWeight, "克"); } },
      { label: "最大生产克重", value: function (x) { return withUnit(x.maxWeight, "克"); } },
      { label: "成品最小克重", value: function (x) { return withUnit(x.finishedMin, "克"); } },
      { label: "成品最大克重", value: function (x) { return withUnit(x.finishedMax, "克"); } },
      { label: "成品均重", value: function (x) { return withUnit(x.finishedAvg, "克"); } },
      { label: "生产工费", key: "productionFee" }, { label: "生产成本", key: "productionCost" },
      { label: "毛利率", value: function (x) { return withUnit(x.grossMargin, "%"); } },
      { label: "备注1", key: "remark1" }, { label: "备注2", key: "remark2" },
      { label: "库存（详情快照）", key: "stock" },
      { label: "金重（详情快照）", value: function (x) { return withUnit(x.stockGoldWeight, "克"); } },
      { label: "单价（详情快照）", value: function (x) { return withUnit(x.stockUnitPrice, "元"); } },
      { label: "金额（详情快照）", value: function (x) { return withUnit(x.stockAmount, "元"); } }
    ];
    UI.modal({
      title: "库存详情", wide: true,
      body: '<h3 class="pc-sec">库存行信息</h3>' + infoGrid(rowFields, r) +
        '<h3 class="pc-sec sample-detail-second">详情信息 / 样品信息</h3>' + infoGrid(detailFields, d) +
        '<div class="sample-data-note">上方库存行与下方详情来自原页不同区域，样版编码/名称及库存金额等存在差异。原型按两个快照原样展示，不做覆盖或计算。图片、字印文件仅保留字段，未迁移真实内容。</div>',
      footer: '<button type="button" class="btn primary" data-pc-close>关闭</button>'
    });
  }

  window.SamplePages = {
    initArchive: initArchive,
    initInbound: function () { return initBill("in"); },
    initOutbound: function () { return initBill("out"); },
    initStock: initStock
  };
})();
