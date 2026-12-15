/* 需求文档右侧抽屉：按钮加 data-doc="<文档名>"，文档放 pages/docs/<文档名>.json */
(function () {
  var host = null, cache = {}, current = null;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function ensureHost() {
    if (host) return host;
    host = document.createElement("div");
    host.className = "reqdoc-host";
    host.innerHTML =
      '<div class="reqdoc-mask"></div>' +
      '<aside class="reqdoc" aria-hidden="true">' +
      '  <div class="reqdoc-head"><div><h3>需求文档</h3><p class="reqdoc-sub"></p></div>' +
      '    <button type="button" class="reqdoc-close" aria-label="关闭">×</button></div>' +
      '  <div class="reqdoc-meta"></div>' +
      '  <div class="reqdoc-body"></div>' +
      "</aside>";
    document.body.appendChild(host);
    return host;
  }

  function open() {
    ensureHost().classList.add("open");
    host.querySelector(".reqdoc").setAttribute("aria-hidden", "false");
  }

  function close() {
    if (!host) return;
    host.classList.remove("open");
    host.querySelector(".reqdoc").setAttribute("aria-hidden", "true");
  }

  function section(title, inner) {
    return "<h4>" + esc(title) + "</h4>" + inner;
  }

  function render(doc) {
    ensureHost();
    host.querySelector(".reqdoc-sub").textContent = (doc.page || "") + (doc.entry ? "　·　入口：" + doc.entry : "");
    host.querySelector(".reqdoc-meta").innerHTML =
      "<span>版本：" + esc(doc.version || "v1.0") + "</span><span>更新：" + esc(doc.updated || "") + "</span>";

    var html = "";
    if (doc.summary) html += section("功能概述", "<p>" + esc(doc.summary) + "</p>");

    if (doc.fields && doc.fields.length) {
      html += section("字段说明", '<table class="reqdoc-table"><thead><tr>' +
        "<th>字段</th><th>类型</th><th>必填</th><th>默认值</th><th>校验 / 说明</th></tr></thead><tbody>" +
        doc.fields.map(function (f) {
          return "<tr><td>" + esc(f.label) + (f.required === "是" ? ' <span class="reqdoc-tag">*</span>' : "") +
            "</td><td>" + esc(f.type) + "</td><td>" + esc(f.required) + "</td><td>" + esc(f.default || "—") +
            "</td><td>" + esc(f.rule || "") + "</td></tr>";
        }).join("") + "</tbody></table>");
    }

    if (doc.rules && doc.rules.length) {
      html += section("交互规则", "<ul>" + doc.rules.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>");
    }

    if (doc.submit) {
      html += section("提交与反馈",
        "<ul><li>成功：" + esc(doc.submit.success || "") + "</li><li>失败：" + esc(doc.submit.failure || "") + "</li></ul>");
    }

    if (doc.notes && doc.notes.length) {
      html += section("备注 / 待确认", "<ul>" + doc.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>");
    }

    html += '<div class="reqdoc-foot">本文档由字段说明生成，可继续补充；带 * 为必填项。</div>';
    host.querySelector(".reqdoc-body").innerHTML = html;
  }

  function load(name) {
    current = name;
    open();
    if (cache[name]) { render(cache[name]); return; }
    var body = host.querySelector(".reqdoc-body");
    body.innerHTML = '<p class="muted">加载中…</p>';
    fetch("docs/" + name + ".json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (doc) {
        cache[name] = doc;
        if (current === name) render(doc);
      })
      .catch(function () {
        if (current === name) body.innerHTML = '<p class="muted">未找到需求文档：docs/' + esc(name) + ".json</p>";
      });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-doc]");
    if (btn) { e.preventDefault(); load(btn.getAttribute("data-doc")); return; }
    if (e.target.closest(".reqdoc-close") || e.target.classList.contains("reqdoc-mask")) close();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close();
  });
})();
