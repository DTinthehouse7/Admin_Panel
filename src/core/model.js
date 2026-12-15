import rawMenu from "../menu.js";
import manifest from "../generated/pages.json";

function normalize(items, prefix) {
  return items.map((item, i) => {
    const id = prefix + i;
    const node = { ...item, id };
    if (item.children) node.children = normalize(item.children, id + "-");
    return node;
  });
}

export const MENU = normalize(rawMenu, "m");
export const HOME = MENU.find((m) => m.home) || { id: "home", title: "首页" };
export const PAGES = manifest.pages || [];

export function each(arr, fn) {
  for (let i = 0; i < arr.length; i++) fn(arr[i], i);
}

export function walk(items, parents, fn) {
  each(items, (it) => {
    fn(it, parents);
    if (it.children) walk(it.children, parents.concat([it]), fn);
  });
}

export function findById(id) {
  let found = null;
  walk(MENU, [], (it) => { if (it.id === id) found = it; });
  return found;
}

export function findBySlug(slug) {
  let found = null;
  walk(MENU, [], (it) => {
    if (!found && (it.slug === slug || (it.aliases && it.aliases.indexOf(slug) >= 0))) found = it;
  });
  return found;
}

export function findPath(id) {
  let path = null;
  walk(MENU, [], (it, parents) => { if (it.id === id) path = parents.concat([it]); });
  return path || [];
}

/** 菜单中未列出的页面（自动归入「其他页面」） */
export function unlistedPages() {
  const used = new Set();
  walk(MENU, [], (it) => {
    if (it.slug) used.add(it.slug);
    if (it.aliases) it.aliases.forEach((s) => used.add(s));
  });
  return PAGES.filter((p) => !used.has(p.slug));
}

export function pageTitle(slug) {
  const item = findBySlug(slug);
  if (item) return item.title;
  const hit = PAGES.find((p) => p.slug === slug);
  return hit ? hit.title : slug;
}
