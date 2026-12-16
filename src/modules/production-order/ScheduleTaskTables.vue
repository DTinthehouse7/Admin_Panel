<script setup>
import { computed, ref } from "vue";
import ProductImage from "../../components/product/ProductImage.vue";
import { productUrl } from "../../core/router.js";
import TaskMetricModal from "./TaskMetricModal.vue";
import {
  scheduleTasksOf, taskSummary, productionType, productionUnit, taskProducts,
  taskRemaining, taskFinishedGoods,
  taskScheduledQty, taskAdjustedQty, taskReplenishPending, taskCancelledQty,
  taskPendingDelivery, taskReturnedQty, taskReplenishRequired, taskReplenishedQty,
  taskReplenishUnreplenished
} from "../../domain/schedule-tasks.js";

const props = defineProps({
  order: { type: Object, default: null },
  workshopData: { type: Object, default: null },
  mode: { type: String, default: "all" },
  context: { type: String, default: "detail" }
});

const tasks = computed(() => props.order ? scheduleTasksOf(props.order, props.workshopData) : []);
const internalTasks = computed(() => tasks.value.filter((task) => productionType(task) === "内部生产"));
const dispatchTasks = computed(() => tasks.value.filter((task) => productionType(task) === "委外生产"));
const internalSummary = computed(() => taskSummary(internalTasks.value));
const dispatchSummary = computed(() => taskSummary(dispatchTasks.value));

function orderDueOf(product) {
  return String(product?.name || "").includes("古法金圆满手镯") ? "2026-12-30" : "2026-12-25";
}

function expandRows(list) {
  const rows = [];
  list.forEach((task) => {
    const products = taskProducts(task);
    products.forEach((product, index) => {
      rows.push({
        ...task,
        ...product,
        key: `${task.no || task.partner || "task"}-${index}`,
        no: task.no,
        code: product.code,
        name: product.name,
        spec: product.spec,
        qty: product.qty,
        done: product.done,
        scheduled: product.scheduled,
        adjusted: product.adjusted,
        replenishPending: product.replenishPending,
        cancelled: product.cancelled,
        pendingDelivery: product.pendingDelivery,
        returned: product.returned,
        unit: productionUnit(task),
        time: task.time || "—",
        due: task.due || "—",
        orderDue: orderDueOf(product),
        first: index === 0,
        span: products.length
      });
    });
  });
  return rows;
}

const internalRows = computed(() => expandRows(internalTasks.value));
const dispatchRows = computed(() => expandRows(dispatchTasks.value));
const internalColspan = computed(() => ({ delivery: 9, cancel: 10, return: 13 }[props.mode] || 0));
const dispatchColspan = computed(() => ({ delivery: 11, cancel: 10, return: 13 }[props.mode] || 0));

const metricModal = ref({ open: false, row: null, title: "", value: 0 });

function columnLabel(type, source) {
  if (props.context !== "detail") {
    return { cancel: "取消数", delivery: "交货数", returned: "退货数", done: "已完成数", remaining: "未完成数", finished: "成品数" }[type];
  }
  if (type === "cancel") return source === "internal" ? "取消排产" : "取消派发";
  if (type === "delivery" || type === "done") return source === "internal" ? "排产已完成" : "派发已交货";
  if (type === "remaining") return source === "internal" ? "排产未完成" : "派发未交货";
  if (type === "finished") return source === "internal" ? "排产成品数" : "派发成品数";
  return source === "internal" ? "排产退货" : "派发退货";
}

function returnedMetricTitle(row) {
  return columnLabel("returned", productionType(row) === "内部生产" ? "internal" : "dispatch");
}

function openMetric(row, title, value) {
  metricModal.value = { open: true, row, title, value: Math.max(0, Number(value) || 0) };
}

function afterCancelQty(row) {
  return Math.max(0, (Number(row.qty) || 0) - taskCancelledQty(row));
}

function closeMetric() {
  metricModal.value = { ...metricModal.value, open: false };
}
</script>

