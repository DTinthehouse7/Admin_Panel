<script setup>
import { computed, ref, watch } from "vue";
import ProModal from "../../components/feedback/ProModal.vue";
import ProductImage from "../../components/product/ProductImage.vue";
import EmailModal from "./EmailModal.vue";
import ShareModal from "./ShareModal.vue";
import { productionSheetData } from "../../domain/production-modals.js";

const props = defineProps({
  open: Boolean,
  order: { type: Object, default: null },
  workshopData: { type: Object, default: null }
});
const emit = defineEmits(["close", "update-row", "toast"]);

const sheet = ref({
  rows: [], partner: "—", batchNo: "—", qtyTotal: 0,
  dispatcher: "—", expectedGold: 0, dispatchDate: "—"
});
const mailOpen = ref(false);
const shareOpen = ref(false);
const sheetFileName = computed(() => {
  const firstNo = (sheet.value.rows || []).find((row) => row.no && row.no !== "—")?.no;
  const code = firstNo || sheet.value.batchNo || "订单";
  return `生产订单(${code}).pdf`;
});

function load() {
  const archive = window.ProtoStore && typeof window.ProtoStore.products === "function"
    ? window.ProtoStore.products()
    : [];
  const data = productionSheetData(props.order, props.workshopData, archive);
  sheet.value = { ...data, rows: data.rows.map((row) => ({ ...row })) };
}

watch(() => [props.open, props.order?.no, props.workshopData], () => {
  if (props.open) load();
}, { immediate: true });

function changeDue(row, value) {
  row.due = value;
  emit("update-row", { taskNo: row.taskNo, code: row.code, spec: row.spec, due: value, remark: row.remark });
  emit("toast", `已更新 ${row.code} 交货日期`);
}

function changeRemark(row, value) {
  row.remark = value;
  emit("update-row", { taskNo: row.taskNo, code: row.code, spec: row.spec, due: row.due, remark: value });
}

function exportSheet() {
  emit("toast", "生产单已导出（原型演示）");
}
</script>

<template>
  <ProModal :open="open" title="生产订单" width="min(1780px, calc(100vw - 70px))" @close="emit('close')">
    <div class="po-sheet">
      <div class="po-sheet-actions">
        <button type="button" class="btn primary" @click="exportSheet">导出生产单</button>
        <button type="button" class="btn" @click="mailOpen = true">发邮件</button>
        <button type="button" class="btn" @click="shareOpen = true">分享</button>
      </div>
      <h3 class="po-sheet-title">生产单</h3>
      <div class="po-sheet-meta">
        <span><i>加工商：</i><b>{{ sheet.partner }}</b></span>
        <span><i>批次号：</i><b>{{ sheet.batchNo }}</b></span>
        <span><i>数量合计：</i><b>{{ sheet.qtyTotal }}</b></span>
        <span><i>派发人：</i><b>{{ sheet.dispatcher }}</b></span>
        <span><i>预计用金：</i><b>{{ sheet.expectedGold }}</b></span>
        <span><i>派发日期：</i><b>{{ sheet.dispatchDate }}</b></span>
      </div>
      <div class="twrap po-sheet-wrap">
        <table class="po-task-table po-sheet-table">
          <thead>
            <tr>
              <th>序号</th>
              <th>产品编码</th>
              <th>产品名称</th>
              <th>规格信息</th>
              <th>产品图片</th>
              <th>派发单号</th>
              <th>数量</th>
              <th>克重范围</th>
              <th>均重</th>
              <th>成色标准</th>
              <th>预计用金</th>
              <th>产品工艺</th>
              <th>字印内容</th>
              <th>生产要求</th>
              <th>交货日期</th>
              <th>备注</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in sheet.rows" :key="row.key">
              <td>{{ row.index }}</td>
              <td>{{ row.code }}</td>
              <td class="po-sheet-name" :title="row.name">{{ row.name }}</td>
              <td>{{ row.spec }}</td>
              <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
              <td :title="row.no">{{ row.no }}</td>
              <td class="num">{{ row.qty }}</td>
              <td>{{ row.minWeight }} - {{ row.maxWeight }}</td>
              <td>{{ row.avgWeight }}</td>
              <td>{{ row.purity }}</td>
              <td class="num">{{ row.expectedGold }}</td>
              <td>{{ row.craft }}</td>
              <td class="po-sheet-ellipsis" :title="row.stamp">{{ row.stamp }}</td>
              <td class="po-sheet-ellipsis" :title="row.requirement">{{ row.requirement }}</td>
              <td><input type="date" class="po-sheet-date" :value="row.due" @change="changeDue(row, $event.target.value)"></td>
              <td><input type="text" class="po-sheet-remark" :value="row.remark" placeholder="请输入" @change="changeRemark(row, $event.target.value)"></td>
            </tr>
            <tr v-if="!sheet.rows.length">
              <td colspan="16" class="po-empty-cell">当前订单暂无生产任务明细</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">关闭</button>
    </template>
  </ProModal>
  <EmailModal :open="mailOpen" :sheet="sheet" :order="order"
              @close="mailOpen = false" @toast="emit('toast', $event)" />
  <ShareModal :open="shareOpen" :file-name="sheetFileName"
              @close="shareOpen = false" @toast="emit('toast', $event)" />
</template>
