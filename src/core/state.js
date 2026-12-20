export const state = {
  slug: "",
  openIds: {},
  contentW: 0,
  contentH: 0
};

const KEY = "adminMenuOpen";

export function loadOpen() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state.openIds = JSON.parse(raw) || {};
  } catch (e) {
    state.openIds = {};
  }
}

export function saveOpen() {
  try { localStorage.setItem(KEY, JSON.stringify(state.openIds)); } catch (e) {}
}
