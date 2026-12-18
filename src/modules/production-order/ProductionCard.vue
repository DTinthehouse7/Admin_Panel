<script setup>
import { computed } from "vue";
import { productionMetrics, overdueDays } from "../../domain/order-metrics.js";
import { scheduleTasksOf, productionPartner, productionDueLabel } from "../../domain/schedule-tasks.js";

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
const state = computed(() => paused.value ? "暂停生产" : completed.value ? "已完成" : production.value ? "生产中" : "未安排");
const tone = computed(() => paused.value ? "orange" : state.value === "已完成" ? "cyan" : production.value ? "blue" : "orange");
const dispatchTarget = computed(() => productionPartner(tasks.value));
const dueLabel = computed(() => productionDueLabel(props.order, tasks.value));
const overdueTag = computed(() => {
  const overdue = overdueDays(props.order.due, state.value === "已完成");
  return overdue > 0 ? `逾期 ${overdue} 天` : "";
});
const risks = computed(() => {
  const list = [];
  if (paused.value) list.push("暂停生产");
  return list;
});
</script>

<template>
  <div class="po-sync po-order-card" :class="{ on: selected }" :data-no="order.no" @click="emit('select', order.no)">
    <input type="checkbox" class="ck" :checked="checked" @click.stop @change="emit('toggle-check', order.no)">
    <div class="pd-card-head">
      <div class="pd-code-line">
        <span class="pd-label">生产订单号: </span>
        <span class="pd-code po-orderno" :title="order.no">{{ order.no }}</span>
      </div>
      <span class="pd-status" :class="`pd-status-${tone}`">{{ state }}</span>
    </div>

    <div class="po-task-line">
      <span class="pd-label">已排任务: </span>
      <a v-if="tasks.length" href="javascript:;" class="po-task-link" title="查看已排任务明细"
         @click.stop="emit('tasks', order.no)">{{ tasks.length }} 个</a>
      <b v-else class="pd-value po-task-empty">0 个</b>
      <span class="pd-field"><span class="pd-label">加工单位: </span><b class="pd-value">{{ dispatchTarget }}</b></span>
    </div>

    <div class="pd-task-panel" :class="`pd-task-${tone}`">
      <div class="pd-task-numbers">
        <div class="pd-task-number"><span>订单件数</span><b>{{ metrics.total }}</b></div>
        <div class="pd-task-number"><span>未安排</span><b>{{ metrics.pending }}</b></div>
        <div class="pd-task-number"><span>已安排</span><b>{{ metrics.scheduled }}</b></div>
        <div class="pd-task-number"><span>成品量</span><b>{{ metrics.finished }}</b></div>
      </div>
      <div class="pd-task-progress-row">
        <span class="pd-task-state">{{ state }}</span>
        <div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"
             :aria-valuenow="metrics.rate" :aria-label="`${state}，完成率`">
          <i :style="{ width: `${metrics.rate}%` }" />
        </div>
      </div>
    </div>

    <div class="pd-info-grid pd-meta-grid po-due-line">
      <div class="pd-field"><span class="pd-label">预交日期: </span><b class="pd-value">{{ dueLabel }}</b></div>
      <span v-if="overdueTag" class="po-risk-tag">{{ overdueTag }}</span>
    </div>

    <div v-if="risks.length" class="po-risk">
      <span v-for="risk in risks" :key="risk" class="po-risk-tag">{{ risk }}</span>
    </div>
  </div>
</template>
