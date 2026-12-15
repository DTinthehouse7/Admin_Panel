import { MENU, PAGES, unlistedPages } from "../core/model.js";
import { esc } from "../core/html.js";

let elHome;
let navigateFn = () => {};

export function initHome(opts) {
  elHome = opts.elHome;
  navigateFn = opts.navigate;
}

export function buildHome() {
  const others = unlistedPages();
  const total = PAGES.length;

  let html = '<div class="home-head">' +
    "<h1>安盛华集团 · 管理后台原型</h1>" +
    "<p>共 " + total + " 个可预览页面。点击下方模块中的页面名称即可打开，左侧菜单与「菜单预览」保持一致。</p>" +
    '</div><div class="home-grid">';

  for (const m of MENU) {
    if (m.home) continue;
    const pages = [];
    if (m.slug) pages.push({ title: m.title, slug: m.slug });
    if (m.children) {
      for (const c of m.children) if (c.slug) pages.push({ title: c.title, slug: c.slug });
    }
    html += '<div class="home-card"><h3>' + esc(m.title) +
      ' <span class="count">' + (pages.length ? pages.length + " 个页面" : "暂未制作") + "</span></h3>";
    html += '<div class="chips">';
    if (pages.length) {
      for (const p of pages) {
        html += '<span class="chip done" data-slug="' + esc(p.slug) + '"><i class="dot"></i>' + esc(p.title) + "</span>";
      }
    } else if (m.children) {
      for (const c of m.children) html += '<span class="chip muted">' + esc(c.title) + "</span>";
    } else {
      html += '<span class="chip muted">' + esc(m.title) + "</span>";
    }
    html += "</div></div>";
  }

  // 菜单里没有的页面，自动集中到「其他页面」，保证不丢页面
  if (others.length) {
    html += '<div class="home-card"><h3>其他页面 <span class="count">' + others.length + " 个页面</span></h3>" +
      '<div class="chips">';
    for (const p of others) {
      html += '<span class="chip done" data-slug="' + esc(p.slug) + '"><i class="dot"></i>' + esc(p.title) + "</span>";
    }
    html += "</div></div>";
  }

  html += "</div>";
  elHome.innerHTML = html;

  elHome.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip[data-slug]");
    if (!chip) return;
    navigateFn(chip.getAttribute("data-slug"));
  });
}
