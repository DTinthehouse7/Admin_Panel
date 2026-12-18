<script setup>
import { computed, onBeforeUnmount, onMounted, ref, toRaw, watch } from "vue";
import CustomerOrderCard from "./CustomerOrderCard.vue";
import CustomerOrderDetail from "./CustomerOrderDetail.vue";
import { normalizeCustomerOrder } from "../../domain/customer-order.js";

const PAGE_SCRIPTS = [
  "/pages/card-detail.js?v=20261217-task12",
  "/pages/customer-order-dialogs.js?v=20261217-task14"
];

function loadOrders() {
  const store = window.ProtoStore;
  if (!store) throw new Error("ProtoStore 未加载");
  store.ensure(window.OrderSeed.seedOrders());
  const list = store.orders();
  if (window.OrderSeed.upgradeCustomerOrders(list)) store.saveOrders(list);
  list.forEach(normalizeCustomerOrder);
  return list;
}

const orders = ref(loadOrders());
const selectedNo = ref(orders.value[0]?.no || null);
const activeTab = ref("basic");
const checked = ref(new Set());
const keyword = ref("");
const productName = ref("");
const dateStart = ref("");
const dateEnd = ref("");
const toastText = ref("");
let toastTimer;
let unsubscribe = () => {};

const selectedIndex = computed(() => orders.value.findIndex((order) => order.no === selectedNo.value));
const selectedOrder = computed(() => orders.value[selectedIndex.value] || null);
const allChecked = computed(() => orders.value.length > 0 && orders.value.every((order) => checked.value.has(order.no)));

watch(selectedOrder, (order) => {
  window.protoCurrentRecord = order ? toRaw(order) : null;
}, { immediate: true });

function showToast(message) {
  toastText.value = String(message || "");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastText.value = ""; }, 2200);
}

function selectOrder(no) {
  selectedNo.value = no;
  const index = orders.value.findIndex((item) => item.no === no);
  const order = orders.value[index] || null;
  window.protoCurrentRecord = order ? toRaw(order) : null;
  window.protoSetCurrentIndex?.(index);
}

function toggleOne(no) {
  const next = new Set(checked.value);
  if (next.has(no)) next.delete(no);
  else next.add(no);
  checked.value = next;
}

function toggleAll(event) {
  checked.value = event.target.checked ? new Set(orders.value.map((order) => order.no)) : new Set();
}

function clearSelection() {
  checked.value = new Set();
}

function search() {
  showToast("模拟查询：已应用筛选条件（原型演示）");
}

function reset() {
  keyword.value = "";
  productName.value = "";
  dateStart.value = "";
  dateEnd.value = "";
  showToast("模拟重置：已清空查询条件（原型演示）");
}

function pageTab(label) {
  if (label !== "客户订单") showToast(`切换到「${label}」（原型演示）`);
}

function openDialog(id) {
  if (!window.protoOpenDialog) return showToast("弹窗组件尚未加载，请稍后重试");
  window.protoOpenDialog(`dlg-${id}`);
}

function openCardDialog(no, kind) {
  selectOrder(no);
  openDialog(kind);
}

function openBizAudit(no) {
  selectOrder(no);
  activeTab.value = "process";
  openDialog("biz-audit-list");
}

function openProcess(no) {
  selectOrder(no);
  activeTab.value = "process";
}

/* 旧业务处理脚本通过这些方法驱动 Vue；不在本阶段重写其业务规则。 */
function syncOrders(next) {
  orders.value = (next || []).map(normalizeCustomerOrder);
  if (!orders.value.some((order) => order.no === selectedNo.value)) {
    selectedNo.value = orders.value[0]?.no || null;
  }
  checked.value = new Set();
  window.protoCurrentRecord = selectedOrder.value ? toRaw(selectedOrder.value) : null;
}

function refresh(preferredNo) {
  if (preferredNo) selectedNo.value = preferredNo;
  const list = window.ProtoStore.orders();
  list.forEach(normalizeCustomerOrder);
  orders.value = list;
  if (!orders.value.some((order) => order.no === selectedNo.value)) {
    selectedNo.value = orders.value[0]?.no || null;
  }
  window.protoCurrentRecord = selectedOrder.value ? toRaw(selectedOrder.value) : null;
}

