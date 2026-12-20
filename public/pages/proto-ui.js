/* 原型补全公共交互：审核 / 表单 / 弹窗 / 分页 / 导出。无外部依赖。 */
(function () {
  "use strict";
  var toastTimer = null;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function toast(message, error) {
    var el = document.querySelector(".pc-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "pc-toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.toggle("error", !!error);
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = "none"; }, 2600);
  }

  function chip(status) {
    var tone = "gray";
    if (status === "正常" || status === "启用" || status === "发送成功") tone = "green";
    else if (status === "发送失败" || status === "已删除") tone = "red";
    else if (window.UiStandard && window.UiStandard.tone) tone = window.UiStandard.tone(status);
    else if (status === "已审核") tone = "green";
    else if (status === "不通过") tone = "red";
    else if (status === "待审核") tone = "blue";
    return '<span class="pc-chip pc-chip-' + esc(tone) + '">' + esc(status) + "</span>";
  }

  function closeModal() {
    var mask = document.getElementById("pc-global-modal");
    if (mask) mask.classList.remove("open");
  }

  function modal(options) {
    closeModal();
    var mask = document.getElementById("pc-global-modal");
    if (!mask) {
      mask = document.createElement("div");
      mask.id = "pc-global-modal";
      mask.className = "pc-mask";
      document.body.appendChild(mask);
    }
    mask.innerHTML = '<div class="pc-dialog' + (options.wide ? " wide" : "") + '" role="dialog" aria-modal="true">' +
      '<div class="pc-dialog-head"><span>' + esc(options.title || "提示") + "</span>" +
      '<button type="button" class="pc-dialog-close" data-pc-close aria-label="关闭">×</button></div>' +
      '<div class="pc-dialog-body">' + (options.body || "") + "</div>" +
      (options.footer === false ? "" : '<div class="pc-dialog-foot' + (options.right ? " right" : "") + '">' +
        (options.footer || '<button type="button" class="btn" data-pc-close>关闭</button>') + "</div>") +
      "</div>";
    mask.classList.add("open");
    mask.querySelectorAll("[data-pc-close]").forEach(function (btn) {
      btn.onclick = function () {
        if (options.onClose && options.onClose() === false) return;
        closeModal();
      };
    });
    mask.onclick = function (e) { if (e.target === mask && options.maskClose !== false) closeModal(); };
    if (options.onMount) options.onMount(mask);
    return mask;
  }

  function audit(options) {
    options = options || {};
    var countHtml = options.count == null ? "" :
      '<div class="pc-audit-count">本次选择 <b>' + options.count + '</b> 条记录。' +
      (options.skip ? '<span class="skip">将跳过 ' + options.skip + ' 条不可审核记录。</span>' : "") + "</div>" +
      (options.skipDetails && options.skipDetails.length ?
        '<div class="pc-audit-skip-list"><b>以下记录不会被审核：</b>' +
        options.skipDetails.map(function (x) {
          return '<div><span>' + esc(x.label) + '</span><em>' + esc(x.reason) + "</em></div>";
        }).join("") + "</div>" : "");
    modal({
      title: options.title || "审核提示",
      body: countHtml +
        '<div class="dlg-sec">审核结果</div><div class="quick-radio">' +
        '<label><input type="radio" name="pcAuditResult" value="pass" checked>通过</label>' +
        '<label><input type="radio" name="pcAuditResult" value="reject">不通过</label></div>' +
        '<div class="dlg-sec">审核处理</div>' +
        '<textarea id="pcAuditOpinion" placeholder="请输入审核意见或不通过原因（选填）"></textarea>',
      footer: '<button type="button" class="btn" data-pc-close>关闭</button>' +
        '<button type="button" class="btn primary" id="pcAuditSubmit">确定</button>',
      onMount: function (mask) {
        var submit = mask.querySelector("#pcAuditSubmit");
        submit.onclick = function () {
          if (submit.disabled) return;
          var pass = mask.querySelector('input[name="pcAuditResult"]:checked').value === "pass";
          var opinion = mask.querySelector("#pcAuditOpinion").value;
          submit.disabled = true;
          var keep = false;
          try {
            keep = options.onSubmit && options.onSubmit(pass, opinion, mask) === false;
          } finally {
            if (keep && document.body.contains(submit)) submit.disabled = false;
          }
          if (!keep) closeModal();
        };
      }
    });
  }

  function confirm(options) {
    options = options || {};
    modal({
      title: options.title || "操作确认",
      right: true,
      body: '<div style="padding:10px 4px;color:#4b596d;line-height:1.9">' + esc(options.content || "确认执行该操作？") + "</div>",
      footer: '<button type="button" class="btn" data-pc-close>取消</button>' +
        '<button type="button" class="btn ' + (options.danger ? "danger" : "primary") + '" id="pcConfirmOk">' + esc(options.okText || "确定") + "</button>",
      onMount: function (mask) {
        var submit = mask.querySelector("#pcConfirmOk");
        submit.onclick = function () {
          if (submit.disabled) return;
          submit.disabled = true;
          var keep = false;
          try {
            keep = options.onConfirm && options.onConfirm() === false;
          } finally {
            if (keep && document.body.contains(submit)) submit.disabled = false;
          }
          if (!keep) closeModal();
        };
      }
    });
  }

  function fieldHtml(field, value) {
    var val = value == null ? "" : value;
    var req = field.required ? '<i>*</i>' : "";
    var label = "<label>" + req + esc(field.label) + "</label>";
    var control;
    var name = esc(field.name);
    if (field.type === "select") {
      control = '<select data-field="' + name + '"><option value="">' + esc(field.placeholder || "请选择") + "</option>" +
        (field.options || []).map(function (o) {
          var v = typeof o === "object" ? o.value : o;
          var t = typeof o === "object" ? o.label : o;
          return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? " selected" : "") + ">" + esc(t) + "</option>";
        }).join("") + "</select>";
    } else if (field.type === "textarea") {
      control = '<textarea data-field="' + name + '" placeholder="' + esc(field.placeholder || "请输入" + field.label) + '">' + esc(val) + "</textarea>";
    } else if (field.type === "radio") {
      control = '<div class="pc-checks">' + (field.options || []).map(function (o) {
        var v = typeof o === "object" ? o.value : o;
        var t = typeof o === "object" ? o.label : o;
        return "<label><input type=\"radio\" name=\"" + name + "\" data-field=\"" + name + "\" value=\"" + esc(v) + "\"" +
          (String(v) === String(val) ? " checked" : "") + ">" + esc(t) + "</label>";
      }).join("") + "</div>";
    } else if (field.type === "switch") {
      control = '<label class="pc-switch"><input type="checkbox" data-field="' + name + '"' + (val ? " checked" : "") + '><i></i></label>';
    } else if (field.type === "file") {
      control = '<div><input type="file" data-field="' + name + '" accept="' + esc(field.accept || "image/*") + '" style="height:30px;padding:2px">' +
        '<div class="pc-sub-text" style="margin-top:4px">' + esc(field.hint || "仅作原型选择，不会上传文件") + "</div></div>";
    } else {
      control = '<input type="' + esc(field.type || "text") + '" data-field="' + name + '" value="' + esc(val) + '" ' +
        'placeholder="' + esc(field.placeholder || (field.readonly ? "" : "请输入" + field.label)) + '"' +
        (field.readonly ? " readonly" : "") + (field.min != null ? ' min="' + field.min + '"' : "") +
        (field.max != null ? ' max="' + field.max + '"' : "") + ">";
    }
    return '<div class="pc-form-item' + (field.full ? " full" : "") + '">' + label + control + "</div>";
  }

  function formModal(options) {
    var values = options.values || {};
    var fields = options.fields || [];
    var columns = options.columns || 2;
    function fieldValue(f) {
      var value = values[f.name];
      if (value == null && options.mode === "add") value = f.default;
      return fieldHtml(f, value);
    }
    var fieldsHtml = fields.filter(function (f) { return !f.side; }).map(fieldValue).join("");
    var sideFieldsHtml = fields.filter(function (f) { return f.side; }).map(fieldValue).join("");
    var sideContent = options.side || (sideFieldsHtml ? '<div class="pc-side-files">' + sideFieldsHtml + "</div>" : "");
    var body = sideContent
      ? '<div style="display:grid;grid-template-columns:minmax(0,1fr) 230px;gap:20px"><div class="pc-form-grid" style="grid-template-columns:1fr">' + fieldsHtml + "</div><div>" + sideContent + "</div></div>"
      : '<div class="pc-form-grid' + (columns === 3 ? " three" : "") + '" style="grid-template-columns:repeat(' + columns + ',minmax(0,1fr))">' + fieldsHtml + "</div>";
    modal({
      title: options.title || "新增",
      wide: !!options.wide || !!options.side,
      right: true,
      body: body,
      footer: '<button type="button" class="btn" data-pc-close>取消</button>' +
        '<button type="button" class="btn primary" id="pcFormSubmit">' + esc(options.submitText || "确定") + "</button>",
      onMount: function (mask) {
        mask.querySelector("#pcFormSubmit").onclick = function () {
          var data = {};
          var firstMissing = null;
          fields.forEach(function (f) {
            var nodes = mask.querySelectorAll('[data-field="' + f.name + '"]');
            if (!nodes.length) return;
            if (f.type === "radio") {
              var checked = mask.querySelector('[data-field="' + f.name + '"]:checked');
              data[f.name] = checked ? checked.value : "";
            } else if (f.type === "switch") {
              data[f.name] = nodes[0].checked;
            } else if (f.type === "file") {
              data[f.name] = nodes[0].files && nodes[0].files[0] ? nodes[0].files[0].name : "";
            } else {
              data[f.name] = nodes[0].value.trim();
            }
            if (f.required && !data[f.name] && !firstMissing) firstMissing = { field: f, input: nodes[0] };
          });
          if (firstMissing) {
            toast("请填写" + firstMissing.field.label, true);
            if (firstMissing.input.focus) firstMissing.input.focus();
            return;
          }
          for (var i = 0; i < fields.length; i++) {
            var f = fields[i];
            if (f.validate && data[f.name]) {
              var msg = f.validate(data[f.name], data);
              if (msg) { toast(msg, true); return; }
            }
          }
          if (options.onSubmit && options.onSubmit(data) === false) return;
          closeModal();
        };
      }
    });
  }

  function pager(el, state, total, onChange) {
    if (!el) return;
    var pages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > pages) state.page = pages;
    el.innerHTML = '<span>共 ' + total + ' 条</span>' +
      '<button type="button" data-page="' + (state.page - 1) + '"' + (state.page <= 1 ? " disabled" : "") + '>‹</button>' +
      '<span>' + state.page + " / " + pages + "</span>" +
      '<button type="button" data-page="' + (state.page + 1) + '"' + (state.page >= pages ? " disabled" : "") + '>›</button>' +
      '<span>到第</span><input value="' + state.page + '" aria-label="页码"><span>页</span>' +
      '<button type="button" data-goto>确定</button>' +
      '<select aria-label="每页条数">' + [10, 20, 30, 50].map(function (n) {
        return '<option value="' + n + '"' + (n === state.pageSize ? " selected" : "") + '>' + n + "条/页</option>";
      }).join("") + "</select>";
    el.querySelectorAll("button[data-page]").forEach(function (b) {
      b.onclick = function () {
        var p = Number(b.getAttribute("data-page"));
        if (p >= 1 && p <= pages) { state.page = p; onChange(); }
      };
    });
    var input = el.querySelector("input");
    function goto() {
      var p = Math.round(Number(input.value));
      if (p >= 1 && p <= pages) { state.page = p; onChange(); }
      else input.value = state.page;
    }
    el.querySelector("[data-goto]").onclick = goto;
    input.onkeydown = function (e) { if (e.key === "Enter") goto(); };
    el.querySelector("select").onchange = function (e) {
      state.pageSize = Number(e.target.value); state.page = 1; onChange();
    };
  }

  function downloadCsv(filename, columns, rows) {
    var lines = [columns.map(function (c) { return c.label; })];
    rows.forEach(function (r) {
      lines.push(columns.map(function (c) {
        var v = typeof c.value === "function" ? c.value(r) : r[c.key];
        return String(v == null ? "" : v).replace(/[\r\n]+/g, " ");
      }));
    });
    var csv = "\ufeff" + lines.map(function (line) {
      return line.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeModal();
  });

  window.ProtoUI = {
    esc: esc, toast: toast, chip: chip, modal: modal, closeModal: closeModal,
    audit: audit, confirm: confirm, formModal: formModal, pager: pager,
    downloadCsv: downloadCsv, print: function () { window.print(); }
  };
})();
