<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import ProductionCard from "./ProductionCard.vue";
import ProductionDetail from "./ProductionDetail.vue";
import AuditModal from "./AuditModal.vue";
import ProductionSheetModal from "./ProductionSheetModal.vue";
import ReturnHandleModal from "./ReturnHandleModal.vue";
import DocDrawer from "../../components/feedback/DocDrawer.vue";
import productionOrderDoc from "./production-order-doc.json";
import { filterProductionOrders, readLocal } from "../../domain/schedule-tasks.js";
import { useOrderRepository } from "../../storage/order-repository.js";

const repo = useOrderRepository();
const orders = ref(repo.orders());
const activeNo = ref(orders.value[0]?.no || null);
const keyword = ref("");
const auditFilter = ref("");
const applied = ref({ keyword: "", audit: "" });
const checked = ref(new Set());
const workshopData = ref(readLocal("ws_sched_v1"));
const detailRef = ref(null);
const auditKind = ref(null);
const sheetOpen = ref(false);
const returnOpen = ref(false);
const docOpen = ref(false);
const toastText = ref("");
let toastTimer;

const filteredOrders = computed(() => filterProductionOrders(orders.value, applied.value));
const activeOrder = computed(() => orders.value.find((order) => order.no === activeNo.value) || filteredOrders.value[0] || null);
const allChecked = computed(() => filteredOrders.value.length > 0 && filteredOrders.value.every((order) => checked.value.has(order.no)));

function toast(message) {
  toastText.value = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastText.value = ""; }, 1800);
}

function refresh(preferredNo) {
  orders.value = repo.orders();
  workshopData.value = readLocal("ws_sched_v1");
  if (preferredNo) activeNo.value = preferredNo;
  if (!orders.value.some((order) => order.no === activeNo.value)) {
    activeNo.value = filteredOrders.value[0]?.no || null;
  }
}

function search() {
  applied.value = { keyword: keyword.value, audit: auditFilter.value };
  const first = filterProductionOrders(orders.value, applied.value)[0];
  if (first) activeNo.value = first.no;
}

function reset() {
  keyword.value = "";
  auditFilter.value = "";
  search();
}

function selectOrder(no) {
  activeNo.value = no;
}

function toggleAll(event) {
  const next = new Set(checked.value);
  filteredOrders.value.forEach((order) => {
    if (event.target.checked) next.add(order.no);
    else next.delete(order.no);
  });
  checked.value = next;
}

function toggleOne(no) {
  const next = new Set(checked.value);
  if (next.has(no)) next.delete(no);
  else next.add(no);
  checked.value = next;
}

function openTasks(no) {
  activeNo.value = no;
  nextTick(() => { detailRef.value?.setTab("dispatch"); });
}

function confirmAudit({ pass, opinion }) {
  if (!activeOrder.value) return toast("请先在左侧选择订单");
  const kind = auditKind.value;
  const action = kind === "cancelAudit" ? "cancelAudit" : "audit";
  const result = repo.transition(action, activeOrder.value.no, { pass, opinion });
  if (!result.ok) return toast(result.message);
  auditKind.value = null;
  refresh(activeOrder.value.no);
  toast(kind === "cancelAudit" ? "已取消审核，订单变为不通过" : `审核${pass ? "通过" : "不通过"}完成`);
}

function updateSheetRow(item) {
  if (!activeOrder.value) return;
  repo.transition("updateProductionSheet", activeOrder.value.no, { item });
  refresh(activeOrder.value.no);
}

function submitReturnHandle(payload) {
  if (!activeOrder.value) return;
  const no = activeOrder.value.no;
  const result = repo.transition("processReturn", no, payload);
  if (!result.ok) return toast(result.message);
  returnOpen.value = false;
  refresh(no);
  toast(result.message);
}

function onStorage(event) {
  if (event.key === "ws_sched_v1") workshopData.value = readLocal("ws_sched_v1");
  if (event.key === "mes_proto_v1") refresh(activeNo.value);
}

let unsubscribe = () => {};
onMounted(() => {
  unsubscribe = repo.subscribe(() => refresh(activeNo.value));
  window.addEventListener("storage", onStorage);
});
onBeforeUnmount(() => {
  unsubscribe();
  window.removeEventListener("storage", onStorage);
  window.clearTimeout(toastTimer);
});
</script>

<template>
  <div class="page po-page">
    <div class="card po-filter-card">
      <div class="filters">
        <label class="field"><span>生产订单号</span><input v-model="keyword" placeholder="请输入生产订单号" @keyup.enter="search"></label>
        <label class="field">
          <span>审核状态</span>
          <select v-model="auditFilter">
            <option value="">全部状态</option>
            <option value="待审核">待审核</option>
            <option value="已审核">已审核</option>
            <option value="不通过">不通过</option>
          </select>
        </label>
        <label class="field po-date-field">
          <span>发单日期</span>
          <input placeholder="请选择开始时间">
          <span class="muted">-</span>
          <input placeholder="请选择结束时间">
        </label>
        <button type="button" class="btn primary" @click="search">搜索</button>
        <button type="button" class="btn" @click="reset">重置</button>
        <span class="grow" />
        <button type="button" class="btn" @click="toast('批量审核')">批量审核</button>
        <button type="button" class="btn" @click="toast('导出')">导出</button>
        <button type="button" class="btn" @click="docOpen = true">说明文档</button>
      </div>
    </div>

    <div class="po-workspace">
      <aside class="card po-list-panel">
        <div class="po-list-tools">
          <label><input type="checkbox" :checked="allChecked" @change="toggleAll">全选</label>
          <span>共{{ filteredOrders.length }}条数据</span>
          <span class="link" @click="checked = new Set()">清空选项</span>
        </div>
        <div class="po-card-list">
          <ProductionCard v-for="order in filteredOrders" :key="order.no" :order="order"
                          :selected="activeOrder?.no === order.no" :checked="checked.has(order.no)"
                          :workshop-data="workshopData"
                          @select="selectOrder" @tasks="openTasks" @toggle-check="toggleOne" />
          <div v-if="!filteredOrders.length" class="po-hint">暂无符合条件的生产订单</div>
        </div>
      </aside>

      <section class="card po-detail-panel" id="poDetail">
        <ProductionDetail v-if="activeOrder" ref="detailRef" :order="activeOrder" :workshop-data="workshopData"
                          @audit="auditKind = 'audit'" @cancel-audit="auditKind = 'cancelAudit'"
                          @production-sheet="sheetOpen = true"
                          @return-handle="returnOpen = true" />
        <div v-else class="empty">客户订单审核通过后，会在这里生成待派单记录</div>
      </section>
    </div>

    <AuditModal :open="auditKind !== null" :kind="auditKind || 'audit'"
                @close="auditKind = null" @confirm="confirmAudit" />
    <ProductionSheetModal :open="sheetOpen" :order="activeOrder" :workshop-data="workshopData"
                          @close="sheetOpen = false" @update-row="updateSheetRow" @toast="toast" />
    <ReturnHandleModal :open="returnOpen" :order="activeOrder" :workshop-data="workshopData"
                       @close="returnOpen = false" @submit="submitReturnHandle" @toast="toast" />
    <DocDrawer :open="docOpen" :doc="productionOrderDoc" @close="docOpen = false" />
    <div class="po-toast" :class="{ show: !!toastText }">{{ toastText }}</div>
  </div>
</template>
