<script setup>
import { computed } from "vue";
import { productionMetrics, uniqueSpecCount, overdueDays } from "../../domain/order-metrics.js";
import { scheduleTasksOf } from "../../domain/schedule-tasks.js";

const props = defineProps({
  order: { type: Object, required: true },
  selected: Boolean,
  checked: Boolean,
  workshopData: { type: Object, default: null }
});
const emit = defineEmits(["select", "tasks", "toggle-check"]);

const tasks = computed(() => scheduleTasksOf(props.order, props.workshopData));
const metrics = computed(() => productionMetrics(props.order, tasks.value));
const production = computed(() => props.order.production?.status === "已派发" ? props.order.production : null);
const paused = computed(() => (props.order.rows || []).some((row) => row.paused));
const completed = computed(() => metrics.value.scheduled > 0 && metrics.value.finished >= metrics.value.scheduled);
const state = computed(() => paused.value ? "暂停生产" : completed.value ? "已完成" : production.value ? "生产中" : "待派发");
const tone = computed(() => paused.value ? "orange" : state.value === "已完成" ? "green" : production.value ? "blue" : "orange");
const route = computed(() => production.value
  ? production.value.route === "workshop" ? "内部生产 · 车间排产" : "委外生产 · 工序派发"
  : "尚未派发");
const risks = computed(() => {
  const list = [];
  const overdue = overdueDays(props.order.due, state.value === "已完成");
  if (overdue > 0) list.push(`逾期 ${overdue} 天`);
  if (paused.value) list.push("暂停生产");
  if (!production.value) list.push(`待派发 ${metrics.value.total} 件`);
  return list;
});
</script>

<template>
  <div class="po-sync po-order-card" :class="{ on: selected }" :data-no="order.no" @click="emit('select', order.no)">
    <input type="checkbox" class="ck" :checked="checked" @click.stop @change="emit('toggle-check', order.no)">
    <div class="pd-card-head">
      <div class="pd-code-line">
        <span class="pd-label">系统单号: </span>
        <span class="pd-code po-orderno" :title="order.no">{{ order.no }}</span>
      </div>
      <span class="pd-status" :class="`pd-status-${tone}`">{{ state }}</span>
    </div>

    <div class="po-route-line">
      <span class="pd-label">派发去向: </span><b class="pd-value">{{ route }}</b>
      <span v-if="production?.process" class="po-proc">
        <span class="pd-label">当前工序: </span><b class="pd-value">{{ production.process }}</b>
      </span>
    </div>

    <div class="po-task-line">
      <span class="pd-label">排产任务: </span>
      <a v-if="tasks.length" href="javascript:;" class="po-task-link" title="查看排产任务明细"
         @click.stop="emit('tasks', order.no)">{{ tasks.length }} 个</a>
      <b v-else class="pd-value po-task-empty">0 个</b>
    </div>

    <div class="pd-task-panel" :class="`pd-task-${tone}`">
      <div class="pd-task-numbers">
        <div class="pd-task-number"><span>订单量</span><b>{{ metrics.total }}</b></div>
        <div class="pd-task-number"><span>待排量</span><b>{{ metrics.pending }}</b></div>
        <div class="pd-task-number pd-task-received"><span>排产量</span><b>{{ metrics.scheduled }}</b></div>
        <div class="pd-task-number pd-task-received"><span>成品量</span><b>{{ metrics.finished }}</b></div>
      </div>
      <div class="pd-task-progress-row">
        <span class="pd-task-state">{{ state }}</span>
        <div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"
             :aria-valuenow="metrics.rate" :aria-label="`${state}，完成率`">
          <i :style="{ width: `${metrics.rate}%` }" />
        </div>
      </div>
    </div>

    <div class="pd-info-grid pd-meta-grid">
      <div class="pd-field"><span class="pd-label">规格数: </span><b class="pd-value">{{ uniqueSpecCount(order) }} 个</b></div>
      <div class="pd-field"><span class="pd-label">派发人: </span><b class="pd-value">{{ production?.dispatcher || order.person || "—" }}</b></div>
      <div class="pd-field"><span class="pd-label">预交时间: </span><b class="pd-value">{{ order.due || "—" }}</b></div>
    </div>

    <div v-if="risks.length" class="po-risk">
      <span v-for="risk in risks" :key="risk" class="po-risk-tag">{{ risk }}</span>
    </div>
  </div>
</template>