function showIndex(index, tab) {
  const order = orders.value[index] || orders.value[0] || null;
  if (order) selectedNo.value = order.no;
  if (tab) activeTab.value = tab;
  window.protoCurrentRecord = order ? toRaw(order) : null;
}

function installBridge() {
  window.protoToast = showToast;
  window.__customerOrderVue = {
    getOrders: () => toRaw(orders.value),
    getSelectedIndex: () => selectedIndex.value,
    getActiveTab: () => activeTab.value,
    setActiveTab: (tab) => { if (tab) activeTab.value = tab; },
    syncOrders,
    refresh,
    showIndex
  };
  window.protoRenderCards = () => refresh();
  window.protoRefreshCurrent = () => refresh();
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`脚本加载失败：${src}`));
    document.body.appendChild(script);
  });
}

onMounted(async () => {
  installBridge();
  unsubscribe = window.ProtoStore.subscribe(() => refresh());
  try {
    for (const src of PAGE_SCRIPTS) await loadScript(src);
  } catch (error) {
    showToast(error.message);
    console.error(error);
  }
});

onBeforeUnmount(() => {
  unsubscribe();
  window.clearTimeout(toastTimer);
  delete window.__customerOrderVue;
});
</script>

<template>
  <div class="co-page">
    <div class="ptabs">
      <div class="ptab on" @click="pageTab('客户订单')">客户订单</div>
      <div class="ptab" @click="pageTab('订单查询')">订单查询</div>
    </div>

    <div class="card toolbar">
      <div class="filters">
        <label class="f"><span>客户订单号</span><input v-model="keyword" placeholder="输入客户订单号" @keyup.enter="search"></label>
        <label class="f"><span>产品名称</span><input v-model="productName" placeholder="输入产品名称" @keyup.enter="search"></label>
        <label class="f">
          <span>订单日期</span>
          <span class="datebox"><input v-model="dateStart" placeholder="请选择开始时间"><button type="button" class="x" @click="dateStart = ''">×</button></span>
          <span class="date-sep">~</span>
          <span class="datebox"><input v-model="dateEnd" placeholder="请选择结束时间"><button type="button" class="x" @click="dateEnd = ''">×</button></span>
        </label>
        <button type="button" class="btn primary" @click="search">搜索</button>
        <button type="button" class="btn" @click="reset">重置</button>
        <span class="grow" />
        <button type="button" class="btn primary" data-dialog="new">＋ 新增</button>
        <button type="button" class="btn" id="btnBatchAuditOrders" data-dialog="audit">批量审核</button>
        <button type="button" class="btn" data-dialog="import">导入</button>
        <button type="button" class="btn" @click="showToast('导出（原型演示）')">导出</button>
      </div>
      <div class="listbar">
        <label class="chk"><input type="checkbox" id="checkAll" :checked="allChecked" @change="toggleAll"><span>全选</span></label>
        <span>共3763条数据</span>
        <span>1/89</span>
        <span class="seltext">已选：<b id="selCount">{{ checked.size }}</b></span>
        <a class="link" id="clearSel" @click="clearSelection">清空选项</a>
      </div>
    </div>

    <div class="main">
      <div class="cards" id="cards">
        <CustomerOrderCard v-for="order in orders" :key="order.no" :order="order" :orders="orders"
                           :selected="selectedNo === order.no" :checked="checked.has(order.no)"
                           @select="selectOrder" @toggle-check="toggleOne"
                           @audit="openCardDialog(order.no, $event)" @biz-audit="openBizAudit"
                           @open-process="openProcess" />
        <div v-if="!orders.length" class="empty">暂无客户订单</div>
      </div>

      <div class="detail card" id="detail">
        <CustomerOrderDetail v-if="selectedOrder" :order="selectedOrder" :orders="orders"
                             :active-tab="activeTab"
                             @update:activeTab="activeTab = $event"
                             @dialog="openDialog" @toast="showToast" />
        <div v-else class="empty" style="padding:60px 20px;text-align:center">暂无数据</div>
      </div>
    </div>

    <div id="__toast" :class="{ show: !!toastText }">{{ toastText }}</div>
  </div>
</template>
