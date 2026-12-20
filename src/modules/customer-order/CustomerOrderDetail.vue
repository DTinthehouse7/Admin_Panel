<script setup>
import { computed } from "vue";
import ProStatBar from "../../components/data/ProStatBar.vue";
import ProductImage from "../../components/product/ProductImage.vue";
import { productUrl as productHref } from "../../core/router.js";
import {
  customerNoOf,
  sysNoOf,
  dueRangeOf,
  orderStatusStats,
  deliveryRowsOf,
  deliveryTotals,
  displayProductName,
  bizTypeName,
  bizSummary
} from "../../domain/customer-order.js";
import { orderQty } from "../../domain/order-metrics.js";

const props = defineProps({
  order: { type: Object, required: true },
  orders: { type: Array, required: true },
  activeTab: { type: String, default: "basic" }
});
const emit = defineEmits(["update:activeTab", "dialog", "toast"]);

const TABS = [
  ["basic", "基本信息"], ["delivery", "交货信息"], ["process", "处理信息"],
  ["return", "退货信息"], ["logs", "操作日志"]
];

const actions = computed(() => {
  const standard = window.UiStandard;
  if (!standard) return [];
  const extra = props.order.audit === "已审核" && !props.order.archived
    ? [
        { id: "bizProcess", label: "业务处理", tone: "default", order: 50 },
        { id: "bizAuditAll", label: "业务审核", tone: "default", order: 51 }
      ]
    : [];
  const behavior = {
    edit: { toast: "编辑客户订单" },
    audit: { dialog: "audit" },
    cancelAudit: { dialog: "cancel-audit" },
    del: { toast: "删除客户订单" },
    bizProcess: { dialog: "biz" },
    bizAuditAll: { dialog: "biz-audit-list" }
  };
  return standard.actionsFor(props.order.audit, { extra }).map((action) => ({
    ...action,
    ...(behavior[action.id] || { toast: action.label })
  }));
});

const basicFields = computed(() => {
  const order = props.order;
  const fields = [
    ["客户订单号", customerNoOf(order)],
    ["审核状态", order.archived ? "归档" : order.audit],
    ["交货状态", order.delivery],
    ["客户名称", order.customer],
    ["发单对接人", order.contact || "—"],
    ["订单日期", order.date],
    ["预计交货日期", dueRangeOf(order)],
    ["生产订单号", sysNoOf(order, props.orders)],
    ["备注", order.note || ""],
    ["创建人", order.creator || "—"],
    ["创建时间", order.createTime || "—"],
    ["更新人", order.updater || "—"],
    ["更新时间", order.updateTime || "—"]
  ];
  return fields.filter(([label]) => !(label === "生产订单号" && order.audit === "待审核"));
});

const statusStats = computed(() => orderStatusStats(props.order));
const totalQty = computed(() => orderQty(props.order));
const basicRows = computed(() => (props.order.rows || []).map((row, index) => {
  const seed = String(row.code || row.name || index);
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  const maxWeight = Number((5.8 + (sum % 7) * 0.6).toFixed(2));
  const minWeight = Number((maxWeight - 1.2).toFixed(2));
  const avgWeight = Number(((maxWeight + minWeight) / 2).toFixed(2));
  return {
    ...row,
    laborValue: row.laborValue ?? (8 + (sum % 9)).toFixed(2),
    cooperation: row.cooperation || "来料加工",
    finishedMax: row.finishedMax ?? maxWeight,
    finishedMin: row.finishedMin ?? minWeight,
    finishedAvg: row.finishedAvg ?? avgWeight,
    productType: row.productType || "成品",
    issueMode: row.issueMode || (Number(row.qty) > 1 ? "一子单多件制" : "一子单一件制"),
    lockStatus: row.lockStatus || props.order.lock || "未锁价",
    markContent: row.markContent || row.mark || "足金999"
  };
}));
const deliveryRows = computed(() => deliveryRowsOf(props.order));
const deliveryTotal = computed(() => deliveryTotals(props.order));

function openAction(action) {
  if (action.dialog) emit("dialog", action.dialog);
  else emit("toast", `${action.toast || action.label}（原型演示）`);
}

function processRows(log) {
  const type = bizTypeName(log.type);
  const rows = Array.isArray(log.rows) && log.rows.length
    ? log.rows
    : [{ code: "—", name: "—", spec: "—", qty: 0 }];
  const audit = log.audit || "待审核";
  const tone = audit === "已审核" ? "pass" : audit === "不通过" ? "reject" : "wait";
  return rows.map((row, index) => ({
    ...row,
    type,
    audit,
    tone,
    index,
    displayName: displayProductName(row.name),
    summary: bizSummary(type, log, row, index),
    reason: row.reason || log.reason || "—"
  }));
}

