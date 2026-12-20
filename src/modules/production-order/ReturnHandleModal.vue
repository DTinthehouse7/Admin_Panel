<script setup>
// 退货处理：与工序派发 public/pages/process-product-detail.js 的 openReturnModal 保持功能一致（仅数据源不同）；修改其中一处时同步功能，但不改彼此数据。
import { ref, watch } from "vue";
import ProModal from "../../components/feedback/ProModal.vue";
import ProductImage from "../../components/product/ProductImage.vue";
import { productUrl } from "../../core/router.js";
import { returnProductsData } from "../../domain/production-modals.js";

const props = defineProps({
  open: Boolean,
  order: { type: Object, default: null },
  workshopData: { type: Object, default: null }
});
const emit = defineEmits(["close", "submit", "toast"]);

const products = ref([]);

function padSeq(n) {
  return String(n).padStart(4, "0");
}

function blankRow(product, index, seq = 1, order = {}) {
  const dateDigits = String(order.date || "").replace(/[^\d]/g, "").slice(0, 8) || "20261217";
  return {
    key: `${product.key}-n${Date.now()}-${index}`,
    returnNo: `TH${dateDigits}${padSeq(seq)}`,
    operator: order.updater || order.contact || "李四",
    operateTime: order.updateTime || `${order.date || "2026-12-04"} 10:00:00`,
    reason: "",
    images: [],
    returnQty: "",
    needReplenish: "",
    noReplenish: "",
    receivedReplenish: 0,
    returnedQty: 0
  };
}

function load() {
  const archive = window.ProtoStore && typeof window.ProtoStore.products === "function"
    ? window.ProtoStore.products()
    : [];
  let seq = 0;
  products.value = returnProductsData(props.order, props.workshopData, archive).map((product) => {
    const fill = (record, index) => {
      const row = blankRow(product, index, ++seq, props.order || {});
      if (record) {
        row.reason = record.reason || "";
        row.returnQty = record.returnedQty ?? "";
        row.receivedReplenish = Number(record.receivedReplenish) || 0;
        row.needReplenish = record.needReplenish ?? "";
        row.noReplenish = record.noReplenish ?? "";
      }
      return row;
    };
    const records = product.records.map(fill);
    if (!records.length) records.push(fill(null, 0));
    return { ...product, records };
  });
}

watch(() => [props.open, props.order?.no, props.workshopData], () => {
  if (props.open) load();
}, { immediate: true });

function rowReturned(row) {
  return (Number(row.needReplenish) || 0) + (Number(row.noReplenish) || 0);
}

function onNumberInput(row, field, value) {
  row[field] = String(value || "").replace(/[^\d]/g, "");
}

function removeRow(product, index) {
  if (product.records.length <= 1) {
    product.records.splice(0, 1, blankRow(product, 0, 1, props.order || {}));
    return;
  }
  product.records.splice(index, 1);
}

function submit() {
  if (!products.value.length) return emit("toast", "当前订单暂无派发任务");
  const items = [];
  for (const product of products.value) {
    const rows = [];
    for (const row of product.records) {
      const reason = String(row.reason || "").trim();
      const returnQty = Number(row.returnQty) || 0;
      const needReplenish = Number(row.needReplenish) || 0;
      const noReplenish = Number(row.noReplenish) || 0;
      if (!reason && !returnQty && !needReplenish && !noReplenish) continue;
      if (!reason) return emit("toast", `${product.code} 缺少退货原因`);
      if (returnQty <= 0) return emit("toast", `${product.code} 的退货数量必须大于 0`);
      if (needReplenish + noReplenish > returnQty) {
        return emit("toast", `${product.code} 的补货数量与不补货数量之和不能超过退货数量`);
      }
      rows.push({
        reason,
        needReplenish,
        noReplenish,
        receivedReplenish: Number(row.receivedReplenish) || 0,
        returnedQty: returnQty
      });
    }
    if (rows.length) {
      items.push({
        taskNo: product.taskNo === "—" ? "" : product.taskNo,
        code: product.code,
        spec: product.spec,
        rows
      });
    }
  }
  if (!items.length) return emit("toast", "请填写退货数量");
  emit("submit", { items });
}
</script>

