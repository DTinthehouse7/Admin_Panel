import { MENU, HOME, findById, findBySlug, findPath, pageTitle } from "../core/model.js";
import { iconSvg } from "../core/icons.js";
import { esc } from "../core/html.js";
import { state, saveOpen } from "../core/state.js";

let elMenu, elCrumb;
let navigateFn = () => {};

export function initMenu(opts) {
  elMenu = opts.elMenu;
  elCrumb = opts.elCrumb;
  navigateFn = opts.navigate;
}

export function buildMenu() {
  let html = "";
  for (const it of MENU) {
    if (it.children) {
      html += '<div class="submenu" data-id="' + it.id + '">' +
        '<div class="submenu-title">' + iconSvg(it.icon) + '<span class="mi-text">' + esc(it.title) + '</span><i class="arrow"></i></div>' +
        '<div class="submenu-list">';
      for (const ch of it.children) {
        html += '<div class="menu-item" data-id="' + ch.id + '" data-slug="' + esc(ch.slug || "") + '">' +
          esc(ch.title) + "</div>";
      }
      html += "</div></div>";
    } else {
      html += '<div class="menu-item' + (it.home ? " menu-home" : "") + '" data-id="' + it.id + '" data-slug="' + esc(it.slug || "") + '">' +
        iconSvg(it.icon) + '<span class="mi-text">' + esc(it.title) + "</span></div>";
    }
  }
  elMenu.innerHTML = html;

  // 恢复展开状态
  elMenu.querySelectorAll(".submenu").forEach((s) => {
    if (state.openIds[s.getAttribute("data-id")]) s.classList.add("open");
  });

  elMenu.addEventListener("click", (e) => {
    const title = e.target.closest(".submenu-title");
    if (title) {
      const sub = title.parentNode;
      sub.classList.toggle("open");
      state.openIds[sub.getAttribute("data-id")] = sub.classList.contains("open");
      saveOpen();
      return;
    }
    const item = e.target.closest(".menu-item");
    if (!item) return;
    const slug = item.getAttribute("data-slug");
    if (slug) navigateFn(slug);
    else if (item.classList.contains("menu-home")) navigateFn("");
  });
}

export function applyActive() {
  elMenu.querySelectorAll(".menu-item").forEach((n) => n.classList.remove("active"));
  const item = state.slug ? findBySlug(state.slug) : null;
  const target = item ? elMenu.querySelector('.menu-item[data-id="' + item.id + '"]') : null;
  if (!target) return;

  target.classList.add("active");
  elMenu.querySelectorAll(".submenu").forEach((s) => s.classList.remove("open"));
  let p = target.parentNode;
  while (p && p !== elMenu) {
    if (p.classList && p.classList.contains("submenu")) {
      p.classList.add("open");
      state.openIds[p.getAttribute("data-id")] = true;
    }
    p = p.parentNode;
  }
  saveOpen();
  if (target.scrollIntoView) target.scrollIntoView({ block: "nearest" });
}

export function updateCrumb() {
  if (!state.slug) {
    elCrumb.innerHTML = '<span class="sep">/</span><span class="cur">首页</span>' +
      '<span class="crumb-tip">点击左侧菜单或首页目录进入页面</span>';
    return;
  }
  const item = findBySlug(state.slug);
  const path = item ? findPath(item.id) : [{ title: pageTitle(state.slug) }];
  let html = "<span>首页</span>";
  path.forEach((n, i) => {
    html += '<span class="sep">/</span>';
    html += i === path.length - 1
      ? '<span class="cur">' + esc(n.title) + "</span>"
      : "<span>" + esc(n.title) + "</span>";
  });
  elCrumb.innerHTML = html;
}

export function menuTitle(slug) {
  return pageTitle(slug);
}

export { HOME, findById };
