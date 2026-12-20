/* 系统截图页重写后的页签切换 */
(function () {
  document.addEventListener("click", function (e) {
    var tab = e.target.closest(".tab[data-pane]");
    if (!tab) return;
    var bar = tab.parentNode;
    Array.prototype.forEach.call(bar.querySelectorAll(".tab"), function (t) {
      t.classList.toggle("on", t === tab);
    });
    var name = tab.getAttribute("data-pane");
    Array.prototype.forEach.call(document.querySelectorAll(".pane"), function (p) {
      p.classList.toggle("on", p.getAttribute("data-pane") === name);
    });
  });
})();
