<script setup>
import ProModal from "../../components/feedback/ProModal.vue";
import ScheduleTaskTables from "./ScheduleTaskTables.vue";
import { orderQty } from "../../domain/order-metrics.js";

defineProps({
  open: Boolean,
  order: { type: Object, default: null },
  workshopData: { type: Object, default: null }
});
const emit = defineEmits(["close"]);
</script>

<template>
  <ProModal :open="open" title="已排任务" width="min(1460px, calc(100vw - 100px))" @close="emit('close')">
    <template v-if="order">
      <div class="dlg-sec">订单信息</div>
      <div class="po-task-base">
        <span><i>系统单号</i><b class="po-key-value">{{ order.no }}</b></span>
        <span><i>订单件数</i><b>{{ orderQty(order) }} 件</b></span>
        <span><i>预交货日期</i><b>{{ order.due || "—" }}</b></span>
      </div>
      <ScheduleTaskTables context="modal" :order="order" :workshop-data="workshopData" />
    </template>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">关闭</button>
    </template>
  </ProModal>
</template>
