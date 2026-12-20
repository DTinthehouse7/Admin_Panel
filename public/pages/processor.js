/* 加工商管理：主体列表字段待完整截图确认；交收人按 u1230 新增弹层还原 */
(function () {
  "use strict";
  var UI = window.ProtoUI;
  var PAGE = "processors";
  var seed = [
    { id: "p-anshenghua", code: "JGS001", name: "深圳市安盛华首饰制造有限公司", contact: "张三", phone: "13790957230", address: "深圳市罗湖区", audit: "已审核", status: true, remark: "", creator: "系统管理员", createTime: "2026-11-12 10:20:30", receivers: [], logs: [] },
    { id: "p-shunyu", code: "JGS002", name: "深圳市顺誉珠宝有限公司", contact: "李四", phone: "13800138000", address: "深圳市龙岗区", audit: "待审核", status: true, remark: "", creator: "张三", createTime: "2026-12-02 15:11:08", receivers: [], logs: [] },
    { id: "p-yuetaida", code: "JGS003", name: "深圳市粤泰华首饰有限公司", contact: "李四", phone: "13332716182", address: "深圳市坪山区", audit: "不通过", status: false, remark: "原型示例：资料待补充", creator: "张三", createTime: "2026-11-28 09:42:16", receivers: [], logs: [] }
  ];

  var receiverFields = [
    { name: "name", label: "联系人", required: true },
    { name: "phone", label: "联系电话", required: true, validate: function (v) { return !/^1\d{10}$|^0\d{2,3}-?\d{7,8}$/.test(v) ? "请输入正确的联系电话" : ""; } },
    { name: "idNo", label: "身份证号", required: true, validate: function (v) { return !/(^\d{15}$)|(^\d{17}[\dXx]$)/.test(v) ? "请输入 15 或 18 位身份证号" : ""; } },
    { name: "job", label: "职务" }, { name: "address", label: "户籍地址" },
    { name: "enabled", label: "状态", type: "switch", default: true }, { name: "remark", label: "备注" },
    { name: "facePhoto", label: "人脸照片", type: "file", side: true, hint: "选择上传或拍照上传" },
    { name: "idFront", label: "正面身份证", type: "file", side: true },
    { name: "idBack", label: "反面身份证", type: "file", side: true }
  ];

  function receiverTable(r) {
    var list = r.receivers || [];
    return '<div class="pc-table-meta" style="padding-left:0"><span>总交收人 <b>' + list.length + '</b> 人</span><span class="grow"></span>' +
      '<button type="button" class="btn primary sm" data-receiver-add>+ 添加交收人</button></div>' +
      '<div class="twrap"><table><thead><tr><th>联系人</th><th>联系电话</th><th>身份证号</th><th>职务</th><th>户籍地址</th><th>状态</th><th>备注</th><th style="width:110px">操作</th></tr></thead><tbody>' +
      (list.length ? list.map(function (x, i) {
        return "<tr><td>" + UI.esc(x.name) + "</td><td>" + UI.esc(x.phone) + "</td><td>" + UI.esc(x.idNo) + "</td><td>" +
          UI.esc(x.job || "—") + "</td><td>" + UI.esc(x.address || "—") + "</td><td>" + (x.enabled ? "启用" : "停用") + "</td><td>" +
          UI.esc(x.remark || "—") + '</td><td><div class="pc-row-actions"><button data-receiver-edit="' + i + '">编辑</button><button class="danger" data-receiver-del="' + i + '">删除</button></div></td></tr>';
      }).join("") : '<tr><td colspan="8"><div class="empty">暂无交收人，请点击“添加交收人”</div></td></tr>') +
      "</tbody></table></div>";
  }

  var app = window.ProtoRecordPage.init({
    title: "加工商管理", storageKey: PAGE, seed: seed, idPrefix: "JGS-",
    filters: [
      { name: "keyword", label: "加工商", placeholder: "加工商编码 / 名称 / 联系人", match: function (r) { return [r.code, r.name, r.contact, r.phone].join(" "); } },
      { name: "audit", label: "审核状态", type: "select", placeholder: "请选择", options: ["待审核", "已审核", "不通过"], match: function (r) { return r.audit; } }
    ],
    cardTitle: function (r) { return r.name; },
    cardLines: [{ label: "加工商编码", key: "code" }, { label: "联系人", value: function (r) { return r.contact + " / " + r.phone; } }],
    infoTitle: "加工商信息",
    infoFields: [
      { label: "加工商编码", key: "code" }, { label: "加工商名称", key: "name" }, { label: "审核状态", key: "audit" },
      { label: "联系人", key: "contact" }, { label: "联系电话", key: "phone" }, { label: "联系地址", key: "address" },
      { label: "创建人", key: "creator" }, { label: "创建时间", key: "createTime" }, { label: "备注", key: "remark" }
    ],
    tabs: [{ id: "base", label: "基本信息" }, { id: "receivers", label: "交收人" }, { id: "log", label: "操作日志" }],
    renderTab: function (r, tab) {
      if (tab === "receivers") return '<h3 class="pc-sec">交收人</h3>' + receiverTable(r);
      return "";
    },
    onRender: function (root, r, refresh) {
      if (!r) return;
      var add = root.querySelector("[data-receiver-add]");
      if (add) add.onclick = function () { editReceiver(r, null, refresh); };
      root.querySelectorAll("[data-receiver-edit]").forEach(function (btn) {
        btn.onclick = function () { editReceiver(r, Number(btn.getAttribute("data-receiver-edit")), refresh); };
      });
      root.querySelectorAll("[data-receiver-del]").forEach(function (btn) {
        btn.onclick = function () {
          var index = Number(btn.getAttribute("data-receiver-del"));
          var receiver = r.receivers[index];
          UI.confirm({ title: "删除交收人", danger: true, okText: "删除", content: "确定删除交收人「" + receiver.name + "」吗？", onConfirm: function () {
            r.receivers.splice(index, 1);
            window.ProtoStore.saveRecord(PAGE, r); refresh(); UI.toast("交收人已删除");
          } });
        };
      });
    },
    formWide: true, formColumns: 2,
    formFields: [
      { name: "name", label: "加工商名称", required: true, full: true },
      { name: "code", label: "加工商编码", required: true }, { name: "contact", label: "联系人" },
      { name: "phone", label: "联系电话" }, { name: "address", label: "联系地址" },
      { name: "remark", label: "备注", type: "textarea", full: true }
    ],
    validateSave: function (data, old, list) {
      if (list.some(function (r) { return r.name === data.name && (!old || r.id !== old.id); })) return "加工商名称已存在";
      if (data.code && list.some(function (r) { return r.code === data.code && (!old || r.id !== old.id); })) return "加工商编码已存在";
      return "";
    },
    extraActions: [{ id: "qrcode", label: "二维码" }, { id: "export-detail", label: "导出" }],
    onAction: function (action, r, api) {
      if (action === "qrcode") {
        api.modal({ title: "加工商二维码", body: '<div style="padding:26px;text-align:center;color:#657286"><div style="width:148px;height:148px;margin:0 auto 14px;display:grid;place-items:center;border:1px solid #d9e1eb;background:repeating-linear-gradient(45deg,#f4f6f9,#f4f6f9 8px,#fff 8px,#fff 16px)">QR</div>' + UI.esc(r.name) + '<br><span class="pc-sub-text">原型不生成真实可扫描二维码</span></div>', footer: '<button class="btn" data-pc-close>关闭</button>' });
      }
      if (action === "export-detail") {
        UI.downloadCsv(r.code + "-加工商.csv", [{ label: "加工商编码", key: "code" }, { label: "名称", key: "name" }, { label: "联系人", key: "contact" }, { label: "电话", key: "phone" }], [r]);
      }
    },
    doc: "processor-manage", showExport: true,
    exportColumns: [{ label: "编码", key: "code" }, { label: "名称", key: "name" }, { label: "联系人", key: "contact" }, { label: "电话", key: "phone" }, { label: "审核状态", key: "audit" }]
  });

  function editReceiver(r, index, refresh) {
    var old = index == null ? null : r.receivers[index];
    UI.formModal({
      title: old ? "编辑交收人" : "新增", wide: true, columns: 1,
      fields: receiverFields, values: old || {}, mode: old ? "edit" : "add",
      onSubmit: function (data) {
        data.enabled = !!data.enabled;
        if (old) r.receivers[index] = Object.assign(old, data);
        else r.receivers.push(data);
        window.ProtoStore.saveRecord(PAGE, r);
        refresh(); UI.toast(old ? "交收人已更新" : "交收人已添加");
      }
    });
  }
})();
