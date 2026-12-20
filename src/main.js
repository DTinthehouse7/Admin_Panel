import "./styles/tokens.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/todo.css";

import { pageTitle } from "./core/model.js";
import { state, loadOpen } from "./core/state.js";
import { readRoute, writeRoute } from "./core/router.js";
import { initMenu, buildMenu, applyActive, updateCrumb } from "./ui/menu-view.js";
import { initHome, buildHome } from "./ui/home-view.js";
import { initFrame, setPage, hideFrame, fit, startLoading } from "./ui/frame-view.js";
import { initTodo } from "./ui/todo-view.js";

const $ = (id) => document.getElementById(id);

const els = {
  sidebar: $("sidebar"),
  menu: $("menu"),
  crumb: $("crumb"),
  frame: $("pageFrame"),
  wrap: $("frameWrap"),
  home: $("homePanel"),
  loader: $("loader"),
  content: $("content"),
  sizer: $("frameSizer")
};

function navigate(slug) {
  state.slug = slug || "";
  writeRoute(state.slug);
  render();
}

function render() {
  updateCrumb();
  applyActive();

  if (!state.slug) {
    hideFrame();
    els.home.classList.add("show");
    document.title = "管理后台原型 · 首页";
    return;
  }

  els.home.classList.remove("show");
  startLoading();
  setPage(state.slug);
  document.title = pageTitle(state.slug) + " · 管理后台原型";
  fit();
}

/* iframe 内页面跳转（Axure 内部链接）后，同步外壳状态 */
function syncFromFrame(slug) {
  state.slug = slug;
  writeRoute(slug, { replace: true, preserveProductCode: slug === "product-archive-proto" });
  updateCrumb();
  applyActive();
  document.title = pageTitle(slug) + " · 管理后台原型";
}

function init() {
  loadOpen();

  initMenu({ elMenu: els.menu, elCrumb: els.crumb, navigate });
  initHome({ elHome: els.home, navigate });
  initFrame({
    elFrame: els.frame,
    elWrap: els.wrap,
    elContent: els.content,
    elSizer: els.sizer,
    elLoader: els.loader,
    onNavigate: syncFromFrame,
    navigateShell: navigate
  });

  buildMenu();
  buildHome();
  initTodo({ navigate });

  state.slug = readRoute().slug;

  window.addEventListener("popstate", () => {
    state.slug = readRoute().slug;
    render();
  });
  window.addEventListener("resize", fit);

  $("toggleSidebar").addEventListener("click", () => {
    els.sidebar.classList.toggle("collapsed");
    setTimeout(fit, 220);
  });
  $("goHome").addEventListener("click", () => navigate(""));
  $("logoArea").addEventListener("click", () => navigate(""));
  $("openRaw").addEventListener("click", () => {
    if (state.slug) window.open(import.meta.env.BASE_URL + "pages/" + state.slug + ".html", "_blank");
  });

  render();
}

init();