function detailItems(log) {
  const detail = log.detail || {};
  const type = bizTypeName(log.type);
  const items = [
    ["处理类型", type], ["处理时间", log.time], ["处理人", log.operator || "—"],
    ["审核状态", log.audit || "待审核"], ["审核人", log.auditor || "—"],
    ["审核时间", log.auditTime || "—"], ["审核说明", log.auditOpinion || "—"]
  ];
  if (detail.orderNos) items.push(["关联订单", detail.orderNos.join("、")]);
  if (detail.newNo) items.push(["新订单", detail.newNo]);
  return items;
}
</script>

<template>
  <div class="dhead">
    <div class="dtabs">
      <button v-for="[id, label] in TABS" :key="id" type="button" class="dtab"
              :class="{ on: activeTab === id }" :data-panel="id"
              @click="emit('update:activeTab', id)">{{ label }}</button>
    </div>
    <div class="dacts">
      <button v-for="action in actions" :key="action.id" type="button" class="btn"
              :class="{ primary: action.tone === 'primary', danger: action.tone === 'danger' }"
              @click="openAction(action)">{{ action.label }}</button>
    </div>
  </div>

  <div v-show="activeTab === 'basic'" class="panel on" data-panel="basic">
    <h3 class="sec">订单信息</h3>
    <div class="info" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      <div v-for="[label, value] in basicFields" :key="label">
        <label>{{ label }}</label><b :class="{ 'co-key-value': label === '生产订单号' }" :title="value">{{ value }}</b>
      </div>
    </div>

    <h3 class="sec">订单状态</h3>
    <ProStatBar :items="statusStats" />

    <h3 class="sec">
      产品明细
      <span class="subacts">
        <button type="button" class="btn primary sm" @click="emit('toast', '全屏预览（原型演示）')">全屏预览</button>
        <a class="link" @click="emit('toast', '自定义列（原型演示）')">自定义列</a>
      </span>
    </h3>
    <div class="twrap">
      <table style="min-width: 1900px">
        <thead><tr>
          <th style="width:56px">序号</th><th style="width:150px">客户产品编码</th>
          <th style="width:120px">产品编码</th><th>产品名称</th>
          <th style="width:72px">产品图片</th><th style="width:180px">规格信息</th>
          <th style="width:100px">订单件数</th><th style="width:150px">预计交货日期</th>
          <th style="width:90px">工值</th><th style="width:110px">合作方式</th>
          <th style="width:110px">成品最大克重</th><th style="width:110px">成品最小克重</th>
          <th style="width:100px">成品均重</th><th style="width:100px">产品类型</th>
          <th style="width:120px">发单形式</th><th style="width:100px">锁金状态</th>
          <th style="width:120px">字印内容</th><th style="width:100px">状态</th>
        </tr></thead>
        <tbody>
          <tr v-for="(row, index) in basicRows" :key="`${row.code}-${index}`">
            <td>{{ index + 1 }}</td>
            <td>{{ row.custCode }}</td>
            <td>
              <a v-if="row.code && row.code !== '-'" class="prod-code-link" target="_blank" rel="noopener"
                 :href="productHref(row.code)">{{ row.code }}</a>
              <template v-else>{{ row.code }}</template>
            </td>
            <td>{{ row.name }}</td>
            <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
            <td>{{ row.spec }}</td><td>{{ row.qty }}</td><td>{{ row.due }}</td>
            <td>{{ row.laborValue }}</td><td>{{ row.cooperation }}</td>
            <td>{{ row.finishedMax }}</td><td>{{ row.finishedMin }}</td><td>{{ row.finishedAvg }}</td>
            <td>{{ row.productType }}</td><td>{{ row.issueMode }}</td>
            <td>{{ row.lockStatus }}</td><td>{{ row.markContent }}</td>
            <td class="biz-status">
              <span v-if="row.paused" class="biz-paused">暂停生产</span>
              <template v-else>正常</template>
            </td>
          </tr>
          <tr v-if="!basicRows.length"><td colspan="18"><div class="empty">暂无数据</div></td></tr>
          <tr class="total-row">
            <td colspan="6" class="muted">合计</td><td>{{ totalQty }}</td><td colspan="11" />
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div v-show="activeTab === 'delivery'" class="panel on" data-panel="delivery">
    <h3 class="sec">交货出库<span class="subacts"><a class="link" @click="emit('toast', '自定义列（原型演示）')">自定义列</a></span></h3>
    <ProStatBar compact :items="[
      { key: 'total', label: '订单件数', value: deliveryTotal.total },
      { key: 'shipped', label: '交货件数', value: deliveryTotal.shipped },
      { key: 'outstanding', label: '未交件数', value: deliveryTotal.outstanding }
    ]">
      <template #value="{ item }">
        <a v-if="item.key === 'shipped'" href="javascript:;" class="stat-link"
           title="查看总交货明细" @click="emit('dialog', 'delivery-total')">{{ item.value }}</a>
        <template v-else>{{ item.value }}</template>
      </template>
    </ProStatBar>
    <div class="twrap">
      <table>
        <thead><tr>
          <th style="width:56px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th>
          <th style="width:64px">产品图片</th><th style="width:150px">规格信息</th>
          <th style="width:140px">最近出货日期</th><th style="width:110px">出货人</th>
          <th style="width:100px">订单件数</th><th style="width:100px">交货数</th>
          <th style="width:110px">待交货数</th>
        </tr></thead>
        <tbody>
          <tr v-for="(row, index) in deliveryRows" :key="`${row.code}-${index}`">
            <td>{{ index + 1 }}</td>
            <td>
              <a v-if="row.code && row.code !== '-'" class="prod-code-link" target="_blank" rel="noopener"
                 :href="productHref(row.code)">{{ row.code }}</a>
              <template v-else>{{ row.code }}</template>
            </td>
            <td>{{ row.name }}</td>
            <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
            <td>{{ row.spec || "无" }}</td><td /><td /><td>{{ row.qty }}</td>
            <td><a href="javascript:;" class="stat-link" title="查看总交货明细"
                   @click="emit('dialog', 'delivery-total')">{{ row.shipped }}</a></td>
            <td>{{ row.outstanding }}</td>
          </tr>
          <tr v-if="!deliveryRows.length"><td colspan="10"><div class="empty">暂无交货信息</div></td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <div v-show="activeTab === 'process'" class="panel on" data-panel="process">
    <h3 class="sec">处理明细<span class="subacts"><a class="link" @click="emit('toast', '自定义列（原型演示）')">自定义列</a></span></h3>
    <div class="twrap">
      <table>
        <thead><tr>
          <th style="width:56px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th>
          <th style="width:64px">产品图片</th><th style="width:160px">规格信息</th>
          <th style="width:90px">订单件数</th><th style="width:110px">处理类型</th>
          <th style="width:220px">处理内容</th><th style="width:100px">审核状态</th>
          <th style="width:220px">说明原因</th>
        </tr></thead>
        <tbody>
          <template v-for="(log, logIndex) in order.bizLogs || []" :key="logIndex">
            <tr v-for="(row, rowIndex) in processRows(log)" :key="`${logIndex}-${rowIndex}`">
              <td>{{ logIndex + 1 }}</td>
              <td>
                <a v-if="row.code && row.code !== '-'" class="prod-code-link" target="_blank" rel="noopener"
                   :href="productHref(row.code)">{{ row.code }}</a>
                <template v-else>{{ row.code }}</template>
              </td>
              <td>{{ row.displayName }}</td>
              <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
              <td>{{ row.spec || "无" }}</td><td>{{ Number(row.qty) || 0 }}</td>
              <td>{{ row.type }}</td><td>{{ row.summary }}</td>
              <td><span class="biz-audit" :class="row.tone">{{ row.audit }}</span></td>
              <td>{{ row.reason }}</td>
            </tr>
            <tr class="biz-detail-row" :data-biz-detail-row="logIndex" hidden>
              <td colspan="10">
                <div class="biz-detail">
                  <span v-for="[label, value] in detailItems(log)" :key="label">{{ label }}：<b>{{ value }}</b></span>
                </div>
              </td>
            </tr>
          </template>
          <tr v-if="!(order.bizLogs || []).length"><td colspan="10"><div class="empty">暂无处理信息</div></td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <div v-show="activeTab === 'return'" class="panel on" data-panel="return">
    <h3 class="sec">退货信息<span class="subacts"><a class="link" @click="emit('toast', '自定义列（原型演示）')">自定义列</a></span></h3>
    <ProStatBar compact :items="[
      { label: '退货件数', value: 0 }, { label: '需要补货数', value: 0 },
      { label: '已补件数', value: 0 }, { label: '未补件数', value: 0 }, { label: '不补货', value: 0 }
    ]" />
    <div class="twrap">
      <table>
        <thead><tr>
          <th style="width:56px">序号</th><th style="width:120px">产品编码</th><th>产品名称</th>
          <th style="width:64px">产品图片</th><th style="width:150px">规格信息</th>
          <th style="width:100px">订单数量</th><th style="width:100px">交货件数</th>
          <th style="width:100px">退货数量</th><th style="width:100px">需补件数</th>
          <th style="width:100px">已补件数</th><th style="width:110px">不补货数量</th>
          <th style="width:90px">操作</th>
        </tr></thead>
        <tbody><tr><td colspan="12"><div class="empty">暂无数据</div></td></tr></tbody>
      </table>
    </div>
  </div>

  <div v-show="activeTab === 'logs'" class="panel on" data-panel="logs">
    <div v-if="!(order.logs || []).length" class="muted" style="padding:30px 8px">暂无操作日志</div>
    <div v-else class="twrap">
      <table>
        <thead><tr>
          <th style="width:170px">操作时间</th><th style="width:110px">操作</th>
          <th style="width:210px">状态变化</th><th>审核意见</th><th style="width:110px">操作人</th>
        </tr></thead>
        <tbody>
          <tr v-for="(log, index) in order.logs" :key="index">
            <td>{{ log.time }}</td><td>{{ log.action }}</td>
            <td>{{ log.from }} → {{ log.to }}</td><td>{{ log.opinion || "—" }}</td>
            <td>{{ log.operator }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
