<script setup>
import { computed } from "vue";
import ProModal from "../../components/feedback/ProModal.vue";
import { scheduleTasksOf, taskSummary } from "../../domain/schedule-tasks.js";
import { orderQty } from "../../domain/order-metrics.js";

const props = defineProps({
  open: Boolean,
  order: { type: Object, default: null },
  workshopData: { type: Object, default: null }
});
const emit = defineEmits(["close"]);

const tasks = computed(() => props.order ? scheduleTasksOf(props.order, props.workshopData) : []);
const summary = computed(() => taskSummary(tasks.value));
</script>

<template>
  <ProModal :open="open" title="排产任务明细" width="min(1080px, calc(100vw - 100px))" @close="emit('close')">
    <template v-if="order">
      <div class="dlg-sec">
        排产任务
        <span class="subacts">
          <span class="muted">共 {{ tasks.length }} 个任务 · 排产 {{ summary.scheduled }} 件 · 已完成 {{ summary.finished }} 件</span>
        </span>
      </div>
      <div class="po-task-base">
        <span><i>系统单号</i><b>{{ order.no }}</b></span>
        <span><i>订单件数</i><b>{{ orderQty(order) }} 件</b></span>
        <span><i>预交货日期</i><b>{{ order.due || "—" }}</b></span>
      </div>
      <div class="twrap">
        <table class="po-task-table">
          <thead>
            <tr>
              <th>排产单号</th><th>排产类型</th><th>加工商名称</th><th>排产数</th>
              <th>已完成数</th><th>排产时间</th><th>预交货时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(task, index) in tasks" :key="task.no || index">
              <td><span v-if="task.no" class="blue">{{ task.no }}</span><template v-else>—</template></td>
              <td>{{ task.type }}</td>
              <td>{{ task.partner }}</td>
              <td>{{ task.qty }}</td>
              <td>{{ task.done }}</td>
              <td>{{ task.time }}</td>
              <td>{{ task.due || "—" }}</td>
            </tr>
            <tr v-if="!tasks.length">
              <td colspan="7" class="muted po-task-empty-cell">暂无排产任务</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">关闭</button>
    </template>
  </ProModal>
</template>
