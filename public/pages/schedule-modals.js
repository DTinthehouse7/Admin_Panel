/* 车间排产列表：以弹窗方式打开原有页面，页面本身与菜单保持不变。
 * ＋排产(新) → 全屏弹窗加载 新增车间排产（遮住外壳与左侧菜单）；
 * 弹窗内点击「添加排产」→ 非全屏弹窗加载 添加排产（上一级仍可见）。
 * 内嵌页面按内容尺寸整体缩放（contain 适配），浏览器 100% 缩放下完整显示。
 */
(function () {
  "use strict";

  var newBtn = document.querySelector('[data-act="new"]');
  if (!newBtn) return;

  /* 弹窗挂到外壳（顶层）文档，保证全屏时连左侧菜单一起遮住；
   * 直接打开页面（无外壳）时退化为当前文档。 */
  var hostDoc = document;
  try { if (window.parent && window.parent.document) hostDoc = window.parent.document; } catch (e) {}
  if (hostDoc !== document) {
    var css = hostDoc.createElement("link");
    css.rel = "stylesheet";
    css.href = new URL("schedule-modals.css", location.href).href;
    hostDoc.head.appendChild(css);
  }
  var hostWin = hostDoc.defaultView || window;

  /* 全屏弹窗：新增车间排产 */
  var full = hostDoc.createElement("div");
  full.className = "sm-full";
  full.innerHTML =
    '<div class="sm-fit"><iframe src="' + new URL("workshop-schedule-new.html", location.href).href + '" title="新增车间排产"></iframe></div>' +
    '<button type="button" class="sm-full-close">× 关闭</button>';
  hostDoc.body.appendChild(full);
  var fullFrame = full.querySelector("iframe");
  var fullBox = full.querySelector(".sm-fit");

  /* 非全屏弹窗：添加排产 */
  var mask = hostDoc.createElement("div");
  mask.className = "sm-mask";
  mask.innerHTML =
    '<div class="sm-dialog" role="dialog" aria-label="添加排产">' +
      '<div class="sm-dhead"><b>添加排产</b><button type="button" class="sm-sub-close" aria-label="关闭">×</button></div>' +
      '<div class="sm-fit"><iframe src="' + new URL("workshop-schedule-add.html", location.href).href + '" title="添加排产"></iframe></div>' +
    '</div>';
  hostDoc.body.appendChild(mask);
  var subFrame = mask.querySelector("iframe");
  var subBox = mask.querySelector(".sm-fit");

  /* ---------- 内容测量与整体缩放（与外壳 frame-view 同一思路） ---------- */
  function measureContent(frame) {
    var doc;
    try { doc = frame.contentDocument; } catch (e) { return null; }
    if (!doc || !doc.documentElement || !doc.body) return null;
    var de = doc.documentElement, bd = doc.body;
    var cw = Math.max(de.scrollWidth || 0, bd.scrollWidth || 0);
    var ch = Math.max(de.scrollHeight || 0, bd.scrollHeight || 0);
    try {
      var nodes = doc.querySelectorAll("#base, #base *");
      var maxR = 0, maxB = 0;
      var limit = Math.min(nodes.length, 6000);
      for (var i = 0; i < limit; i++) {
        var el = nodes[i];
        if (!el.getBoundingClientRect) continue;
        var st = doc.defaultView.getComputedStyle(el);
        if (st.display === "none" || st.visibility === "hidden") continue;
        var r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (r.right > maxR) maxR = r.right;
        if (r.bottom > maxB) maxB = r.bottom;
      }
      if (maxR > 300) cw = Math.min(cw || maxR, Math.ceil(maxR) + 2);
      if (maxB > 300) ch = Math.max(ch, Math.ceil(maxB));
    } catch (e) {}
    return { w: cw || 1920, h: ch || 990 };
  }

  function fitFrame(frame, box) {
    if (!box.clientWidth || !box.clientHeight) return;
    var m = measureContent(frame);
    if (!m) return;
    var w = box.clientWidth, h = box.clientHeight;
    /* contain：宽、高都完整放进容器，只缩小不放大，居中显示 */
    var scale = Math.min(w / m.w, h / m.h);
    if (scale > 1) scale = 1;
    frame.style.width = m.w + "px";
    frame.style.height = m.h + "px";
    frame.style.transform = "scale(" + scale + ")";
    frame.style.left = Math.max(0, (w - m.w * scale) / 2) + "px";
    frame.style.top = Math.max(0, (h - m.h * scale) / 2) + "px";
  }
  function fitAll() {
    if (full.classList.contains("open")) fitFrame(fullFrame, fullBox);
    if (mask.classList.contains("open")) fitFrame(subFrame, subBox);
  }
  [fullFrame, subFrame].forEach(function (frame) {
    frame.addEventListener("load", function () {
      fitAll();
      setTimeout(fitAll, 350);
    });
  });
  hostWin.addEventListener("resize", fitAll);

  function openFull() {
    full.classList.add("open");
    fitFrame(fullFrame, fullBox);
    setTimeout(fitAll, 350);
  }
  function closeFull() { full.classList.remove("open"); mask.classList.remove("open"); }
  function openSub() {
    mask.classList.add("open");
    fitFrame(subFrame, subBox);
    setTimeout(fitAll, 350);
  }
  function closeSub() { mask.classList.remove("open"); }

  newBtn.addEventListener("click", openFull);
  full.querySelector(".sm-full-close").addEventListener("click", closeFull);
  mask.querySelector(".sm-sub-close").addEventListener("click", closeSub);
  mask.addEventListener("click", function (e) { if (e.target === mask) closeSub(); });
  hostDoc.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (mask.classList.contains("open")) closeSub();
    else if (full.classList.contains("open")) closeFull();
  });

  /* 在 iframe 内拦截指定文字的点击，改为关闭/打开弹窗，阻止 Axure 自身跳转 */
  function intercept(frame, rules) {
    function bind() {
      var doc;
      try { doc = frame.contentDocument; } catch (e) { return; }
      if (!doc || doc.__smBound) return;
      doc.__smBound = true;
      doc.addEventListener("click", function (e) {
        var el = e.target;
        for (var depth = 0; el && depth < 6; depth++, el = el.parentElement) {
          var text = (el.textContent || "").trim();
          if (!text || text.length > 30) continue;
          for (var i = 0; i < rules.length; i++) {
            if (text.indexOf(rules[i].text) >= 0) {
              e.preventDefault();
              e.stopPropagation();
              rules[i].run();
              return;
            }
          }
        }
      }, true);
    }
    frame.addEventListener("load", bind);
    bind();
  }

  intercept(fullFrame, [
    { text: "添加排产", run: openSub },
    { text: "关闭", run: closeFull }
  ]);
  intercept(subFrame, [
    { text: "确认排产", run: closeSub },
    { text: "关闭", run: closeSub }
  ]);
})();
