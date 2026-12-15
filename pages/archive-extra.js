/* 配件档案、原料档案、BOM：复用 ProtoRecordPage / ProtoUI / ProtoStore。
 * 仅保存原型数据与文件名，不上传附件，不连接真实档案、库存或 BOM 服务。 */
(function () {
  "use strict";

  var UI = window.ProtoUI;
  var store = window.ProtoStore;
  var DOC = "archive-extra";
  var PARTS = "sys-archive-parts";
  var RAW = "sys-archive-raw";
  var BOM = "sys-bom";

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function text(value) { return value == null ? "" : String(value); }
  function display(value) { return value == null || value === "" ? "—" : value; }
  function withUnit(value, unit) { return value == null || value === "" ? "—" : value + unit; }
  function codeTitle(r) { return [r.code, r.name].filter(Boolean).join(" - ") || "未命名记录"; }

  function injectStyle() {
    if (document.getElementById("archive-extra-style")) return;
    var style = document.createElement("style");
    style.id = "archive-extra-style";
    style.textContent =
      ".ax-app .pc-detail-body{background:#fff;min-height:430px;padding:14px 16px}" +
      ".ax-parts-app .pc-master{grid-template-columns:360px minmax(0,1fr)}" +
      ".ax-bom-app .pc-master{grid-template-columns:410px minmax(0,1fr)}" +
      ".ax-app .pc-record-list{max-height:calc(100vh - 238px)}" +
      ".ax-app .pc-info-grid{gap:13px 18px;margin-bottom:12px}" +
      ".ax-app .pc-info-item b{font-size:12px}" +
      ".ax-app .pc-sec.ax-second{margin-top:22px}" +
      ".ax-data-note{margin:0 0 10px;padding:8px 12px;border:1px solid #ead9ad;background:#fffaf0;color:#826221;font-size:12px;line-height:1.7}" +
      ".ax-empty-note{padding:34px 18px;border:1px dashed #d8e0ea;background:#fafbfd;color:#758196;text-align:center;line-height:1.9;font-size:12px}" +
      ".ax-empty-note b{display:block;margin-bottom:4px;color:#46566c;font-size:13px}" +
      ".ax-file-grid{display:flex;flex-wrap:wrap;gap:12px}" +
      ".ax-file-card{width:170px;margin:0}" +
      ".ax-file-box{height:120px;display:grid;place-items:center;padding:10px;border:1px solid #d5dde7;background:#fafcff;color:#8793a4;text-align:center;font-size:12px;word-break:break-all}" +
      ".ax-file-card figcaption{margin-top:6px;color:#526176;font-size:11px;text-align:center;word-break:break-all}" +
      ".ax-file-list{margin:0;padding:0;list-style:none;border:1px solid #e3e9f0}" +
      ".ax-file-list li{display:flex;justify-content:space-between;gap:12px;padding:8px 10px;border-bottom:1px solid #edf1f5;font-size:12px;color:#40516a}" +
      ".ax-file-list li:last-child{border-bottom:0}" +
      ".ax-sec-actions{margin-left:auto;display:flex;gap:7px}" +
      ".ax-sec-actions .btn{height:26px;padding:0 10px;font-size:12px}" +
      ".ax-edit-section{margin-top:18px;padding-top:14px;border-top:1px solid #e5ebf2}" +
      ".ax-edit-section h4{display:flex;align-items:center;gap:8px;margin:0 0 12px;color:#25364d;font-size:13px}" +
      ".ax-edit-section h4 .btn{margin-left:auto}" +
      ".ax-edit-section .pc-form-grid{row-gap:12px}" +
      ".ax-current-files{margin-top:8px;color:#6f7d90;font-size:11px;line-height:1.8}" +
      ".ax-file-chip{display:inline-flex;align-items:center;gap:6px;margin:3px 6px 0 0;padding:3px 7px;background:#f1f5fa;border:1px solid #dfe6ef;color:#43546b}" +
      ".ax-file-chip button{border:0;background:transparent;color:#c33b42;cursor:pointer;padding:0}" +
      ".ax-item-table{min-width:850px}" +
      ".ax-item-table th{white-space:nowrap}" +
      ".ax-item-table input,.ax-item-table select{width:100%;min-width:105px;height:28px;padding:3px 6px}" +
      ".ax-item-table td{padding:6px}" +
      ".ax-item-table .ax-qty input{min-width:82px}" +
      ".pc-dialog.ax-bom-preview{width:96vw;max-width:none;height:88vh}" +
      ".ax-relation-root{padding:12px 14px;background:#f2f7fd;border:1px solid #d8e6f6;color:#244263;font-weight:600}" +
      ".ax-relation-list{margin:10px 0 0;padding-left:24px;line-height:2;color:#465a73;font-size:12px}" +
      ".ax-relation-note{margin-top:14px;color:#8a6a2c;font-size:12px}" +
      ".ax-import-help{margin:0 0 12px;color:#5d6b7e;line-height:1.8;font-size:12px}" +
      ".ax-import-result{margin-top:12px;line-height:1.8;font-size:12px}" +
      ".ax-import-result .ok{color:#16835f}.ax-import-result .warn{color:#b07218}" +
      ".ax-select-all{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}" +
      ".ax-select-all input{width:13px;height:13px;min-width:0;padding:0}";
    document.head.appendChild(style);
  }

  function codeUnique(data, old, list, label) {
    if (list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); })) {
      return label + "编码已存在：" + data.code;
    }
    return "";
  }

  function numericError(data, keys, labels) {
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var value = data[key];
      if (value != null && value !== "" && (!isFinite(Number(value)) || Number(value) < 0)) {
        return "“" + ((labels && labels[key]) || key) + "”必须为非负数字";
      }
    }
    return "";
  }

  function updateStoredRecord(pageKey, id, update) {
    try {
      var raw = localStorage.getItem("mes_proto_v1");
      var data = raw ? JSON.parse(raw) : null;
      var list = data && data.records && data.records[pageKey];
      var current = list && list.filter(function (x) { return x.id === id; })[0];
      if (!current) return null;
      update(current);
      localStorage.setItem("mes_proto_v1", JSON.stringify(data));
      return current;
    } catch (e) {
      return null;
    }
  }

  function stampSaved(pageKey, r, isEdit, page) {
    var current = updateStoredRecord(pageKey, r.id, function (stored) {
      if (isEdit) {
        stored.updater = "演示用户";
        stored.updateTime = stored.updatedAt || stored.updateTime;
        if (!Array.isArray(stored.logs)) stored.logs = [];
        stored.logs.unshift({
          time: stored.updatedAt || stored.updateTime, action: "编辑", from: stored.audit, to: stored.audit,
          opinion: "保存档案及明细", operator: "演示用户"
        });
      } else {
        stored.creator = stored.creator || "演示用户";
        stored.createTime = stored.createdAt || stored.createTime;
        stored.updater = "";
        stored.updateTime = "";
      }
    });
    if (current) r = current;
    if (page) page.render();
  }

  function snapshotNote(message) {
    return function (root) {
      var card = root.querySelector(".pc-filter-card");
      if (!card) return;
      var note = document.createElement("div");
      note.className = "ax-data-note";
      note.textContent = message;
      card.insertAdjacentElement("afterend", note);
    };
  }

  function applyRecordButtonRules(root, record) {
    /* 原截图：待审核/不通过可删除；已审核主操作仅“取消审核”。
     * 公共矩阵不含待审核删除，因此保留 alwaysDelete 后在此按原页隐藏已审核删除。 */
    if (record && record.audit === "已审核") {
      root.querySelectorAll('[data-record-action="del"]').forEach(function (btn) { btn.style.display = "none"; });
    }
  }

  function enhanceSelectAll(root) {
    var meta = root.querySelector(".pc-table-meta");
    if (!meta || meta.querySelector(".ax-select-all")) return;
    var label = document.createElement("label");
    label.className = "ax-select-all";
    label.innerHTML = '<input type="checkbox" data-select-all-page>全选本页';
    meta.insertBefore(label, meta.firstChild);
    var input = label.querySelector("input");
    input.onchange = function () {
      root.querySelectorAll(".pc-record[data-id] [data-check]").forEach(function (box) {
        if (box.checked !== input.checked) box.click();
      });
    };
  }

  function detailTable(columns, rows, emptyText) {
    var head = columns.map(function (c) {
      return '<th' + (c.width ? ' style="width:' + c.width + '"' : "") + '>' + UI.esc(c.label) + "</th>";
    }).join("");
    var body = rows && rows.length ? rows.map(function (r) {
      return "<tr>" + columns.map(function (c) {
        var value = c.value ? c.value(r) : r[c.key];
        return '<td class="' + UI.esc(c.cellClass || "") + '">' + UI.esc(display(value)) + "</td>";
      }).join("") + "</tr>";
    }).join("") : '<tr><td colspan="' + columns.length + '"><div class="empty">' + UI.esc(emptyText || "暂无数据") + "</div></td></tr>";
    return '<div class="twrap"><table class="pc-table ax-detail-table"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div>";
  }

  function fileArray(r, key) {
    var value = r[key];
    if (Array.isArray(value)) return value.filter(Boolean);
    if (value) return String(value).split(/[;；\n]/).filter(Boolean);
    return [];
  }

  function imageSection(r) {
    var images = fileArray(r, "images");
    var inner = images.length ? images.map(function (name) {
      return '<figure class="ax-file-card"><div class="ax-file-box">仅记录文件名<br>不保存图片内容</div><figcaption>' + UI.esc(name) + "</figcaption></figure>";
    }).join("") : '<figure class="ax-file-card"><div class="ax-file-box">暂无文件</div><figcaption>正图区</figcaption></figure>';
    return '<h3 class="pc-sec ax-second">正图区</h3><div class="ax-file-grid">' + inner + "</div>";
  }

  function attachmentSection(r) {
    var files = fileArray(r, "attachments");
    return '<h3 class="pc-sec ax-second">附件</h3>' +
      (files.length ? '<ul class="ax-file-list">' + files.map(function (name) {
        return "<li><span>" + UI.esc(name) + '</span><span class="muted">仅记录文件名</span></li>';
      }).join("") + "</ul>" : '<div class="ax-empty-note">暂无附件。新增 / 编辑时可选择多个文件，原型不会上传文件内容。</div>');
  }

  function pendingTab(title, message) {
    return '<div class="ax-empty-note"><b>' + UI.esc(title) + "暂无已确认的明细结构</b>" + UI.esc(message) + "</div>";
  }

  /* 档案子表：结构来自旧版完整 Axure 中可辨认的表头和新增弹窗。
   * 仅保存行数据，不做规格生成、供应商价格或工艺成本计算。 */
  function archiveSchemas(kind) {
    var role = { key: "role", label: "主/副", type: "select", options: ["主", "副"], default: "主" };
    var logo = { key: "logo", label: "Logo / 图片", type: "files" };
    var remark = { key: "remark", label: "备注" };
    var suppliers = {
      key: "suppliers", title: "供应商信息", addLabel: "添加供应商",
      columns: [
        { key: "supplier", label: "供应商", required: true }, { key: "code", label: "编号" }, role,
        { key: "type", label: "类型" }, { key: "price", label: "单价(元)", numeric: true },
        { key: "unit", label: "单位" }, remark, logo
      ]
    };
    var specs = {
      key: "specs", title: "规格信息", addLabel: "添加规格",
      columns: [
        { key: "category", label: "规格分类" }, { key: "name", label: "规格名称" },
        { key: "length", label: "长度" }, { key: "thickness", label: "厚度" }, { key: "width", label: "宽度" },
        { key: "status", label: "状态", type: "select", options: ["启用", "禁用"], default: "启用" }
      ]
    };
    var processes = {
      key: "processes", title: "生产工序", addLabel: "添加工序",
      columns: [
        { key: "name", label: "工序名称", required: true }, { key: "spec", label: "规格" },
        { key: "producer", label: "生产方", type: "select", options: ["本厂", "外部"], default: "本厂" },
        { key: "workshop", label: "生产车间" }, { key: "minutes", label: "工序工时(分钟)", numeric: true },
        { key: "standardPrice", label: "标准单价(元)", numeric: true },
        { key: "tempPrice", label: "临时工单价(元)", numeric: true },
        { key: "type", label: "工序类型" }, { key: "lossType", label: "计损方式" },
        { key: "lossRate", label: "损耗率" }, { key: "overRate", label: "超产比例" },
        { key: "description", label: "工序说明" }, { key: "quality", label: "质检标准" },
        { key: "predecessor", label: "关联前身" }, { key: "video", label: "工序视频", type: "files" },
        { key: "images", label: "工序图片", type: "files" }
      ]
    };
    var makers = {
      key: "makers", title: "加工商", addLabel: "添加加工商",
      columns: [
        { key: "maker", label: "加工商", required: true }, role,
        { key: "leadTime", label: "交货周期" }, { key: "minWeight", label: "最小克重", numeric: true },
        { key: "maxWeight", label: "最大克重", numeric: true }, { key: "craft", label: "工艺技术" },
        { key: "price", label: "单价(元)", numeric: true }, { key: "unit", label: "单位" },
        { key: "type", label: "类型" }, remark, logo
      ]
    };
    var materials = {
      key: "materials", title: "物料清单", addLabel: "添加配料",
      columns: [
        { key: "codeName", label: "配料", required: true }, { key: "spec", label: "规格" },
        { key: "qty", label: "用量", numeric: true }, { key: "unit", label: "单位" },
        { key: "category", label: "分类", type: "select", options: ["产品", "成品", "配件", "原料", "辅料"] },
        { key: "lockWeight", label: "是否锁重", type: "select", options: ["是", "否"], default: "否" }
      ]
    };
    return kind === "raw" ? [suppliers] : [specs, processes, materials, makers];
  }

  function subtableExportColumns(schemas) {
    return schemas.map(function (schema) {
      return {
        label: schema.title,
        value: function (r) {
          return (r[schema.key] || []).map(function (row) {
            return schema.columns.map(function (c) {
              var value = c.type === "files" ? fileArray(row, c.key).join("、") : row[c.key];
              return c.label + ":" + display(value);
            }).join(" / ");
          }).join("；");
        }
      };
    });
  }

  function subtableView(schema, rows, emptyText) {
    var columns = schema.columns.map(function (c) {
      return {
        label: c.label,
        value: function (row) {
          if (c.type === "files") return fileArray(row, c.key).join("、");
          return row[c.key];
        }
      };
    });
    return detailTable(columns, rows || [], emptyText || ("暂无" + schema.title + "，可在编辑中添加"));
  }

  function cellEditor(schema, column, row, rowIndex) {
    var attr = 'data-sub-row="' + rowIndex + '" data-sub-key="' + column.key + '"';
    var value = row[column.key];
    if (column.type === "files") {
      var names = fileArray(row, column.key);
      return '<input type="file" multiple data-sub-file="' + rowIndex + '" data-sub-key="' + column.key +
        '" aria-label="' + UI.esc(column.label) + '">' +
        '<div class="ax-current-files">' + (names.length ? UI.esc(names.join("、")) : "仅记录文件名") + "</div>";
    }
    if (column.type === "select") {
      return '<select ' + attr + '>' + (column.options || []).map(function (option) {
        return '<option value="' + UI.esc(option) + '"' + (option === value ? " selected" : "") + ">" + UI.esc(option) + "</option>";
      }).join("") + "</select>";
    }
    return '<input ' + attr + ' value="' + UI.esc(text(value)) + '" placeholder="' + UI.esc(column.label) + '">';
  }

  function subtableEditor(schema, draft) {
    var key = schema.key;
    var rows = draft[key] || (draft[key] = []);
    var head = "<th>序号</th>" + schema.columns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("") + "<th>操作</th>";
    var body = rows.length ? rows.map(function (row, index) {
      return "<tr><td>" + (index + 1) + "</td>" + schema.columns.map(function (column) {
        return "<td>" + cellEditor(schema, column, row, index) + "</td>";
      }).join("") + '<td><button type="button" class="link danger" data-sub-del="' + key + '" data-sub-row="' + index + '">删除</button></td></tr>';
    }).join("") : '<tr><td colspan="' + (schema.columns.length + 2) + '"><div class="empty">暂无数据，点击“' +
      UI.esc(schema.addLabel || "添加行") + "”</div></td></tr>";
    return '<section class="ax-edit-section"><h4>' + UI.esc(schema.title) +
      '<button type="button" class="btn sm" data-sub-add="' + key + '" data-sub-schema="' +
      UI.esc(JSON.stringify({ columns: schema.columns.map(function (c) { return { key: c.key, default: c.default, type: c.type }; }) })) +
      '">' + UI.esc(schema.addLabel || "+ 添加行") + "</button></h4>" +
      '<div class="twrap"><table class="pc-table ax-item-table" data-sub-table="' + key + '"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div></section>";
  }

  function bindSubtables(body, draft, paint) {
    body.querySelectorAll("[data-sub-row][data-sub-key]").forEach(function (input) {
      if (input.type === "file") return;
      var eventName = input.tagName === "SELECT" ? "change" : "input";
      input.addEventListener(eventName, function () {
        var section = input.closest("[data-sub-section]");
        var key = section ? section.getAttribute("data-sub-section") : input.getAttribute("data-sub-section-key");
        if (!key) {
          var table = input.closest("table");
          key = table && table.getAttribute("data-sub-table");
        }
        if (!key) return;
        var rowIndex = Number(input.getAttribute("data-sub-row"));
        draft[key][rowIndex][input.getAttribute("data-sub-key")] = input.value;
      });
    });
    body.querySelectorAll("[data-sub-file]").forEach(function (input) {
      input.onchange = function () {
        var table = input.closest("table");
        var key = table && table.getAttribute("data-sub-table");
        var index = Number(input.getAttribute("data-sub-file"));
        if (!key) return;
        draft[key][index][input.getAttribute("data-sub-key")] = Array.prototype.map.call(input.files || [], function (f) { return f.name; });
        paint();
      };
    });
    body.querySelectorAll("[data-sub-add]").forEach(function (btn) {
      btn.onclick = function () {
        var key = btn.getAttribute("data-sub-add");
        var schema = btn.getAttribute("data-sub-schema") && JSON.parse(btn.getAttribute("data-sub-schema"));
        var row = {};
        if (schema && schema.columns) schema.columns.forEach(function (c) { row[c.key] = c.default || (c.type === "files" ? [] : ""); });
        draft[key].push(row);
        paint();
      };
    });
    body.querySelectorAll("[data-sub-del]").forEach(function (btn) {
      btn.onclick = function () {
        draft[btn.getAttribute("data-sub-del")].splice(Number(btn.getAttribute("data-sub-row")), 1);
        paint();
      };
    });
  }

  /* ------------------------------- 种子数据 ------------------------------- */

  function part(values) {
    return Object.assign({
      code: "", name: "", audit: "待审核", craft: "", warehouse: "", category: "", material: "",
      purity: "", rangeWeight: "", minWeight: "", maxWeight: "", unit: "", partType: "",
      consume: "", overRatio: "", safetyStock: "", consumeRatio: "", consumePercent: "", expectedGold: "", difficulty: "", averageWeight: "",
      remark1: "", remark2: "", creator: "", createTime: "", updater: "", updateTime: "",
      images: [], attachments: [], specs: [], processes: [], makers: [], materials: [], logs: []
    }, values);
  }

  var partsSeed = [
    part({ id: "part-pj30003", code: "PJ30003", name: "270196迪士尼圣诞袜（珐琅）", audit: "已审核", warehouse: "其他金属仓", category: "足金/足金胚", material: "操作顺序原型", purity: "1", rangeWeight: "1", minWeight: "0", maxWeight: "0", unit: "克", partType: "非金属配件", consumeRatio: "0", consumePercent: "0", expectedGold: "0", averageWeight: "0", creator: "张三", createTime: "2026-12-04 10:06:26", updater: "张三", updateTime: "2026-12-04 10:12:46" }),
    part({ id: "part-pj30002", code: "PJ30002", name: "270196迪士尼圣诞袜（红蜡）", audit: "已审核", material: "操作顺序原型", purity: "1" }),
    part({ id: "part-pj30001", code: "PJ30001", name: "270196迪士尼圣诞袜（电铸）", audit: "已审核", material: "操作顺序原型", purity: "1", craft: "5D烧氪" }),
    part({ id: "part-pj30101002", code: "PJ30101002", name: "270197叶子（蜡件）", audit: "已审核", material: "蜡", purity: "0" }),
    part({ id: "part-pj30101003", code: "PJ30101003", name: "270197礼品（蜡件）", audit: "已审核", material: "蜡", purity: "0", craft: "5D烧氪" }),
    part({ id: "part-pj30101001", code: "PJ30101001", name: "270197米妮（蜡件）", audit: "已审核", material: "蜡", purity: "0", craft: "5D烧氪" }),
    part({ id: "part-pj1010053", code: "PJ1010053", name: "270197叶子（无珐琅）", audit: "待审核", material: "足金", purity: "999.9" })
  ];

  function raw(values) {
    return Object.assign({
      code: "", name: "", audit: "待审核", warehouse: "", category: "", spec: "", material: "",
      purity: "", unit: "", remark1: "", remark2: "", creator: "", createTime: "", updater: "",
      updateTime: "", images: [], attachments: [], suppliers: [], processRoutes: [], logs: []
    }, values);
  }

  var rawSeed = [
    raw({ id: "raw-yl2040001", code: "YL2040001", name: "金粉", audit: "待审核", warehouse: "黄金仓", category: "非足金/金粉", material: "足金", purity: "999.5", unit: "克", creator: "王五", createTime: "2025-02-27 10:53:34", updater: "赵六", updateTime: "2026-12-02 13:52:54" }),
    raw({ id: "raw-yl10003", code: "YL10003", name: "次料", audit: "已审核" }),
    raw({ id: "raw-yl10002", code: "YL10002", name: "余料", audit: "已审核" }),
    raw({ id: "raw-yl3010002", code: "YL3010002", name: "蓝蜡珠", audit: "已审核" }),
    raw({ id: "raw-yl3010001", code: "YL3010001", name: "绿蜡珠", audit: "已审核" }),
    raw({ id: "raw-yl4030001", code: "YL4030001", name: "钉钉锌hj222", audit: "已审核", material: "蜡", purity: "0", spec: "1" }),
    raw({ id: "raw-yl4010001", code: "YL4010001", name: "黄铜", audit: "已审核" })
  ];

  function bom(values) {
    return Object.assign({
      code: "", name: "", audit: "待审核", materialType: "", specCount: "", remark: "",
      creator: "", createTime: "", updater: "", updateTime: "", items: [], suppliers: [], makers: [], processRoutes: [], logs: []
    }, values);
  }

  var bomSeed = [
    bom({
      id: "bom-140030", code: "140030", name: "CNC花丝四叶草手链", materialType: "产品", specCount: "3",
      items: [
        { specInfo: "尺寸:7寸 * 闪O:0.35毫米", codeName: "270040-狐狸转运珠挂坠", spec: "长度:19.55毫米 * 宽度:5.54毫米 * 高...", qty: "1", unit: "件" },
        { specInfo: "尺寸:7寸 * 闪O:0.35毫米", codeName: "120070-CNC车花爆闪爱心耳饰", spec: "无", qty: "1", unit: "件" },
        { specInfo: "尺寸:7寸 * 闪O:0.35毫米", codeName: "YL10001-板料", spec: "", qty: "6.29", unit: "克" },
        { specInfo: "尺寸:6.5寸 * 闪O:0.35毫米", codeName: "YL10001-板料", spec: "", qty: "6.29", unit: "克" },
        { specInfo: "尺寸:6寸 * 闪O:0.35毫米", codeName: "YL10001-板料", spec: "", qty: "6.29", unit: "克" },
        { specInfo: "无", codeName: "YL10001-板料", spec: "", qty: "6.29", unit: "克" }
      ]
    }),
    bom({ id: "bom-140031", code: "140031", name: "CNC花丝五角星手链", materialType: "产品", specCount: "3" }),
    bom({ id: "bom-130124", code: "130124", name: "CNC花丝四叶草密口戒指", materialType: "产品", specCount: "7" }),
    bom({ id: "bom-110046", code: "110046", name: "CNC花丝五角星吊坠", materialType: "产品", specCount: "1" }),
    bom({ id: "bom-pj301020056", code: "PJ301020056", name: "270040蜡件", materialType: "配件", specCount: "1" }),
    bom({ id: "bom-270045", code: "270045", name: "葫芦大富大贵转运珠挂坠", materialType: "产品", specCount: "1" }),
    bom({ id: "bom-270046", code: "270046", name: "葫芦好运连连转运珠挂坠", materialType: "产品", specCount: "1" })
  ];

  /* ------------------------------- 表单配置 ------------------------------- */

  var partGroups = [
    {
      title: "配件信息", fields: [
        { name: "code", label: "产品编码", required: true },
        { name: "name", label: "产品名称", required: true, full: true },
        { name: "craft", label: "工艺技术" },
        { name: "warehouse", label: "关联仓库", placeholder: "如：其他金属仓 / 黄金仓" },
        { name: "category", label: "配件分类" },
        { name: "material", label: "原料属性" },
        { name: "purity", label: "成色标准" },
        { name: "rangeWeight", label: "区间值(克)", type: "number", step: "any" },
        { name: "minWeight", label: "最小生产克重", type: "number", step: "any" },
        { name: "maxWeight", label: "最大生产克重", type: "number", step: "any" },
        { name: "unit", label: "单位", placeholder: "如：克 / 件" },
        { name: "partType", label: "配件类型", placeholder: "如：非金属配件" },
        { name: "consume", label: "耗料", placeholder: "如：高 / 中 / 低" },
        { name: "overRatio", label: "配件超件比", placeholder: "如：110%" },
        { name: "safetyStock", label: "安全库存" },
        { name: "consumeRatio", label: "耗料比", placeholder: "如：300%" },
        { name: "consumePercent", label: "耗料比 %", type: "number", step: "any" },
        { name: "expectedGold", label: "预计用金（克）", type: "number", step: "any" },
        { name: "difficulty", label: "生产难度" },
        { name: "averageWeight", label: "均重", type: "number", step: "any" },
        { name: "remark1", label: "备注1", type: "textarea", full: true },
        { name: "remark2", label: "备注2", type: "textarea", full: true }
      ]
    }
  ];

  var rawGroups = [
    {
      title: "原料信息", fields: [
        { name: "code", label: "原料编码", required: true },
        { name: "name", label: "原料名称", required: true },
        { name: "warehouse", label: "关联仓库" },
        { name: "category", label: "原料分类" },
        { name: "spec", label: "规格" },
        { name: "material", label: "原料属性" },
        { name: "purity", label: "成色标准 / 成色范围" },
        { name: "safetyStock", label: "安全库存" },
        { name: "unit", label: "单位", placeholder: "如：克 / 千克 / 件" },
        { name: "remark1", label: "备注1", type: "textarea", full: true },
        { name: "remark2", label: "备注2", type: "textarea", full: true }
      ]
    }
  ];

  var bomFields = [
    { name: "code", label: "物料编码", required: true },
    { name: "name", label: "物料名称", required: true },
    { name: "materialType", label: "物料类型", type: "select", options: ["产品", "配件", "原料", "辅料"] },
    { name: "specCount", label: "规格数量", type: "number", step: "1" },
    { name: "remark", label: "备注", type: "textarea", full: true }
  ];

  var partNumeric = ["rangeWeight", "minWeight", "maxWeight", "consumePercent", "expectedGold", "averageWeight"];
  var partNumericLabels = {
    rangeWeight: "区间值(克)", minWeight: "最小生产克重", maxWeight: "最大生产克重",
    consumePercent: "耗料比 %", expectedGold: "预计用金", averageWeight: "生产均重"
  };
  var rawNumeric = [];

  function blankArchive(kind) {
    var data = {};
    var groups = kind === "parts" ? partGroups : rawGroups;
    groups.forEach(function (g) { g.fields.forEach(function (f) { data[f.name] = ""; }); });
    data.images = [];
    data.attachments = [];
    data.logs = [];
    archiveSchemas(kind).forEach(function (schema) { data[schema.key] = []; });
    return data;
  }

  function controlHtml(field, value) {
    var name = UI.esc(field.name);
    var val = text(value);
    var placeholder = UI.esc(field.placeholder || "请输入" + field.label);
    if (field.type === "select") {
      return '<select data-field="' + name + '"><option value="">请选择</option>' + (field.options || []).map(function (option) {
        return '<option value="' + UI.esc(option) + '"' + (option === val ? " selected" : "") + ">" + UI.esc(option) + "</option>";
      }).join("") + "</select>";
    }
    if (field.type === "textarea") {
      return '<textarea data-field="' + name + '" placeholder="' + placeholder + '">' + UI.esc(val) + "</textarea>";
    }
    return '<input type="' + UI.esc(field.type || "text") + '" data-field="' + name + '" value="' + UI.esc(val) +
      '" placeholder="' + placeholder + '"' + (field.min != null ? ' min="' + field.min + '"' : "") +
      (field.step ? ' step="' + UI.esc(field.step) + '"' : "") + ">";
  }

  function fieldsSection(group) {
    return '<section class="ax-edit-section"><h4>' + UI.esc(group.title) + '</h4><div class="pc-form-grid three">' +
      group.fields.map(function (f) {
        return '<div class="pc-form-item' + (f.full ? " full" : "") + '"><label>' + (f.required ? "<i>*</i>" : "") +
          UI.esc(f.label) + "</label>" + controlHtml(f, "") + "</div>";
      }).join("") + "</div></section>";
  }

  function bindFields(body, draft) {
    body.querySelectorAll("[data-field]").forEach(function (el) {
      var eventName = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(eventName, function () { draft[el.getAttribute("data-field")] = el.value; });
    });
  }

  function fileEditor(draft, key, title, accept) {
    var files = draft[key] || [];
    return '<section class="ax-edit-section"><h4>' + UI.esc(title) + "</h4>" +
      '<input type="file" data-archive-file="' + key + '" accept="' + accept + '" multiple>' +
      '<div class="ax-current-files">' + (files.length ? files.map(function (name, index) {
        return '<span class="ax-file-chip">' + UI.esc(name) + '<button type="button" data-remove-file="' + key +
          '" data-file-index="' + index + '" aria-label="移除">×</button></span>';
      }).join("") : "尚未选择文件；仅记录文件名，不保存文件内容。") + "</div></section>";
  }

  function openArchiveForm(kind, old, persist) {
    var isEdit = !!old;
    var draft = old ? clone(old) : blankArchive(kind);
    draft.images = fileArray(draft, "images");
    draft.attachments = fileArray(draft, "attachments");
    var schemas = archiveSchemas(kind);
    schemas.forEach(function (schema) { if (!Array.isArray(draft[schema.key])) draft[schema.key] = []; });
    var groups = kind === "parts" ? partGroups : rawGroups;
    var mask = UI.modal({
      title: isEdit ? (kind === "parts" ? "编辑配件档案" : "编辑原料档案") : (kind === "parts" ? "新增配件档案" : "新增原料档案"),
      wide: true, right: true,
      body: '<div id="ax-archive-form"></div>',
      footer: '<span class="grow"></span><span class="muted">' + (isEdit ? "编辑保留原审核状态与日志" : "新增表单为空，保存后进入待审核") +
        '</span><button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="ax-archive-save">保存</button>',
      onMount: function (m) {
        mask = m;
        m.querySelector("#ax-archive-save").onclick = save;
        paint();
      }
    });

    function paint() {
      var body = mask.querySelector("#ax-archive-form");
      body.innerHTML = groups.map(function (group) {
        return '<section class="ax-edit-section"><h4>' + UI.esc(group.title) + '</h4><div class="pc-form-grid three">' +
          group.fields.map(function (f) {
            return '<div class="pc-form-item' + (f.full ? " full" : "") + '"><label>' + (f.required ? "<i>*</i>" : "") +
              UI.esc(f.label) + "</label>" + controlHtml(f, draft[f.name]) + "</div>";
          }).join("") + "</div></section>";
      }).join("") + fileEditor(draft, "images", "正图（可多选）", "image/*") +
        fileEditor(draft, "attachments", "附件（可多选）", "*/*") +
        schemas.map(function (schema) { return subtableEditor(schema, draft); }).join("");
      bindFields(body, draft);
      bindSubtables(body, draft, paint);
      body.querySelectorAll("[data-archive-file]").forEach(function (input) {
        input.onchange = function () {
          var key = input.getAttribute("data-archive-file");
          Array.prototype.forEach.call(input.files || [], function (file) { draft[key].push(file.name); });
          paint();
        };
      });
      body.querySelectorAll("[data-remove-file]").forEach(function (btn) {
        btn.onclick = function () {
          var key = btn.getAttribute("data-remove-file");
          draft[key].splice(Number(btn.getAttribute("data-file-index")), 1);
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

  /* ------------------------------ 筛选与 CSV ------------------------------ */

  function openQuery(filters, values, mode, onSubmit) {
    var selected = mode === "advanced" ? filters.filter(function (f) { return f.advanced; }) : filters;
    UI.formModal({
      title: mode === "advanced" ? "扩展搜索" : "组合查询",
      columns: 2,
      fields: selected.map(function (f) {
        return { name: f.name, label: f.label, type: f.type, options: f.options, placeholder: f.placeholder };
      }),
      values: values,
      submitText: "查询",
      onSubmit: function (data) { onSubmit(data); }
    });
  }

  function parseCsv(textValue) {
    var source = String(textValue || "").replace(/^\uFEFF/, "");
    var rows = [], row = [], cell = "", quoted = false;
    for (var i = 0; i < source.length; i++) {
      var ch = source[i];
      if (quoted) {
        if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
  }

  function openImport(kind, api) {
    var isParts = kind === "parts";
    var key = isParts ? PARTS : RAW;
    var groups = isParts ? partGroups : rawGroups;
    var fields = [];
    groups.forEach(function (g) { fields = fields.concat(g.fields); });
    var labelMap = {};
    fields.forEach(function (f) { labelMap[f.label] = f.name; });
    UI.modal({
      title: isParts ? "导入配件档案" : "导入原料档案", right: true,
      body: '<p class="ax-import-help">请使用“下载模板”获取 CSV 表头。原型只校验必填项、编码唯一和数字格式，新记录统一进入待审核；不会连接正式导入服务。</p>' +
        '<input type="file" id="ax-import-file" accept=".csv,text/csv"><div id="ax-import-result"></div>',
      footer: '<button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="ax-import-start">校验并导入</button>',
      onMount: function (mask) {
        mask.querySelector("#ax-import-start").onclick = function () {
          var input = mask.querySelector("#ax-import-file");
          var file = input.files && input.files[0];
          if (!file) return UI.toast("请先选择 CSV 文件", true);
          var reader = new FileReader();
          reader.onload = function () {
            var rows = parseCsv(reader.result);
            if (rows.length < 2) return importMessage(mask, "文件没有数据行", true);
            var head = rows[0].map(function (h) { return h.trim(); });
            var codeLabel = isParts ? "产品编码" : "原料编码";
            var nameLabel = isParts ? "产品名称" : "原料名称";
            if (head.indexOf(codeLabel) < 0 || head.indexOf(nameLabel) < 0) {
              return importMessage(mask, "缺少必需列：" + codeLabel + "、" + nameLabel, true);
            }
            var existing = {};
            store.records(key).forEach(function (r) { existing[r.code] = true; });
            var added = 0, errors = [];
            rows.slice(1).forEach(function (cells, rowIndex) {
              var data = blankArchive(kind);
              head.forEach(function (label, index) {
                var name = labelMap[label];
                if (name) data[name] = text(cells[index]).trim();
              });
              var line = rowIndex + 2;
              var message = validateArchive(kind, data, null, store.records(key));
              if (message) { errors.push("第" + line + "行：" + message); return; }
              if (existing[data.code]) { errors.push("第" + line + "行：编码 " + data.code + " 已存在"); return; }
              var res = store.saveRecord(key, data);
              if (!res.ok) { errors.push("第" + line + "行：" + res.message); return; }
              stampSaved(key, res.record, false, null);
              existing[data.code] = true;
              added++;
            });
            importMessage(mask, "成功导入 " + added + " 条；错误 " + errors.length + " 条。" +
              (errors.length ? "<br>" + UI.esc(errors.slice(0, 8).join("<br>")) : ""), errors.length > 0);
            if (added) api.render();
          };
          reader.readAsText(file, "UTF-8");
        };
      }
    });
  }

  function importMessage(mask, message, warn) {
    mask.querySelector("#ax-import-result").innerHTML = '<div class="ax-import-result"><span class="' +
      (warn ? "warn" : "ok") + '">' + message + "</span></div>";
  }

  /* ------------------------------- 档案初始化 ------------------------------- */

  function validateSubtables(kind, data) {
    var schemas = archiveSchemas(kind);
    for (var s = 0; s < schemas.length; s++) {
      var schema = schemas[s];
      var rows = Array.isArray(data[schema.key]) ? data[schema.key] : [];
      data[schema.key] = rows;
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        for (var c = 0; c < schema.columns.length; c++) {
          var column = schema.columns[c];
          var value = row[column.key];
          if (column.type === "files") {
            row[column.key] = fileArray(row, column.key);
            continue;
          }
          value = text(value).trim();
          row[column.key] = value;
          if (column.required && !value) {
            return schema.title + "第 " + (i + 1) + " 行请填写“" + column.label + "”";
          }
          if (column.numeric && value !== "" && (!isFinite(Number(value)) || Number(value) < 0)) {
            return schema.title + "第 " + (i + 1) + " 行“" + column.label + "”必须为非负数字";
          }
        }
      }
    }
    return "";
  }

  function validateArchive(kind, data, old, list) {
    data.code = text(data.code).trim();
    data.name = text(data.name).trim();
    if (!data.code) return kind === "parts" ? "请填写产品编码" : "请填写原料编码";
    if (!data.name) return kind === "parts" ? "请填写产品名称" : "请填写原料名称";
    var unique = codeUnique(data, old, list, kind === "parts" ? "产品" : "原料");
    if (unique) return unique;
    var mainError = numericError(data, kind === "parts" ? partNumeric : rawNumeric, partNumericLabels);
    if (mainError) return mainError;
    return validateSubtables(kind, data);
  }

  function archiveInfo(fields, isParts) {
    return fields.map(function (f) {
      if (f === "expectedGold") return { label: "预计用金", value: function (r) { return withUnit(r.expectedGold, "克"); } };
      if (f === "audit") return { label: "审核状态", key: "audit" };
      var labels = {
        code: isParts ? "产品编码" : "原料编码",
        name: isParts ? "产品名称" : "原料名称",
        category: isParts ? "配件分类" : "原料分类",
        craft: "工艺技术", warehouse: "关联仓库",
        material: "原料属性", purity: "成色标准", rangeWeight: "区间值(克)", minWeight: "最小生产克重",
        maxWeight: "最大生产克重", unit: "单位", partType: "配件类型", consume: "耗料",
        overRatio: "配件超件比", safetyStock: "安全库存", consumeRatio: "耗料比",
        consumePercent: "耗料比 %", difficulty: "生产难度", averageWeight: "生产均重", remark1: "备注1",
        remark2: "备注2", creator: "创建人", createTime: "创建时间", updater: "更新人", updateTime: "更新时间",
        spec: "规格", auditRaw: "审核状态"
      };
      return { label: labels[f] || f, key: f };
    });
  }

  var partFilterDefs = [
    { name: "code", label: "配件编码", placeholder: "请输入配件编码" },
    { name: "name", label: "配件名称", placeholder: "请输入配件名称" },
    { name: "category", label: "配件分类", placeholder: "请输入配件分类" },
    { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"] },
    { name: "material", label: "原料属性", advanced: true },
    { name: "purity", label: "成色标准", advanced: true },
    { name: "warehouse", label: "关联仓库", advanced: true }
  ];

  var rawFilterDefs = [
    { name: "code", label: "原料编码", placeholder: "请输入原料编码" },
    { name: "name", label: "原料名称", placeholder: "请输入原料名称" },
    { name: "category", label: "原料分类", placeholder: "请输入原料分类" },
    { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"] },
    { name: "material", label: "原料属性", advanced: true },
    { name: "purity", label: "成色标准", advanced: true },
    { name: "warehouse", label: "关联仓库", advanced: true }
  ];

  function queryValues(filters, root) {
    var values = {};
    filters.forEach(function (f) {
      var el = root.querySelector('[data-query="' + f.name + '"]');
      values[f.name] = el ? el.value : "";
    });
    return values;
  }

  function fillQueryAndSearch(root, data) {
    Object.keys(data).forEach(function (name) {
      var el = root.querySelector('[data-query="' + name + '"]');
      if (el) el.value = data[name];
    });
    var search = root.querySelector('[data-action="search"]');
    if (search) search.click();
  }

  function hideAdvanced(root, filters) {
    filters.forEach(function (f) {
      if (!f.advanced) return;
      var el = root.querySelector('[data-query="' + f.name + '"]');
      var field = el && el.closest(".field");
      if (field) field.style.display = "none";
    });
  }

  function initArchive(kind) {
    var isParts = kind === "parts";
    var key = isParts ? PARTS : RAW;
    var seed = isParts ? partsSeed : rawSeed;
    var filters = clone(isParts ? partFilterDefs : rawFilterDefs);
    store.ensureRecords(key, seed);
    var page;
    var infoNames = isParts ? [
      "code", "name", "audit", "craft", "warehouse", "category", "material", "purity", "rangeWeight",
      "minWeight", "maxWeight", "unit", "partType", "consume", "overRatio", "safetyStock", "consumeRatio", "consumePercent", "expectedGold",
      "difficulty", "averageWeight", "remark1", "remark2", "creator", "createTime", "updater", "updateTime"
    ] : ["code", "name", "audit", "warehouse", "category", "spec", "material", "purity", "safetyStock", "unit", "remark1", "remark2", "creator", "createTime", "updater", "updateTime"];
    var schemas = archiveSchemas(kind);
    var schemaByTab = { spec: "specs", craft: "processes", bom: "materials", maker: "makers" };

    var config = {
      title: isParts ? "配件档案" : "原料档案",
      storageKey: key,
      idPrefix: isParts ? "part-" : "raw-",
      filters: filters,
      cardTitle: codeTitle,
      cardLines: isParts ? [
        { label: "产品编码", key: "code" }, { label: "原料属性", key: "material" },
        { label: "成色标准", key: "purity" }, { label: "工艺技术", key: "craft" }
      ] : [
        { label: "原料属性", key: "material" }, { label: "成色标准", key: "purity" }, { label: "规格", key: "spec" }
      ],
      infoTitle: isParts ? "配件信息" : "原料信息",
      infoFields: archiveInfo(infoNames, isParts),
      tabs: isParts ? [
        { id: "base", label: "基本信息" }, { id: "spec", label: "规格信息" },
        { id: "craft", label: "生产工艺" }, { id: "bom", label: "物料清单" },
        { id: "maker", label: "加工商" }, { id: "cust", label: "客户属性" },
        { id: "design", label: "设计数据" }, { id: "log", label: "操作日志" }
      ] : [
        { id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }
      ],
      renderTab: function (r, tab) {
        var schemaKey = schemaByTab[tab];
        if (schemaKey) {
          var schema = schemas.filter(function (s) { return s.key === schemaKey; })[0];
          return '<h3 class="pc-sec">' + UI.esc(schema.title) + '</h3>' +
            subtableView(schema, r[schemaKey]) +
            '<div class="ax-data-note" style="margin-top:10px">行数据可在“编辑”中维护。规格组合生成、工序成本/损耗计算、加工商价格联动及 BOM 自动回写规则待确认。</div>';
        }
        var messages = {
          cust: "原页未提供客户属性明细字段，未套用其他产品档案的客户或图片示例；客户专属规格、价格及启用规则待确认。",
          design: "原页未提供设计编码、版本或设计文件字段；设计数据来源、版本及文件格式待确认。"
        };
        return pendingTab(config.tabs.filter(function (t) { return t.id === tab; })[0].label, messages[tab] || "");
      },
      afterInfo: function (r) {
        var html = imageSection(r) + attachmentSection(r);
        if (!isParts) {
          var supplierSchema = schemas[0];
          html += '<h3 class="pc-sec ax-second">供应商信息</h3>' + subtableView(supplierSchema, r.suppliers) +
            '<div class="ax-data-note" style="margin-top:10px">供应商、主/副、类型、单价、单位和备注按旧版表单字段保留；正式价格、税率、生效期及供货规则待确认。</div>';
        }
        return html;
      },
      customForm: function (old, persist) { openArchiveForm(kind, old, persist); },
      validateSave: function (data, old, list) { return validateArchive(kind, data, old, list); },
      onSaved: function (r, isEdit) { stampSaved(key, r, isEdit, page); },
      alwaysDelete: true,
      showExport: true,
      exportName: isParts ? "配件档案" : "原料档案",
      exportColumns: archiveInfo(infoNames, isParts).concat([
        { label: "正图文件名", value: function (r) { return fileArray(r, "images").join("；"); } },
        { label: "附件文件名", value: function (r) { return fileArray(r, "attachments").join("；"); } }
      ]).concat(subtableExportColumns(schemas)),
      doc: DOC,
      toolbarActions: [
        { id: "advanced", label: "扩展搜索" },
        { id: "combo", label: "组合查询" },
        { id: "import", label: "导入" },
        { id: "template", label: "下载模板" }
      ],
      onToolbarAction: function (action, api) {
        var root = document.getElementById("pc-app");
        if (action === "advanced" || action === "combo") {
          openQuery(filters, queryValues(filters, root), action, function (data) {
            fillQueryAndSearch(root, data);
          });
        } else if (action === "template") {
          var fields = [];
          (isParts ? partGroups : rawGroups).forEach(function (g) { fields = fields.concat(g.fields); });
          UI.downloadCsv((isParts ? "配件" : "原料") + "档案导入模板.csv", fields.map(function (f) {
            return { label: f.label, key: f.name };
          }), []);
          UI.toast("已下载 CSV 模板；正式 Excel 模板与导入规则待确认");
        } else if (action === "import") {
          openImport(kind, api);
        }
      },
      onRender: function (root) {
        hideAdvanced(root, filters);
        enhanceSelectAll(root);
      }
    };

    var originalRender = config.onRender;
    config.onRender = function (root, record) {
      originalRender(root);
      applyRecordButtonRules(root, record);
      snapshotNote(isParts ?
        "原静态页标注共 334 条、1/17 页，仅保留可辨认的 7 条作为本地种子；首条完整详情与其余卡片值分别保留，未把首条详情套用到其他记录。未提供列定义的页签只显示待确认空态。" :
        "原静态页标注共 13 条，仅保留可辨认的 7 条作为本地种子；首条完整详情与其余卡片值分别保留。附件只记录文件名，供应商明细规则待确认。")(root);
    };

    page = window.ProtoRecordPage.init(config);
    return page;
  }

  /* --------------------------------- BOM --------------------------------- */

  function validateBom(data, old, list) {
    data.code = text(data.code).trim();
    data.name = text(data.name).trim();
    if (!data.code) return "请填写物料编码";
    if (!data.name) return "请填写物料名称";
    var unique = codeUnique(data, old, list, "物料");
    if (unique) return unique;
    if (data.specCount !== "" && (!isFinite(Number(data.specCount)) || Number(data.specCount) < 0 || Math.floor(Number(data.specCount)) !== Number(data.specCount))) {
      return "规格数量必须为不小于 0 的整数";
    }
    var items = data.items || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!text(item.codeName).trim()) return "物料组成第 " + (i + 1) + " 行请填写配件 / 物料名称";
      if (item.qty !== "" && item.qty != null && (!isFinite(Number(item.qty)) || Number(item.qty) < 0)) {
        return "物料组成第 " + (i + 1) + " 行数量 / 重量必须为非负数字";
      }
      ["specInfo", "codeName", "spec", "unit", "category", "lockWeight"].forEach(function (key) { item[key] = text(item[key]).trim(); });
      item.qty = text(item.qty).trim();
    }
    return "";
  }

  var bomItemColumns = [
    { key: "specInfo", label: "规格信息" },
    { key: "codeName", label: "配料" },
    { key: "spec", label: "规格" },
    { key: "qty", label: "数量/重量" },
    { key: "unit", label: "单位" },
    { key: "category", label: "分类", type: "select", options: ["产品", "成品", "配件", "原料", "辅料"] },
    { key: "lockWeight", label: "是否锁重", type: "select", options: ["是", "否"], default: "否" }
  ];

  function bomTable(items, preview) {
    items = items || [];
    var head = "<th style=\"width:24%\">规格信息</th><th>配料</th><th>规格</th><th style=\"width:100px\">数量/重量</th>" +
      '<th style="width:70px">单位</th><th style="width:80px">分类</th><th style="width:90px">是否锁重</th>';
    var body;
    if (!items.length) {
      body = '<tr><td colspan="7"><div class="empty">暂无物料组成，可在编辑中添加明细行</div></td></tr>';
    } else {
      body = "";
      var previous = null;
      items.forEach(function (item, itemIndex) {
        var sameGroup = previous && item.specInfo === previous.specInfo;
        body += "<tr>";
        if (!sameGroup) {
          var span = 1;
          for (var j = itemIndex + 1; j < items.length && items[j].specInfo === item.specInfo; j++) span++;
          body += '<td rowspan="' + span + '" style="text-align:center;vertical-align:middle">' + UI.esc(display(item.specInfo)) + "</td>";
        }
        body += '<td style="text-align:center">' + UI.esc(display(item.codeName)) + '</td><td style="text-align:center">' +
          UI.esc(display(item.spec)) + '</td><td style="text-align:center">' + UI.esc(display(item.qty)) +
          '</td><td style="text-align:center">' + UI.esc(display(item.unit)) + '</td><td style="text-align:center">' +
          UI.esc(display(item.category)) + '</td><td style="text-align:center">' + UI.esc(display(item.lockWeight)) + "</td></tr>";
        previous = item;
      });
    }
    return '<div class="twrap"><table class="pc-table ax-bom-table' + (preview ? "" : " ax-detail-table") +
      '"><thead><tr>' + head + "</tr></thead><tbody>" + body + "</tbody></table></div>";
  }

  function bomComposition(r) {
    return '<h3 class="pc-sec ax-second">物料组成<span class="ax-sec-actions">' +
      '<button type="button" class="btn sm" data-record-action="bom-fullscreen">全屏预览</button>' +
      '<button type="button" class="btn sm" data-record-action="bom-relations">物料关系</button></span></h3>' +
      bomTable(r.items, false) +
      '<div class="ax-data-note" style="margin:10px 0 0">数量 / 重量按原表逐行保存，不做单位换算、损耗展开或成本汇总；“规格数量”与明细分组的统计口径待确认。</div>';
  }

  function bomItemEditor(draft) {
    var rows = draft.items || [];
    var body = rows.length ? rows.map(function (row, index) {
      return "<tr><td>" + (index + 1) + "</td>" + bomItemColumns.map(function (c) {
        var control = cellEditor(null, c, row, index);
        control = control.replace(/data-sub-row=/g, "data-bom-row=").replace(/data-sub-key=/g, "data-bom-key=");
        return '<td class="' + (c.key === "qty" ? "ax-qty" : "") + '">' + control + "</td>";
      }).join("") + '<td><button type="button" class="link danger" data-bom-del="' + index + '">删除</button></td></tr>';
    }).join("") : '<tr><td colspan="9"><div class="empty">暂无明细，点击“添加明细行”开始录入</div></td></tr>';
    var head = "<th>序号</th>" + bomItemColumns.map(function (c) { return "<th>" + UI.esc(c.label) + "</th>"; }).join("") + "<th>操作</th>";
    return '<section class="ax-edit-section"><h4>物料组成<button type="button" class="btn sm primary" data-bom-add>+ 添加明细行</button></h4>' +
      '<div class="twrap"><table class="pc-table ax-item-table"><thead><tr>' + head + "</tr></thead><tbody>" +
      body + "</tbody></table></div></section>";
  }

  function openBomForm(old, persist) {
    var isEdit = !!old;
    var draft = old ? clone(old) : { code: "", name: "", materialType: "", specCount: "", remark: "", items: [], logs: [] };
    if (!Array.isArray(draft.items)) draft.items = [];
    var mask = UI.modal({
      title: isEdit ? "编辑 BOM" : "新增 BOM", wide: true, right: true,
      body: '<div id="ax-bom-form"></div>',
      footer: '<span class="grow"></span><span class="muted">' + (isEdit ? "编辑保留原审核状态与日志" : "新增从空白物料组成开始") +
        '</span><button type="button" class="btn" data-pc-close>取消</button><button type="button" class="btn primary" id="ax-bom-save">保存</button>',
      onMount: function (m) {
        mask = m;
        m.querySelector("#ax-bom-save").onclick = save;
        paint();
      }
    });

    function paint() {
      var body = mask.querySelector("#ax-bom-form");
      body.innerHTML = '<section class="ax-edit-section" style="margin-top:0;border-top:0;padding-top:0"><h4>物料信息</h4>' +
        '<div class="pc-form-grid three">' + bomFields.map(function (f) {
          return '<div class="pc-form-item' + (f.full ? " full" : "") + '"><label>' + (f.required ? "<i>*</i>" : "") +
            UI.esc(f.label) + "</label>" + controlHtml(f, draft[f.name]) + "</div>";
        }).join("") + "</div></section>" + bomItemEditor(draft);
      bindFields(body, draft);
      body.querySelectorAll("[data-bom-row]").forEach(function (input) {
        input.addEventListener("input", function () {
          var index = Number(input.getAttribute("data-bom-row"));
          draft.items[index][input.getAttribute("data-bom-key")] = input.value;
        });
      });
      body.querySelectorAll("[data-bom-add]").forEach(function (btn) {
        btn.onclick = function () {
          draft.items.push({ specInfo: "", codeName: "", spec: "", qty: "1", unit: "", category: "", lockWeight: "否" });
          paint();
        };
      });
      body.querySelectorAll("[data-bom-del]").forEach(function (btn) {
        btn.onclick = function () {
          draft.items.splice(Number(btn.getAttribute("data-bom-del")), 1);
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

  function showRelations(r) {
    var items = r.items || [];
    UI.modal({
      title: "物料关系", wide: true,
      body: '<div class="ax-relation-root">' + UI.esc(codeTitle(r)) + "</div>" +
        (items.length ? '<ul class="ax-relation-list">' + items.map(function (it) {
          return "<li>" + UI.esc(display(it.codeName)) + (it.qty ? "（" + UI.esc(it.qty) + UI.esc(it.unit || "") + "）" : "") + "</li>";
        }).join("") + "</ul>" : '<div class="empty">暂无下一级物料</div>') +
        '<div class="ax-relation-note">仅展示当前 BOM 的直接下级，不展开多级替代料、损耗或工艺路线；正式物料关系图规则待确认。</div>',
      footer: '<button type="button" class="btn primary" data-pc-close>关闭</button>'
    });
  }

  function initBom() {
    store.ensureRecords(BOM, bomSeed);
    var page;
    var filters = [
      { name: "code", label: "物料编码", placeholder: "请输入物料编码" },
      { name: "name", label: "物料名称", placeholder: "请输入物料名称" },
      { name: "materialType", label: "物料分类", type: "select", options: ["产品", "配件", "原料", "辅料"] },
      { name: "audit", label: "审核状态", type: "select", options: ["待审核", "已审核", "不通过"] }
    ];
    var infoFields = [
      { label: "物料编码", key: "code" }, { label: "物料名称", key: "name" },
      { label: "审核状态", key: "audit" }, { label: "物料类型", key: "materialType" },
      { label: "规格数量", key: "specCount" }, { label: "备注", key: "remark" },
      { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" },
      { label: "更新人", key: "updater" }, { label: "更新时间", key: "updateTime" }
    ];
    page = window.ProtoRecordPage.init({
      title: "物料清单", storageKey: BOM, idPrefix: "bom-",
      filters: filters,
      cardTitle: codeTitle,
      cardLines: [
        { label: "物料分类", key: "materialType" },
        { label: "规格数量", key: "specCount" },
        { label: "备注", key: "remark" }
      ],
      infoTitle: "物料信息",
      infoFields: infoFields,
      tabs: [{ id: "base", label: "基本信息" }, { id: "log", label: "操作日志" }],
      afterInfo: bomComposition,
      customForm: openBomForm,
      validateSave: validateBom,
      onSaved: function (r, isEdit) { stampSaved(BOM, r, isEdit, page); },
      onAction: function (action, r) {
        if (action === "bom-fullscreen") {
          var mask = UI.modal({
            title: "物料组成预览 - " + codeTitle(r), wide: true,
            body: bomTable(r.items, true),
            footer: '<button type="button" class="btn primary" data-pc-close>关闭</button>',
            onMount: function (m) { m.querySelector(".pc-dialog").classList.add("ax-bom-preview"); }
          });
          mask.querySelector(".pc-dialog").classList.add("ax-bom-preview");
        } else if (action === "bom-relations") showRelations(r);
      },
      alwaysDelete: true,
      showExport: true,
      exportName: "物料清单",
      exportColumns: infoFields.concat([
        { label: "物料组成", value: function (r) { return (r.items || []).map(function (it) {
          return [it.specInfo, it.codeName, it.spec, it.qty, it.unit, it.category, it.lockWeight].join(" / ");
        }).join("；"); } }
      ]),
      doc: DOC,
      toolbarActions: [{ id: "combo", label: "组合查询" }],
      onToolbarAction: function (action) {
        if (action !== "combo") return;
        var root = document.getElementById("pc-app");
        openQuery(filters, queryValues(filters, root), "combo", function (data) {
          fillQueryAndSearch(root, data);
        });
      },
      onRender: function (root, record) {
        applyRecordButtonRules(root, record);
        enhanceSelectAll(root);
        var addButton = root.querySelector('[data-action="add"]');
        if (addButton) addButton.textContent = "+ 新增BOM";
        snapshotNote("原静态页标注共 584 条、1/30 页，仅保留可辨认的 7 条；首条 6 行物料组成按原表保留，其余记录未补造明细。BOM 未提供工艺路线、成本、损耗、替代料或单位换算依据，本版不进行相关计算。")(root);
      }
    });
    return page;
  }

  injectStyle();
  window.ArchiveExtra = { initParts: function () { return initArchive("parts"); }, initRaw: function () { return initArchive("raw"); }, initBom: initBom };
})();
