export function readRoute() {
  const q = new URLSearchParams(location.search);
  return { slug: q.get("p") || "" };
}

export function writeRoute(slug, { replace = false, preserveProductCode = false } = {}) {
  const q = new URLSearchParams(location.search);
  if (slug) q.set("p", slug); else q.delete("p");
  if (!preserveProductCode) q.delete("productCode");
  const qs = q.toString();
  const url = location.pathname + (qs ? "?" + qs : "");
  const method = replace ? "replaceState" : "pushState";
  try { history[method]({ slug }, "", url); } catch (e) {}
}

export function pageUrl(slug) {
  const base = import.meta.env.BASE_URL || "/";
  let url = base + "pages/" + slug + ".html";
  // 从工序派发等页面带产品编码打开产品档案时，把定位参数传给 iframe
  if (slug === "product-archive-proto") {
    const code = new URLSearchParams(location.search).get("productCode");
    if (code) url += "?code=" + encodeURIComponent(code);
  }
  return url;
}