<template>
  <div class="po-task-tables">
    <template v-if="mode === 'all'">
      <div class="dlg-sec">
        排产明细
        <span class="subacts">
          <span class="muted">共 {{ internalTasks.length }} 个任务 · {{ internalRows.length }} 行产品 · 排产 {{ internalSummary.scheduled }} 件 · 已完成 {{ internalSummary.finished }} 件</span>
        </span>
      </div>
      <div class="twrap">
        <table class="po-task-table">
          <thead>
            <tr>
              <th>排产单号</th><th>产品编码</th><th>产品名称</th><th>产品图片</th><th>规格信息</th>
              <th>排产数</th><th>已排产</th><th>已调产</th>
              <th>{{ columnLabel("remaining", "internal") }}</th><th>{{ columnLabel("done", "internal") }}</th><th>{{ columnLabel("finished", "internal") }}</th>
              <th>补货未交数</th><th>{{ columnLabel("cancel", "internal") }}</th><th>排产时间</th><th>订单预交货时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in internalRows" :key="row.key">
              <td v-if="row.first" :rowspan="row.span"><span v-if="row.no" class="blue">{{ row.no }}</span><template v-else>—</template></td>
              <td><a v-if="row.code && row.code !== '-' && row.code !== '—'" class="po-product-link" :href="productUrl(row.code)" target="_blank" rel="noopener">{{ row.code }}</a><template v-else>{{ row.code }}</template></td>
              <td>{{ row.name }}</td>
              <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
              <td>{{ row.spec || "无" }}</td>
              <td>{{ row.qty }}</td>
              <td>{{ taskScheduledQty(row) }}</td>
              <td>{{ taskAdjustedQty(row) }}</td>
              <td>{{ taskRemaining(row) }}</td>
              <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('done', 'internal'), row.done)">{{ row.done }}</button></td>
              <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('finished', 'internal'), taskFinishedGoods(row))">{{ taskFinishedGoods(row) }}</button></td>
              <td>{{ taskReplenishPending(row) }}</td>
              <td>{{ taskCancelledQty(row) }}</td>
              <td v-if="row.first" :rowspan="row.span">{{ row.time }}</td>
              <td>{{ row.orderDue }}</td>
            </tr>
            <tr v-if="!internalRows.length">
              <td colspan="15" class="muted po-task-empty-cell">暂无排产任务</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="dlg-sec">
        派发明细
        <span class="subacts">
          <span class="muted">共 {{ dispatchTasks.length }} 个任务 · {{ dispatchRows.length }} 行产品 · 派发 {{ dispatchSummary.scheduled }} 件 · 交货 {{ dispatchSummary.finished }} 件</span>
        </span>
      </div>
      <div class="twrap">
        <table class="po-task-table">
          <thead>
            <tr>
              <th>派发单号</th><th>产品编码</th><th>产品名称</th><th>产品图片</th><th>规格信息</th>
              <th>加工单位</th><th>派发数</th><th>{{ columnLabel("remaining", "dispatch") }}</th>
              <th>{{ columnLabel("delivery", "dispatch") }}</th><th>{{ columnLabel("finished", "dispatch") }}</th><th>待交货数</th>
              <th>{{ columnLabel("returned", "dispatch") }}</th><th>补货未交数</th><th>{{ columnLabel("cancel", "dispatch") }}</th>
              <th>派发时间</th><th>加工商预交货时间</th><th>订单预交货时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in dispatchRows" :key="row.key">
              <td v-if="row.first" :rowspan="row.span"><span v-if="row.no" class="blue">{{ row.no }}</span><template v-else>—</template></td>
              <td><a v-if="row.code && row.code !== '-' && row.code !== '—'" class="po-product-link" :href="productUrl(row.code)" target="_blank" rel="noopener">{{ row.code }}</a><template v-else>{{ row.code }}</template></td>
              <td>{{ row.name }}</td>
              <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
              <td>{{ row.spec || "无" }}</td>
              <td v-if="row.first" :rowspan="row.span">{{ row.unit }}</td>
              <td>{{ row.qty }}</td>
              <td>{{ taskRemaining(row) }}</td>
              <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('delivery', 'dispatch'), row.done)">{{ row.done }}</button></td>
              <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('finished', 'dispatch'), taskFinishedGoods(row))">{{ taskFinishedGoods(row) }}</button></td>
              <td>{{ taskPendingDelivery(row) }}</td>
              <td><button type="button" class="po-metric-link" @click="openMetric(row, returnedMetricTitle(row), taskReturnedQty(row))">{{ taskReturnedQty(row) }}</button></td>
              <td>{{ taskReplenishPending(row) }}</td>
              <td>{{ taskCancelledQty(row) }}</td>
              <td v-if="row.first" :rowspan="row.span">{{ row.time }}</td>
              <td v-if="row.first" :rowspan="row.span">{{ row.due }}</td>
              <td>{{ row.orderDue }}</td>
            </tr>
            <tr v-if="!dispatchRows.length">
              <td colspan="17" class="muted po-task-empty-cell">暂无派发任务</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <template v-else>
      <div class="dlg-sec">
        排产明细
        <span class="subacts">
          <span class="muted">共 {{ internalTasks.length }} 个任务 · {{ internalRows.length }} 行产品 · 排产 {{ internalSummary.scheduled }} 件 · 已完成 {{ internalSummary.finished }} 件</span>
        </span>
      </div>
      <div class="twrap">
        <table class="po-task-table">
          <thead>
            <tr>
              <th>排产单号</th><th>产品编码</th><th>产品名称</th><th>产品图片</th><th>规格信息</th>
              <template v-if="mode === 'delivery'">
                <th>{{ columnLabel("delivery", "internal") }}</th><th>待交货数</th><th>{{ columnLabel("finished", "internal") }}</th><th>订单预交货时间</th>
              </template>
              <template v-else-if="mode === 'cancel'">
                <th>排产数</th><th>已排产</th><th>已调产</th><th>{{ columnLabel("cancel", "internal") }}</th><th>取消后排产量</th>
              </template>
              <template v-else>
                <th>排产数</th><th>{{ columnLabel("done", "internal") }}</th><th>{{ columnLabel("finished", "internal") }}</th><th>{{ columnLabel("returned", "internal") }}</th>
                <th>排产需补货数</th><th>排产已补货数</th><th>排产未补货数</th><th>补货未交数</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in internalRows" :key="row.key">
              <td v-if="row.first" :rowspan="row.span"><span v-if="row.no" class="blue">{{ row.no }}</span><template v-else>—</template></td>
              <td><a v-if="row.code && row.code !== '-' && row.code !== '—'" class="po-product-link" :href="productUrl(row.code)" target="_blank" rel="noopener">{{ row.code }}</a><template v-else>{{ row.code }}</template></td>
              <td>{{ row.name }}</td>
              <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
              <td>{{ row.spec || "无" }}</td>
              <template v-if="mode === 'delivery'">
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('delivery', 'internal'), row.done)">{{ row.done }}</button></td>
                <td>{{ taskRemaining(row) }}</td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('finished', 'internal'), taskFinishedGoods(row))">{{ taskFinishedGoods(row) }}</button></td>
                <td>{{ row.orderDue }}</td>
              </template>
              <template v-else-if="mode === 'cancel'">
                <td>{{ row.qty }}</td><td>{{ taskScheduledQty(row) }}</td><td>{{ taskAdjustedQty(row) }}</td><td>{{ taskCancelledQty(row) }}</td><td>{{ afterCancelQty(row) }}</td>
              </template>
              <template v-else>
                <td>{{ row.qty }}</td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('done', 'internal'), row.done)">{{ row.done }}</button></td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('finished', 'internal'), taskFinishedGoods(row))">{{ taskFinishedGoods(row) }}</button></td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, returnedMetricTitle(row), taskReturnedQty(row))">{{ taskReturnedQty(row) }}</button></td>
                <td>{{ taskReplenishRequired(row) }}</td>
                <td>{{ taskReplenishedQty(row) }}</td>
                <td>{{ taskReplenishUnreplenished(row) }}</td>
                <td>{{ taskReplenishPending(row) }}</td>
              </template>
            </tr>
            <tr v-if="!internalRows.length">
              <td :colspan="internalColspan" class="muted po-task-empty-cell">暂无排产任务</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="dlg-sec">
        派发明细
        <span class="subacts">
          <span class="muted">共 {{ dispatchTasks.length }} 个任务 · {{ dispatchRows.length }} 行产品 · 派发 {{ dispatchSummary.scheduled }} 件 · 交货 {{ dispatchSummary.finished }} 件</span>
        </span>
      </div>
      <div class="twrap">
        <table class="po-task-table">
          <thead>
            <tr>
              <th>派发单号</th><th>产品编码</th><th>产品名称</th><th>产品图片</th><th>规格信息</th><th>加工单位</th>
              <template v-if="mode === 'delivery'">
                <th>{{ columnLabel("delivery", "dispatch") }}</th><th>{{ columnLabel("finished", "dispatch") }}</th><th>待交货数</th><th>加工商预交货时间</th><th>订单预交货时间</th>
              </template>
              <template v-else-if="mode === 'cancel'">
                <th>派发数</th><th>{{ columnLabel("cancel", "dispatch") }}</th><th>取消后派发量</th><th>派发时间</th>
              </template>
              <template v-else>
                <th>派发数</th><th>{{ columnLabel("delivery", "dispatch") }}</th><th>{{ columnLabel("returned", "dispatch") }}</th>
                <th>派发需补货数</th><th>派发已补货数</th><th>派发未补货数</th><th>补货未交数</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in dispatchRows" :key="row.key">
              <td v-if="row.first" :rowspan="row.span"><span v-if="row.no" class="blue">{{ row.no }}</span><template v-else>—</template></td>
              <td><a v-if="row.code && row.code !== '-' && row.code !== '—'" class="po-product-link" :href="productUrl(row.code)" target="_blank" rel="noopener">{{ row.code }}</a><template v-else>{{ row.code }}</template></td>
              <td>{{ row.name }}</td>
              <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
              <td>{{ row.spec || "无" }}</td>
              <td v-if="row.first" :rowspan="row.span">{{ row.unit }}</td>
              <template v-if="mode === 'delivery'">
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('delivery', 'dispatch'), row.done)">{{ row.done }}</button></td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('finished', 'dispatch'), taskFinishedGoods(row))">{{ taskFinishedGoods(row) }}</button></td>
                <td>{{ taskPendingDelivery(row) }}</td>
                <td v-if="row.first" :rowspan="row.span">{{ row.due }}</td>
                <td>{{ row.orderDue }}</td>
              </template>
              <template v-else-if="mode === 'cancel'">
                <td>{{ row.qty }}</td><td>{{ taskCancelledQty(row) }}</td><td>{{ afterCancelQty(row) }}</td>
                <td v-if="row.first" :rowspan="row.span">{{ row.time }}</td>
              </template>
              <template v-else>
                <td>{{ row.qty }}</td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, columnLabel('delivery', 'dispatch'), row.done)">{{ row.done }}</button></td>
                <td><button type="button" class="po-metric-link" @click="openMetric(row, returnedMetricTitle(row), taskReturnedQty(row))">{{ taskReturnedQty(row) }}</button></td>
                <td>{{ taskReplenishRequired(row) }}</td>
                <td>{{ taskReplenishedQty(row) }}</td>
                <td>{{ taskReplenishUnreplenished(row) }}</td>
                <td>{{ taskReplenishPending(row) }}</td>
              </template>
            </tr>
            <tr v-if="!dispatchRows.length">
              <td :colspan="dispatchColspan" class="muted po-task-empty-cell">暂无派发任务</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <TaskMetricModal :open="metricModal.open" :order="order" :row="metricModal.row"
                     :title="metricModal.title" :value="metricModal.value"
                     @close="closeMetric" />
  </div>
</template>
