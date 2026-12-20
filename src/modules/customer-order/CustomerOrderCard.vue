<script setup>
import { computed } from "vue";
import {
  customerNoOf,
  sysNoOf,
  customerCardMetrics,
  deliveryTone,
  pendingBizCount,
  bizTypesOf,
  systemOrderHref
} from "../../domain/customer-order.js";

const props = defineProps({
  order: { type: Object, required: true },
  orders: { type: Array, required: true },
  selected: Boolean,
  checked: Boolean
});
const emit = defineEmits(["select", "toggle-check", "audit", "biz-audit", "open-process"]);

const customerNo = computed(() => customerNoOf(props.order));
const sysNo = computed(() => sysNoOf(props.order, props.orders));
const metrics = computed(() => customerCardMetrics(props.order));
const delivery = computed(() => deliveryTone(props.order));
const pending = computed(() => pendingBizCount(props.order));
const bizTypes = computed(() => bizTypesOf(props.order));
const clickableAudit = computed(() => !props.order.archived && ["待审核", "已审核"].includes(props.order.audit));
const statusTone = computed(() => {
  if (props.order.archived) return "gray";
  return window.UiStandard?.tone(props.order.audit) || "gray";
});
const href = computed(() => systemOrderHref(window.location, window.parent !== window ? window.parent.location : null));

function openAudit() {
  if (clickableAudit.value) emit("audit", props.order.audit === "已审核" ? "cancel-audit" : "audit");
}
</script>

<template>
  <div class="card-item co-card" :class="{ on: selected }" @click="emit('select', order.no)">
    <input class="ck" type="checkbox" :checked="checked"
           @click.stop @change.stop="emit('toggle-check', order.no)">
    <div class="pd-card-head">
      <div class="pd-code-line">
        <span class="pd-label">客户订单号: </span>
        <span class="pd-code co-custno" :title="customerNo">{{ customerNo }}</span>
      </div>
      <span class="pd-status" :class="[`pd-status-${statusTone}`, { 'chip-action': clickableAudit }]"
            :title="clickableAudit ? '单击打开审核弹窗' : ''"
            @click.stop="openAudit">{{ order.archived ? "归档" : order.audit }}</span>
    </div>

    <div class="pd-name-line">
      <span class="pd-label">客户名称: </span>
      <b class="pd-value" :title="order.customer">{{ order.customer }}</b>
    </div>
    <div v-if="order.audit !== '待审核'" class="co-no-line">
      <span class="pd-label">生产订单号: </span>
      <a class="co-sysno" :href="href" target="_blank" rel="noopener"
         title="在新页签打开生产订单列表" @click.stop>{{ sysNo }}</a>
    </div>

    <div class="pd-task-panel" :class="`pd-task-${delivery.tone}`">
      <div class="pd-task-numbers">
        <div class="pd-task-number"><span>订单件数</span><b>{{ metrics.total }}</b></div>
        <div class="pd-task-number"><span>未交数</span><b>{{ metrics.totalUnshipped }}</b></div>
        <div class="pd-task-number pd-task-received"><span>已交件数</span><b>{{ metrics.shipped }}</b></div>
        <div class="pd-task-number"><span>交货率</span><b>{{ metrics.rate }}%</b></div>
      </div>
      <div class="pd-task-progress-row">
        <span class="pd-task-state">{{ delivery.delivery }}</span>
        <div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"
             :aria-valuenow="metrics.rate" :aria-label="`${delivery.delivery}，交货率`">
          <i :style="{ width: `${metrics.rate}%` }" />
        </div>
      </div>
    </div>

    <div class="pd-info-grid pd-meta-grid">
      <div class="pd-field"><span class="pd-label">订单日期: </span><b class="pd-value">{{ order.date }}</b></div>
      <div class="pd-field"><span class="pd-label">产品数: </span><b class="pd-value">{{ order.rows.length }} 种</b></div>
      <div class="pd-field"><span class="pd-label">预计交货日期: </span><b class="pd-value">{{ order.due }}</b></div>
      <div v-if="pending > 0" class="pd-field">
        <em class="co-pending" title="单击打开业务审核"
            @click.stop="emit('biz-audit', order.no)">待审核处理 {{ pending }} 条</em>
      </div>
    </div>

    <div v-if="bizTypes.length" class="co-biz-row"
         :title="`共 ${bizTypes.length} 种业务处理：${bizTypes.join('、')}（单击打开处理信息）`"
         @click.stop="emit('open-process', order.no)">
      <span class="co-biz-label">业务处理 {{ bizTypes.length }} 种</span>
      <span v-for="type in bizTypes.slice(0, 3)" :key="type" class="co-biz-tag">{{ type }}</span>
      <span v-if="bizTypes.length > 3" class="co-biz-tag">+{{ bizTypes.length - 3 }}</span>
    </div>
  </div>
</template>
