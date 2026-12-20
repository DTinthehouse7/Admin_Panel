/* 需求文档容器：独立脚本，通过同源操作嵌入的原型 iframe 完成页面联动，不修改原型代码 */
(function () {
  "use strict";

  var COLLAPSE_KEY = "docsPaneCollapsed";
  var DRAFT_PREFIX = "docsDraft:";

  var frame = document.getElementById("protoFrame");
  var pane = document.getElementById("docPane");
  var body = document.getElementById("docBody");
  var titleEl = document.getElementById("docTitle");
  var subEl = document.getElementById("docSub");
  var pagesEl = document.getElementById("docPages");
  var scrollEl = document.getElementById("docScroll");

  var editBtn = document.getElementById("docEdit");
  var saveBtn = document.getElementById("docSave");
  var revertBtn = document.getElementById("docRevert");
  var stateEl = document.getElementById("docState");
  var modal = document.getElementById("docModal");
  var noteEl = document.getElementById("docNote");

  var moduleInfo = null;
  var docsIndex = null;
  var currentSlug = "";
  var frameReady = false;
  var pendingUntil = 0;
  var reassertCount = 0;

  var editing = false;
  var dirty = false;
  var baselineHtml = "";
  var draftKey = "";
  var draftTimer = null;
  var lastNote = "";
  var draftBar = null;

  function qs() {
    return new URLSearchParams(location.search);
  }

  function outerSync(slug) {
    try {
      var u = new URL(location.href);
      if (moduleInfo) u.searchParams.set("doc", moduleInfo.id);
      if (slug) u.searchParams.set("p", slug); else u.searchParams.delete("p");
      history.replaceState({ doc: moduleInfo && moduleInfo.id, p: slug }, "", u.pathname + u.search);
    } catch (e) {}
  }

  function highlight() {
    pagesEl.querySelectorAll("a[data-slug]").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-slug") === currentSlug);
    });
  }

  /* 让嵌入的原型切到指定页面：优先用原型自身的路由（不整页刷新） */
  function go(slug, opts) {
    if (!slug) return;
    currentSlug = slug;
    highlight();
    if (!opts || !opts.silent) {
      pendingUntil = Date.now() + 1500;
      reassertCount = 0;
      outerSync(slug);
    }

    if (!frameReady) {
      frame.src = "/?p=" + encodeURIComponent(slug);
      return;
    }

    var done = false;
    try {
      var w = frame.contentWindow;
      var url = new URL(w.location.href);
      url.searchParams.set("p", slug);
      w.history.pushState({ slug: slug }, "", url.pathname + url.search);
      var Ev = w.PopStateEvent || window.PopStateEvent;
      w.dispatchEvent(new Ev("popstate", { state: { slug: slug } }));
      done = true;
    } catch (e) {
      done = false;
    }
    if (!done) frame.src = "/?p=" + encodeURIComponent(slug);
  }

  function bindLinks(root) {
    root.querySelectorAll("[data-slug]").forEach(function (el) {
      if (el.dataset.bound) return;
      el.dataset.bound = "1";
      el.addEventListener("click", function (e) {
        e.preventDefault();
        if (editing) { toast("编辑中已暂停页面跳转，完成编辑后再点击"); return; }
        go(el.getAttribute("data-slug"));
      });
    });
  }

  /* ---------- 目录 ---------- */
  function buildToc() {
    var old = scrollEl.querySelector(".doc-toc");
    if (old) old.remove();
    var heads = body.querySelectorAll("h2");
    if (!heads.length) return;
    var toc = document.createElement("div");
    toc.className = "doc-toc";
    var html = "<b>本文目录</b>";
    heads.forEach(function (h, i) {
      if (!h.id) h.id = "sec-" + (i + 1);
      html += '<a href="#' + h.id + '">' + h.textContent + "</a>";
    });
    toc.innerHTML = html;
    scrollEl.insertBefore(toc, body);
    toc.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      e.preventDefault();
      var target = body.querySelector(a.getAttribute("href"));
      if (!target) return;
      var top = target.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top + scrollEl.scrollTop - 8;
      scrollEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });
  }

  /* ---------- 内容装载 ---------- */
  function setContent(html, dirtyState) {
    body.innerHTML = html;
    /* 草稿可能来自旧版本，清掉历史绑定标记，保证链接可再次绑定 */
    body.querySelectorAll("[data-bound]").forEach(function (el) {
      el.removeAttribute("data-bound");
    });
    buildToc();
    bindLinks(body);
    dirty = !!dirtyState;
    updateState();
  }

  /* ---------- 编辑态 ---------- */
  /* 取正文 HTML（去掉运行时附加的属性），用于导出与草稿 */
  function cleanHtml() {
    var clone = body.cloneNode(true);
    clone.querySelectorAll("[contenteditable]").forEach(function (el) {
      el.removeAttribute("contenteditable");
    });
    clone.querySelectorAll("[data-bound]").forEach(function (el) {
      el.removeAttribute("data-bound");
    });
    return clone.innerHTML;
  }

  function updateState() {
    stateEl.textContent = dirty ? "有未保存修改" : "";
    stateEl.className = "doc-state" + (dirty ? " dirty" : "");
    saveBtn.classList.toggle("attention", dirty);
  }

  function setEditing(on) {
    editing = !!on;
    if (editing) {
      body.setAttribute("contenteditable", "true");
    } else {
      body.removeAttribute("contenteditable");
      saveDraft();
    }
    pane.classList.toggle("editing", editing);
    editBtn.textContent = editing ? "完成编辑" : "编辑";
    editBtn.classList.toggle("on", editing);
    if (editing) {
      try { body.focus({ preventScroll: true }); } catch (e) { body.focus(); }
    }
    updateState();
  }

  function initEdit() {
    editBtn.addEventListener("click", function () { setEditing(!editing); });
    saveBtn.addEventListener("click", openModal);
    revertBtn.addEventListener("click", revert);
    body.addEventListener("input", function () {
      dirty = true;
      updateState();
      if (!editing) return;
      clearTimeout(draftTimer);
      draftTimer = setTimeout(saveDraft, 600);
    });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
    document.getElementById("docDownload").addEventListener("click", download);
    document.getElementById("docCopy").addEventListener("click", copyHtml);
    document.getElementById("docCancel").addEventListener("click", closeModal);
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        if (moduleInfo) openModal();
      } else if (e.key === "Escape" && !modal.hidden) {
        closeModal();
      }
    });
  }

  function revert() {
    if (!moduleInfo) return;
    if (!dirty) { toast("当前文档没有修改"); return; }
    if (!window.confirm("还原到线上文档版本？本地修改将丢失。")) return;
    clearTimeout(draftTimer);
    try { localStorage.removeItem(draftKey); } catch (e) {}
    setContent(baselineHtml, false);
    toast("已还原到线上版本");
  }

  /* ---------- 草稿 ---------- */
  function saveDraft() {
    if (!draftKey || !moduleInfo) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        html: cleanHtml(),
        note: lastNote,
        ts: Date.now()
      }));
    } catch (e) {}
  }

  function readDraft() {
    if (!draftKey) return null;
    try {
      var raw = localStorage.getItem(draftKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function hideDraftBar() {
    if (draftBar && draftBar.parentNode) draftBar.parentNode.removeChild(draftBar);
    draftBar = null;
  }

  function showDraftBar(draft) {
    hideDraftBar();
    var when = "";
    try {
      when = new Date(draft.ts).toLocaleString("zh-CN", { hour12: false });
    } catch (e) { when = "未知时间"; }
    draftBar = document.createElement("div");
    draftBar.className = "doc-draftbar";
    var text = document.createElement("span");
    text.textContent = "发现本地草稿（" + when + " 保存，未提交）";
    var restore = document.createElement("button");
    restore.type = "button";
    restore.textContent = "恢复草稿";
    restore.addEventListener("click", function () {
      lastNote = draft.note || "";
      setContent(draft.html, true);
      hideDraftBar();
      toast("已恢复本地草稿");
    });
    var discard = document.createElement("button");
    discard.type = "button";
    discard.textContent = "丢弃";
    discard.addEventListener("click", function () {
      try { localStorage.removeItem(draftKey); } catch (e) {}
      hideDraftBar();
      toast("已丢弃本地草稿");
    });
    draftBar.appendChild(text);
    draftBar.appendChild(restore);
    draftBar.appendChild(discard);
    scrollEl.insertBefore(draftBar, body);
  }

  /* ---------- 保存 / 提交 ---------- */
  function openModal() {
    if (!moduleInfo) return;
    noteEl.value = lastNote;
    modal.hidden = false;
    noteEl.focus();
  }

  function closeModal() {
    modal.hidden = true;
  }

  function buildPayload() {
    return {
      schema: "docs-edit/v1",
      moduleId: moduleInfo.id,
      moduleTitle: moduleInfo.title,
      file: moduleInfo.file,
      savedAt: new Date().toISOString(),
      note: lastNote,
      html: cleanHtml().trim() + "\n"
    };
  }

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
  }

  function download() {
    lastNote = noteEl.value.trim();
    saveDraft();
    var data = buildPayload();
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "docs-edit-" + moduleInfo.id + "-" + stamp() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    closeModal();
    updateState();
    toast("已下载提交文件，发送给开发即可应用");
  }

  function copyHtml() {
    lastNote = noteEl.value.trim();
    saveDraft();
    var html = buildPayload().html;
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = html;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      if (ok) toast("修改后的 HTML 已复制"); else toast("复制失败，请改用下载");
      closeModal();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(html).then(function () {
        toast("修改后的 HTML 已复制");
        closeModal();
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  function toast(msg) {
    var t = document.createElement("div");
    t.className = "doc-toast";
    t.textContent = msg;
    pane.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("show"); });
    setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 250);
    }, 2400);
  }

  /* ---------- 模块渲染 ---------- */
  function renderModule(mod) {
    moduleInfo = mod;
    document.title = mod.title + " · 需求文档";
    titleEl.textContent = mod.title + " 需求文档";
    subEl.textContent = "流程图 / 字段说明 / 状态机 / 关键逻辑";
    pagesEl.innerHTML = "";
    (mod.pages || []).forEach(function (p) {
      var a = document.createElement("a");
      a.href = "/docs/?doc=" + mod.id + "&p=" + p.slug;
      a.setAttribute("data-slug", p.slug);
      a.textContent = p.title;
      a.addEventListener("click", function (e) {
        e.preventDefault();
        go(p.slug);
      });
      pagesEl.appendChild(a);
    });

    setEditing(false);
    draftKey = DRAFT_PREFIX + mod.id;
    body.innerHTML = '<p style="color:#8a90a8">加载中...</p>';
    fetch("/docs/" + mod.file)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        var p = qs().get("p") || mod.defaultSlug;
        if (mod.pages.some(function (x) { return x.slug === p; })) currentSlug = p;
        else currentSlug = mod.defaultSlug;
        highlight();

        setContent(html, false);
        baselineHtml = cleanHtml();      /* 以浏览器解析后的结构为基准，用于草稿比对与还原 */

        var draft = readDraft();
        if (draft && draft.html && draft.html !== baselineHtml) {
          lastNote = draft.note || "";
          showDraftBar(draft);
        }

        frameReady = false;
        frame.src = "/?p=" + encodeURIComponent(currentSlug);
        outerSync(currentSlug);
      })
      .catch(function (err) {
        body.innerHTML = '<p style="color:#b5393f">文档加载失败（' + err.message + '）</p>';
      });
  }

  /* ---------- 侧栏折叠 ---------- */
  function initPane() {
    var collapsed = false;
    try { collapsed = localStorage.getItem(COLLAPSE_KEY) === "1"; } catch (e) {}
    if (window.innerWidth < 1180) collapsed = true;
    pane.classList.toggle("collapsed", collapsed);
    setToggleGlyph();

    function setToggleGlyph() {
      var btn = document.getElementById("docToggle");
      btn.innerHTML = pane.classList.contains("collapsed") ? "&lsaquo;" : "&rsaquo;";
    }

    function toggle() {
      pane.classList.toggle("collapsed");
      try { localStorage.setItem(COLLAPSE_KEY, pane.classList.contains("collapsed") ? "1" : "0"); } catch (e) {}
      setToggleGlyph();
    }

    document.getElementById("docToggle").addEventListener("click", toggle);
    document.getElementById("docRail").addEventListener("click", toggle);
  }

  function initFrameSync() {
    frame.addEventListener("load", function () {
      frameReady = true;
    });

    /* 原型内部（左侧菜单 / 页面内跳转）切换页面时，文档高亮与地址栏跟着走；
       若刚由文档触发跳转，则优先保证目标页，避免上一次页面加载晚到把路由顶回去 */
    setInterval(function () {
      if (!frameReady) return;
      try {
        var p = frame.contentWindow.location.search;
        var slug = new URLSearchParams(p).get("p") || "";
        if (!slug || slug === currentSlug) return;

        if (Date.now() < pendingUntil && reassertCount < 3) {
          reassertCount++;
          go(currentSlug, { silent: true });
          return;
        }
        currentSlug = slug;
        highlight();
        outerSync(slug);
      } catch (e) {}
    }, 800);
  }

  function init() {
    initPane();
    initEdit();
    initFrameSync();
    fetch("/docs/index.json")
      .then(function (r) { return r.json(); })
      .then(function (data) {
        docsIndex = data;
        var want = qs().get("doc");
        var mod = (data.modules || []).filter(function (m) { return m.id === want; })[0] || data.modules[0];
        if (!mod) throw new Error("文档目录为空");
        renderModule(mod);
      })
      .catch(function (err) {
        body.innerHTML = '<p style="color:#b5393f">目录加载失败（' + err.message + '）</p>';
      });
  }

  init();
})();