<template>
  <ProModal :open="open" title="客户退货处理" width="min(1480px, calc(100vw - 80px))" @close="emit('close')">
    <div v-if="products.length" class="po-return">
      <div class="twrap po-return-wrap">
        <table class="po-task-table po-return-table">
          <thead>
            <tr v-if="order" class="po-return-base-row">
              <td colspan="17">
                <span class="po-return-base-title">基础信息</span>
                <span><i>生产订单号</i><b class="po-key-value">{{ order.no || "—" }}</b></span>
                <span><i>客户名称</i><b>{{ order.customer || "—" }}</b></span>
                <span><i>预交货日期</i><b>{{ order.due || "—" }}</b></span>
              </td>
            </tr>
            <tr>
              <th>发货流水</th><th>产品编码</th><th>产品名称</th><th>产品图片</th><th>规格信息</th>
              <th>已交货</th>
              <th>退货单号</th><th>操作时间</th><th>操作人</th>
              <th class="po-return-cell">退货原因</th>
              <th>影像资料</th>
              <th class="po-return-cell">退货数量</th>
              <th class="po-return-cell">已补发数</th>
              <th class="po-return-cell">补货数量</th>
              <th class="po-return-cell">不补货数量</th>
              <th class="po-return-cell">已退数量</th>
              <th class="po-return-cell">操作</th>
            </tr>
          </thead>
          <tbody v-for="product in products" :key="product.key">
            <tr v-for="(row, index) in product.records" :key="row.key">
              <template v-if="index === 0">
                <td :rowspan="product.records.length" :title="product.taskNo">{{ product.taskNo }}</td>
                <td :rowspan="product.records.length">
                  <a v-if="product.code && product.code !== '-' && product.code !== '—'"
                     class="po-product-link" :href="productUrl(product.code)" target="_blank" rel="noopener">{{ product.code }}</a>
                  <template v-else>{{ product.code }}</template>
                </td>
                <td :rowspan="product.records.length" :title="product.name">{{ product.name }}</td>
                <td class="order-img" :rowspan="product.records.length"><ProductImage :code="product.code" :name="product.name" /></td>
                <td :rowspan="product.records.length">{{ product.spec || "无" }}</td>
                <td class="num" :rowspan="product.records.length">{{ product.done }}</td>
              </template>
              <td>{{ row.returnNo }}</td>
              <td>{{ row.operateTime }}</td>
              <td>{{ row.operator }}</td>
              <td class="po-return-cell">{{ row.reason || "—" }}</td>
              <td><button type="button" class="btn sm" @click="emit('toast', '暂无影像资料')">查看</button></td>
              <td class="po-return-cell po-return-count">{{ row.returnQty || 0 }}</td>
              <td class="po-return-cell po-return-count">{{ row.receivedReplenish || 0 }}</td>
              <td class="po-return-cell">
                <input type="text" class="po-grid-input po-return-input" inputmode="numeric" placeholder="请输入"
                       :value="row.needReplenish" aria-label="补货数量"
                       @input="onNumberInput(row, 'needReplenish', $event.target.value)">
              </td>
              <td class="po-return-cell">
                <input type="text" class="po-grid-input po-return-input" inputmode="numeric" placeholder="请输入"
                       :value="row.noReplenish" aria-label="不补货数量"
                       @input="onNumberInput(row, 'noReplenish', $event.target.value)">
              </td>
              <td class="po-return-cell po-return-count">{{ rowReturned(row) }}</td>
              <td class="po-return-cell">
                <button type="button" class="po-return-del" aria-label="删除退货行" title="删除" @click="removeRow(product, index)">
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 4.4h9.6M6.2 4.4V2.9h3.6v1.5M4.4 4.4l.5 8.2h6.2l.5-8.2M6.6 6.8v3.5M9.4 6.8v3.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div v-else class="po-empty-cell po-return-empty">当前订单暂无派发任务</div>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">取消</button>
      <button type="button" class="btn primary" @click="submit">确定</button>
    </template>
  </ProModal>
</template>
