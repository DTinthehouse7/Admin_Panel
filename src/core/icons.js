/* 一级菜单图标：线性图标（24x24），颜色跟随文字。新增菜单可在 menu.js 的 icon 字段引用这里的键名。 */
export const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.6V21h13V9.6"/><path d="M10 21v-6h4v6"/>',
  coins: '<ellipse cx="12" cy="6.6" rx="7" ry="2.8"/><path d="M5 6.6v10.8c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8V6.6"/><path d="M5 12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8"/>',
  box: '<path d="M12 2.8 3.4 7.2v9.6L12 21.2l8.6-4.4V7.2z"/><path d="M3.4 7.2 12 11.6l8.6-4.4"/><path d="M12 11.6v9.6"/>',
  file: '<path d="M14 3H6.6A1.6 1.6 0 0 0 5 4.6v14.8A1.6 1.6 0 0 0 6.6 21h10.8a1.6 1.6 0 0 0 1.6-1.6V8z"/><path d="M14 3v5h5"/><path d="M8.4 13h7.2M8.4 17h4.8"/>',
  grid: '<rect x="3.4" y="4.4" width="17.2" height="15.2" rx="1.6"/><path d="M3.4 9.4h17.2M9.2 9.4v10.2"/>',
  folder: '<path d="M3 7a1.6 1.6 0 0 1 1.6-1.6h4.2l1.8 2.3h8.8A1.6 1.6 0 0 1 21 9.3v9.1a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 18.4z"/>',
  clipboard: '<rect x="5" y="4.4" width="14" height="16.2" rx="2"/><path d="M9 4.4V3.2h6v1.2"/><path d="M8.6 10h6.8M8.6 13.8h6.8M8.6 17.6h4"/>',
  flow: '<rect x="3" y="3.2" width="6.2" height="5" rx="1"/><rect x="14.8" y="15.8" width="6.2" height="5" rx="1"/><rect x="3" y="15.8" width="6.2" height="5" rx="1"/><path d="M6.1 8.2v7.6"/><path d="M9.2 5.7h5.4a2 2 0 0 1 2 2v8.1"/>',
  card: '<rect x="2.8" y="5.4" width="18.4" height="13.2" rx="2"/><path d="M2.8 9.6h18.4"/><path d="M6.4 14.6h3.4"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M7.2 15.8l4.3-4.8 3.3 3 5-6.6"/>',
  chartbar: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7.2" y="11.5" width="3" height="5.2" rx=".6"/><rect x="12.2" y="8.5" width="3" height="8.2" rx=".6"/><rect x="17.2" y="5.5" width="3" height="11.2" rx=".6"/>',
  globe: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2"/><path d="M12 3.4c2.4 2.4 3.7 5.4 3.7 8.6s-1.3 6.2-3.7 8.6c-2.4-2.4-3.7-5.4-3.7-8.6S9.6 5.8 12 3.4z"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M19.2 14.6a1.6 1.6 0 0 0 .3 1.75l.06.06a1.9 1.9 0 1 1-2.7 2.7l-.06-.06a1.6 1.6 0 0 0-1.75-.3 1.6 1.6 0 0 0-.96 1.46v.17a1.9 1.9 0 1 1-3.8 0v-.09a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.75.3l-.06.06a1.9 1.9 0 1 1-2.7-2.7l.06-.06a1.6 1.6 0 0 0 .3-1.75 1.6 1.6 0 0 0-1.46-.96h-.17a1.9 1.9 0 1 1 0-3.8h.09a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.3-1.75l-.06-.06a1.9 1.9 0 1 1 2.7-2.7l.06.06a1.6 1.6 0 0 0 1.75.3h.08a1.6 1.6 0 0 0 .96-1.46v-.17a1.9 1.9 0 1 1 3.8 0v.09a1.6 1.6 0 0 0 .96 1.46 1.6 1.6 0 0 0 1.75-.3l.06-.06a1.9 1.9 0 1 1 2.7 2.7l-.06.06a1.6 1.6 0 0 0-.3 1.75v.08a1.6 1.6 0 0 0 1.46.96h.17a1.9 1.9 0 1 1 0 3.8h-.09a1.6 1.6 0 0 0-1.46.96z"/>',
  activity: '<path d="M2.8 12h3.6l2.5-7 4 14 2.5-7h5.8"/>',
  activity2: '<path d="M2.8 9.5h3.4l2.3-5.5 3.6 11 2.3-5.5h6.8"/><path d="M2.8 15h3.4l2.3 4 3.6-7 2.3 3h6.8"/>',
  calendar: '<rect x="3.4" y="5" width="17.2" height="15.4" rx="2"/><path d="M3.4 10h17.2M8 3.2V6.6M16 3.2V6.6"/><path d="M7.6 14h3M13 14h3.4M7.6 17.4h3"/>',
  "clipboard-check": '<rect x="5" y="4.4" width="14" height="16.2" rx="2"/><path d="M9 4.4V3.2h6v1.2"/><path d="M8.8 12.8l2.2 2.2 4.2-4.4"/>',
  pie: '<path d="M12 3.4a8.6 8.6 0 1 0 8.6 8.6H12z"/><path d="M14.8 2.1a8.6 8.6 0 0 1 7.1 7.1h-7.1z"/>',
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.2 1.9"/>',
  database: '<ellipse cx="12" cy="5.8" rx="7.4" ry="2.8"/><path d="M4.6 5.8v12.4c0 1.55 3.3 2.8 7.4 2.8s7.4-1.25 7.4-2.8V5.8"/><path d="M4.6 12c0 1.55 3.3 2.8 7.4 2.8s7.4-1.25 7.4-2.8"/>',
  dots: '<circle cx="5.6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.4" cy="12" r="1.3"/>'
};

export function iconSvg(name) {
  const p = ICON_PATHS[name];
  if (!p) return "";
  return '<span class="mi-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + "</svg></span>";
}
