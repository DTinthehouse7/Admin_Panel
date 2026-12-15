/* 系统账户：依据 u1057 / u1046；新增与编辑共用表单 */
(function () {
  "use strict";
  var seed = [
    { id: "u-xz", name: "xz", account: "xz", gender: "男", phone: "19912345678", role: "标准版管理员", department: "IT部", position: "员工", identity: "正式工", email: "23", emailType: "", status: true, hasAccount: false, remark: "", avatar: "", createTime: "2026-10-29 15:41:10", creator: "王五1", lastLogin: "2026-10-29 15:41:10", logs: [] },
    { id: "u-lwj", name: "李四", account: "lwj", gender: "男", phone: "13800138000", role: "生产主管", department: "打砂车间", position: "主管", identity: "正式工", email: "lwj@example.com", emailType: "工作邮箱", status: true, hasAccount: false, remark: "", avatar: "", createTime: "2026-10-20 09:18:22", creator: "王五1", lastLogin: "2026-12-08 17:30:11", logs: [] },
    { id: "u-hsf", name: "黄世芳", account: "ASHGC00992", gender: "女", phone: "13528820710", role: "计件员工", department: "打砂车间", position: "员工", identity: "临时工", email: "", emailType: "", status: true, hasAccount: true, remark: "", avatar: "", createTime: "2026-10-18 11:02:09", creator: "王五1", lastLogin: "2026-12-06 08:12:31", logs: [] },
    { id: "u-zsd", name: "张三", account: "zsd", gender: "女", phone: "13790957230", role: "标准版管理员", department: "IT部", position: "实施顾问", identity: "正式工", email: "zsd@example.com", emailType: "工作邮箱", status: true, hasAccount: false, remark: "", avatar: "", createTime: "2026-09-28 14:31:40", creator: "王五1", lastLogin: "2026-12-09 10:20:15", logs: [] },
    { id: "u-lxf", name: "李四", account: "ASHGC10014", gender: "男", phone: "13332716182", role: "计件员工", department: "打砂车间", position: "员工", identity: "正式工", email: "", emailType: "", status: false, hasAccount: false, remark: "停用示例", avatar: "", createTime: "2026-09-15 08:40:00", creator: "王五1", lastLogin: "2026-11-30 18:02:11", logs: [] }
  ];
  var photoSide = '<div class="pc-upload-placeholder">用户签名<br>人脸照片</div><p class="pc-sub-text" style="text-align:center">编辑时可选择本地图片，原型不上传</p>';
  window.ProtoRecordPage.init({
    title: "系统账户", storageKey: "system-accounts", seed: seed, idPrefix: "u-",
    filters: [
      { name: "keyword", label: "人员信息", placeholder: "账号/姓名/手机号", match: function (r) { return [r.account, r.name, r.phone].join(" "); } },
      { name: "role", label: "角色权限", type: "select", placeholder: "请选择角色权限", options: ["标准版管理员", "生产主管", "计件员工"], match: function (r) { return r.role; } },
      { name: "department", label: "组织部门", type: "select", placeholder: "请选择组织部门", options: ["IT部", "打砂车间", "组装车间", "收发组"], match: function (r) { return r.department; } },
      { name: "identity", label: "账号身份", type: "select", placeholder: "请选择", options: ["正式工", "临时工"], match: function (r) { return r.identity; } }
    ],
    cardTitle: function (r) { return r.name + "(" + r.account + ")"; },
    cardLines: [{ label: "手机号码", key: "phone" }, { label: "所在部门", key: "department" }],
    audit: false, alwaysDelete: true,
    statusValue: function (r) { return r.status ? "正常" : "停用"; },
    infoTitle: "人员信息",
    infoFields: [
      { label: "姓名", value: function (r) { return r.name + "（" + r.gender + "）"; } },
      { label: "手机", key: "phone" },
      { label: "状态", value: function (r) { return r.status ? "正常" : "停用"; } },
      { label: "账号", key: "account" }, { label: "邮箱号", key: "email" },
      { label: "所在部门", key: "department" }, { label: "所属角色", key: "role" },
      { label: "所属职位", key: "position" }, { label: "创建时间", key: "createTime" },
      { label: "创建人", key: "creator" }, { label: "账号身份", key: "identity" },
      { label: "最近登录时间", key: "lastLogin" }, { label: "备注", key: "remark", full: true }
    ],
    afterInfo: function (r) {
      return '<h3 class="pc-sec">人脸信息</h3><div class="pc-photo-grid"><figure><div class="pc-photo">暂无文件</div><figcaption>人脸照片</figcaption></figure><figure><div class="pc-photo">暂无文件</div><figcaption>签名图片</figcaption></figure></div>';
    },
    formWide: true, formColumns: 2, formSide: photoSide,
    formFields: [
      { name: "name", label: "姓名", required: true }, { name: "gender", label: "性别", type: "select", required: true, options: ["男", "女"] },
      { name: "account", label: "账号", required: true }, { name: "phone", label: "手机", required: true, validate: function (v) { return !/^1\d{10}$/.test(v) ? "请输入 11 位手机号码" : ""; } },
      { name: "role", label: "角色权限", type: "select", required: true, options: ["标准版管理员", "生产主管", "计件员工"] },
      { name: "department", label: "所在部门", type: "select", required: true, options: ["IT部", "打砂车间", "组装车间", "收发组"] },
      { name: "position", label: "所属职位", type: "select", options: ["员工", "主管", "实施顾问"] },
      { name: "identity", label: "账号身份", type: "select", options: ["正式工", "临时工"] },
      { name: "hasAccount", label: "是否有户头", type: "switch" },
      { name: "status", label: "账号状态", type: "switch", default: true },
      { name: "email", label: "邮箱号", type: "email" }, { name: "emailType", label: "邮箱类型", type: "select", options: ["工作邮箱", "个人邮箱"] },
      { name: "remark", label: "备注", full: true }
    ],
    validateSave: function (data, old, list) {
      var duplicate = list.some(function (r) { return r.account === data.account && (!old || r.id !== old.id); });
      if (duplicate) return "账号已存在，请更换";
      if (data.email && !/^[^\s@]+@[^\s@]+$/.test(data.email)) return "邮箱格式不正确";
      return "";
    },
    extraActions: [
      { id: "face-send", label: "人脸下发" }, { id: "face-input", label: "录入人脸" }, { id: "reset-password", label: "重置密码" }
    ],
    onAction: function (action, r, api) {
      if (action === "face-send") api.toast("已生成「" + r.name + "」的人脸下发任务（原型演示）");
      if (action === "face-input") {
        api.openForm(r);
        setTimeout(function () {
          var body = document.querySelector("#pc-global-modal .pc-dialog-body");
          if (body) body.insertAdjacentHTML("afterbegin", '<div class="pc-audit-count">人脸／签名录入区：仅演示选择文件与保存，不调用摄像设备。</div>');
        }, 0);
      }
      if (action === "reset-password") {
        api.confirm({ title: "重置密码", content: "确定重置「" + r.name + "」的登录密码吗？原型不会发送真实短信或邮件。", okText: "确认重置", onConfirm: function () { api.toast("密码重置请求已生成（原型演示）"); } });
      }
    },
    doc: "system-account",
    exportColumns: [{ label: "姓名", key: "name" }, { label: "账号", key: "account" }, { label: "手机号", key: "phone" }, { label: "部门", key: "department" }, { label: "角色", key: "role" }, { label: "状态", value: function (r) { return r.status ? "正常" : "停用"; } }]
  });
  // 卡片与详情显示业务状态，而非审核字段；统一状态机仍保留在记录中。
  var originalChip = window.ProtoUI.chip;
  window.ProtoUI.chip = function (status) {
    if (status === "正常" || status === "停用") return originalChip(status);
    return originalChip(status);
  };
})();
