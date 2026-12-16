<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import ProductImage from "../../components/product/ProductImage.vue";
import { productUrl } from "../../core/router.js";

const props = defineProps({
  open: Boolean,
  order: { type: Object, default: null },
  row: { type: Object, default: null },
  title: { type: String, default: "" },
  value: { type: Number, default: 0 }
});
const emit = defineEmits(["close"]);
const preview = ref(null);

const metricValue = computed(() => Math.max(0, Number(props.value) || 0));
const records = computed(() => {
  const value = metricValue.value;
  if (value <= 0) return [];
  const order = props.order || {};
  const date = String(order.date || "2026-12-04");
  const orderNo = String(order.no || "—");
  const customer = String(order.customer || "安盛华集团");
  const tail = orderNo.slice(-4) || "0000";
  const first = Math.max(1, Math.round(value * 0.6));
  const second = value - first;
  const parts = [{ qty: first, idx: 0 }];
  if (second > 0) parts.push({ qty: second, idx: 1 });
  return parts.map((part) => ({
    flow: "FH" + date.replace(/-/g, "") + tail + (part.idx + 1),
    creator: part.idx ? "李四" : "张三",
    time: date + " " + (part.idx ? "15:26" : "09:48"),
    from: "客户",
    company: customer,
    receiver: part.idx ? "王五" : "李四",
    qty: part.qty,
    net: (part.qty * 3.2).toFixed(2),
    gross: (part.qty * 3.26).toFixed(2),
    weigh: part.idx ? "手工称重" : "自动称重",
    note: part.idx ? "客户自提" : "—",
    status: part.idx ? "部分交收" : "已交收",
    related: orderNo,
    stamp: /^1/.test(String(props.row?.code || "")) ? "足金999" : "Au750"
  }));
});

function close() {
  preview.value = null;
  emit("close");
}

function closePreview() {
  preview.value = null;
}

function openPreview(kind, record) {
  preview.value = { kind, record };
}

function onKeydown(event) {
  if (event.key !== "Escape") return;
  if (preview.value) closePreview();
  else if (props.open) close();
}

onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
watch(() => props.open, (open) => { if (!open) preview.value = null; });
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dlg-mask open po-metric-mask" @mousedown.self="close">
      <div class="dlg po-metric-dlg" role="dialog" aria-modal="true" :aria-label="title">
        <div class="dlg-head">
          <span>{{ title }}</span>
          <button type="button" class="dlg-close" aria-label="关闭" @click="close">×</button>
        </div>
        <div class="dlg-body">
          <div class="dlg-sec">
            {{ title }}明细
            <span class="subacts">
              <span class="muted">共 1 个产品 · 合计 {{ metricValue }} 件</span>
            </span>
          </div>
          <div v-if="row" class="dt-block">
            <div class="dt-prod">
              <span class="dt-thumb"><ProductImage :code="row.code" :name="row.name" /></span>
              <div class="dt-prod-main">
                <div><i>产品编码</i><b><a v-if="row.code && row.code !== '-'" class="po-product-link" :href="productUrl(row.code)" target="_blank" rel="noopener">{{ row.code }}</a><template v-else>{{ row.code }}</template></b></div>
                <div><i>产品名称</i><b>{{ row.name }}</b></div>
                <div><i>产品规格</i><b>{{ row.spec || "无" }}</b></div>
              </div>
              <div class="dt-prod-side"><i>{{ title }}</i><b>{{ metricValue }}</b><em>/ {{ row.qty }} 件</em></div>
            </div>
            <div class="twrap">
              <table class="dt-table">
                <thead>
                  <tr>
                    <th style="width:150px">收货流水</th><th style="width:72px">创建人</th><th style="width:140px">创建时间</th>
                    <th style="width:120px">来货对象</th><th style="width:190px">公司名称</th><th style="width:80px">交收人员</th>
                    <th style="width:72px">数量/件</th><th style="width:80px">净重/克</th><th style="width:80px">总重/克</th>
                    <th style="width:90px">称重方式</th><th style="width:100px">备注</th><th style="width:80px">单据状态</th>
                    <th style="width:150px">关联单号</th><th style="width:90px">字印内容</th><th style="width:180px">操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(record, index) in records" :key="index">
                    <td>{{ record.flow }}</td><td>{{ record.creator }}</td><td>{{ record.time }}</td>
                    <td>{{ record.from }}</td><td>{{ record.company }}</td><td>{{ record.receiver }}</td>
                    <td>{{ record.qty }}</td><td>{{ record.net }}</td><td>{{ record.gross }}</td>
                    <td>{{ record.weigh }}</td><td>{{ record.note }}</td>
                    <td><span class="biz-audit" :class="record.status === '已交收' ? 'pass' : 'wait'">{{ record.status }}</span></td>
                    <td>{{ record.related }}</td><td>{{ record.stamp }}</td>
                    <td class="dt-acts">
                      <button type="button" class="btn sm" @click="openPreview('图片', record)">图片</button>
                      <button type="button" class="btn sm" @click="openPreview('视频', record)">视频</button>
                      <button type="button" class="btn sm" @click="openPreview('详情', record)">详情</button>
                    </td>
                  </tr>
                  <tr v-if="!records.length">
                    <td colspan="15"><div class="muted po-metric-empty">暂无{{ title }}明细</div></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="dlg-foot">
          <button type="button" class="btn" @click="close">关闭</button>
        </div>
      </div>
    </div>

    <div v-if="open && preview" class="po-metric-preview" @mousedown.self="closePreview">
      <div class="po-metric-preview-card" role="dialog" aria-modal="true" :aria-label="preview.kind">
        <div class="po-metric-preview-head">
          <span>{{ preview.kind === '详情' ? '收货详情' : preview.kind + '预览' }}</span>
          <button type="button" class="dlg-close" aria-label="关闭" @click="closePreview">×</button>
        </div>
        <div v-if="preview.kind === '详情'" class="po-metric-preview-detail">
          <div><i>收货流水</i><b>{{ preview.record.flow }}</b></div>
          <div><i>产品编码</i><b>{{ row?.code || "—" }}</b></div>
          <div><i>产品名称</i><b>{{ row?.name || "—" }}</b></div>
          <div><i>数量/件</i><b>{{ preview.record.qty }}</b></div>
          <div><i>创建人</i><b>{{ preview.record.creator }}</b></div>
          <div><i>创建时间</i><b>{{ preview.record.time }}</b></div>
          <div><i>单据状态</i><b>{{ preview.record.status }}</b></div>
          <div><i>关联单号</i><b>{{ preview.record.related }}</b></div>
        </div>
        <div v-else class="po-metric-preview-stage">
          <ProductImage :code="row?.code" :name="row?.name" />
          <span v-if="preview.kind === '视频'" class="muted">视频预览（原型演示）</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
