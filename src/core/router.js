export function readRoute() {
  const q = new URLSearchParams(location.search);
  return { slug: q.get("p") || "" };
}

export function writeRoute(slug, { replace = false, preserveProductCode = false } = {}) {
  const q = new URLSearchParams(location.search);
  if (slug) q.set("p", slug); else q.delete("p");
  if (!preserveProductCode) {
    q.delete("productCode");
    q.delete("scheduleNo");
    q.delete("dispatchNo");
  }
  const qs = q.toString();
  const url = location.pathname + (qs ? "?" + qs : "");
  const method = replace ? "replaceState" : "pushState";
  try { history[method]({ slug }, "", url); } catch (e) {}
}

/** 产品档案地址：在 iframe 外壳中保留外壳路由，并清理上一条业务记录的定位参数。 */
export function productUrl(code, windowRef = globalThis.window) {
  if (!code || code === "-" || code === "—") return "";
  const locationLike = windowRef?.location;
  try {
    const parent = windowRef?.parent;
    if (parent && parent !== windowRef && parent.location) {
      const url = new URL(parent.location.href);
      url.searchParams.set("p", "product-archive-proto");
      url.searchParams.delete("scheduleNo");
      url.searchParams.delete("dispatchNo");
      url.searchParams.set("productCode", code);
      return url.pathname + url.search + url.hash;
    }
  } catch (error) { /* 跨域时退回当前文档路径 */ }
  const base = String(locationLike?.pathname || "/").replace(/\/pages\/[^/]*$/, "/");
  return base + "?p=product-archive-proto&productCode=" + encodeURIComponent(code);
}

export function pageUrl(slug) {
  const base = import.meta.env.BASE_URL || "/";
  let url = base + "pages/" + slug + ".html";
  const q = new URLSearchParams(location.search);
  // 从工序派发等页面带产品编码打开产品档案时，把定位参数传给 iframe
  if (slug === "product-archive-proto") {
    const code = q.get("productCode");
    if (code) url += "?code=" + encodeURIComponent(code);
  }
  // 从生产订单安排单号跳转时，把定位单号传给车间排产 / 工序派发页面
  if (slug === "workshop-schedule-list") {
    const no = q.get("scheduleNo") || q.get("no");
    if (no) url += "?no=" + encodeURIComponent(no);
  } else if (slug === "sys-process") {
    const no = q.get("dispatchNo") || q.get("no");
    if (no) url += "?dispatchNo=" + encodeURIComponent(no);
  }
  return url;
}
