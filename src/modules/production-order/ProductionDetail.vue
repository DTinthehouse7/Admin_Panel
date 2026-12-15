<script setup>
import { computed, ref, watch } from "vue";
import ProStatBar from "../../components/data/ProStatBar.vue";
import ProductImage from "../../components/product/ProductImage.vue";
import { stat, orderQty } from "../../domain/order-metrics.js";
import { deliveryRows, dispatchRows } from "../../domain/schedule-tasks.js";

const props = defineProps({
  order: { type: Object, default: null }
});
const emit = defineEmits(["audit", "cancel-audit", "cancel-dispatch", "toast"]);

const tab = ref("base");
watch(() => props.order?.no, () => { tab.value = "base"; });

const TABS = [
  ["base", "基本信息"], ["dispatch", "派单信息"], ["delivery", "交货信息"],
  ["cancel", "取消订单"], ["return", "退货信息"], ["log", "操作日志"]
];
const LOCK = "M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z";

const total = computed(() => props.order ? orderQty(props.order) : 0);
const dispatched = computed(() => props.order?.production?.status === "已派发");
const rows = computed(() => props.order?.rows || []);
const dispatchData = computed(() => dispatchRows(props.order));
const deliveryData = computed(() => deliveryRows(props.order));
const s0 = computed(() => stat(props.order, 0));
const s1 = computed(() => stat(props.order, 1));
const s3 = computed(() => stat(props.order, 3));
const s4 = computed(() => stat(props.order, 4));
const s6 = computed(() => stat(props.order, 6));
const s7 = computed(() => stat(props.order, 7));

const actions = computed(() => {
  if (!props.order || !window.UiStandard) return [];
  return window.UiStandard.actionsFor(props.order.audit, {
    capabilities: { edit: false, del: false },
    extra: dispatched.value ? [{ id: "cancelDispatch", label: "撤回派发", tone: "default", order: 60 }] : []
  });
});

function act(id) {
  if (id === "audit") emit("audit");
  else if (id === "cancelAudit") emit("cancel-audit");
  else if (id === "cancelDispatch") emit("cancel-dispatch");
}
</script>

<template>
  <div v-if="order" class="po-detail-inner">
    <div class="tabs po-detail-tabs">
      <button v-for="[id, label] in TABS" :key="id" type="button" class="tab"
              :class="{ on: tab === id }" @click="tab = id">{{ label }}</button>
      <div class="acts po-detail-actions">
        <button v-for="action in actions" :key="action.id" type="button" class="btn sm" @click="act(action.id)">
          {{ action.label }}
        </button>
      </div>
    </div>

    <div class="po-pane-scroll">
      <div v-show="tab === 'base'" class="pane on">
        <div class="sec po-sec-first">
          订单信息
          <span class="subacts">
            <span v-if="dispatched" class="po-dispatched-note">已派发到{{ order.production.routeLabel }}</span>
            <span v-else class="po-waiting-note">等待派发</span>
          </span>
        </div>
        <div class="info">
          <div v-for="field in [
            ['系统单号', order.no], ['客户名称', order.customer], ['审核状态', order.audit],
            ['订单来源', order.audit === '已审核' ? '客户订单审核通过' : '—'],
            ['发单日期', order.date], ['预计交货日期', order.due],
            ['发单对接人', order.contact || '—'], ['备注', order.note || '—']
          ]" :key="field[0]">
            <label>{{ field[0] }}</label><b :title="field[1]">{{ field[1] }}</b>
          </div>
        </div>

        <div class="sec po-sec-gap">产品明细</div>
        <ProStatBar :items="[
          { label: '订单件数', value: total },
          { label: '已派件数', value: dispatched ? total : 0 },
          { label: '待派件数', value: dispatched ? 0 : total }
        ]" />
        <div class="twrap">
          <table>
            <thead><tr>
              <th>序号</th><th>产品编码</th><th>产品名称</th><th style="width:64px">产品图片</th>
              <th>规格信息</th><th>客户产品编码</th><th>订单件数</th><th>预计交货日期</th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="`${row.code}-${index}`">
                <td>{{ index + 1 }}</td>
                <td class="blue">{{ row.code }}</td>
                <td>{{ row.name }}</td>
                <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
                <td>{{ row.spec || "无" }}</td>
                <td>{{ row.custCode || "/" }}</td>
                <td>{{ row.qty }}</td>
                <td>{{ row.due || order.due }}</td>
              </tr>
              <tr v-if="!rows.length"><td colspan="8"><div class="empty">暂无数据</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="tab === 'dispatch'" class="pane on">
        <div class="sec po-sec-first">派发订单</div>
        <ProStatBar :items="[
          { label: '产品总数', value: total },
          { label: '派单数量', value: dispatched ? total : 0 },
          { label: '内部加工/外部加工', value: dispatched ? `${total}/0` : '0/0', width: 150 },
          { label: '未派数量', value: dispatched ? 0 : total }
        ]" />
        <div class="po-custom-cols"><span class="link" @click="emit('toast', '自定义列')">自定义列</span></div>
        <div class="twrap">
          <table>
            <thead><tr>
              <th style="width:56px">序号</th>
              <th style="width:110px">产品编码 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
              <th>产品名称 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
              <th style="width:64px">产品图片</th>
              <th style="width:140px">规格信息 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
              <th style="width:130px">最近派单日期 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
              <th style="width:100px">订单数量 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
              <th style="width:110px">待派单数量 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
              <th style="width:110px">已派单数量 <svg class="po-lock" viewBox="0 0 24 24"><path :d="LOCK" /></svg></th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, index) in dispatchData" :key="`${row.code}-${index}`">
                <td>{{ index + 1 }}</td><td class="blue">{{ row.code }}</td>
                <td class="blue">{{ row.name }}<span class="po-grid-icon" title="产品操作" @click="emit('toast', '产品操作')" /></td>
                <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
                <td>{{ row.spec || "无" }}</td><td>{{ row.recentDate }}</td><td>{{ row.qty }}</td>
                <td>{{ row.pending }}</td><td class="blue">{{ row.assigned }}</td>
              </tr>
              <tr v-if="!dispatchData.length"><td colspan="9"><div class="empty">暂无数据</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="tab === 'delivery'" class="pane on">
        <div class="sec po-sec-first">交货出库</div>
        <ProStatBar :items="[
          { label: '订单件数', value: s0 }, { label: '已交件数', value: s3 }, { label: '未交件数', value: s4 }
        ]" />
        <div class="po-custom-cols"><span class="link" @click="emit('toast', '自定义列')">自定义列</span></div>
        <div class="twrap">
          <table>
            <thead><tr>
              <th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th>
              <th style="width:64px">产品图片</th><th style="width:140px">规格信息</th>
              <th style="width:130px">最近出货日期</th><th style="width:100px">出货人</th>
              <th style="width:100px">订单件数</th><th style="width:100px">交货数量</th><th style="width:110px">待交货数量</th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, index) in deliveryData" :key="`${row.code}-${index}`">
                <td>{{ index + 1 }}</td><td class="blue">{{ row.code }}</td><td>{{ row.name }}</td>
                <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
                <td>{{ row.spec || "无" }}</td><td></td><td></td><td>{{ row.qty }}</td>
                <td class="blue">{{ row.shipped }}</td><td>{{ row.outstanding }}</td>
              </tr>
              <tr v-if="!deliveryData.length"><td colspan="10"><div class="empty">暂无数据</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="tab === 'cancel'" class="pane on">
        <div class="sec po-sec-first">取消信息</div>
        <ProStatBar :items="[
          { label: '订单总数', value: s0 }, { label: '取消数量', value: s1 }, { label: '取消后数量', value: s0 - s1 }
        ]" />
        <div class="po-custom-cols"><span class="link" @click="emit('toast', '自定义列')">自定义列</span></div>
        <div class="twrap">
          <table>
            <thead><tr>
              <th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th>
              <th style="width:64px">产品图片</th><th style="width:140px">规格信息</th>
              <th style="width:130px">最近取消日期</th><th style="width:100px">操作人</th>
              <th style="width:100px">订单数量</th><th style="width:100px">取消数量</th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="`${row.code}-${index}`">
                <td>{{ index + 1 }}</td><td class="blue">{{ row.code }}</td><td>{{ row.name }}</td>
                <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
                <td>{{ row.spec || "无" }}</td><td></td><td></td><td>{{ row.qty }}</td><td>0</td>
              </tr>
              <tr v-if="!rows.length"><td colspan="9"><div class="empty">暂无数据</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="tab === 'return'" class="pane on">
        <div class="sec po-sec-first">退货信息</div>
        <ProStatBar :items="[
          { label: '退货件数', value: s6 }, { label: '需要补货数', value: s6 },
          { label: '已补件数/未补件数', value: `0/${s7}`, width: 150 }, { label: '不补货', value: 0 }
        ]" />
        <div class="po-custom-cols"><span class="link" @click="emit('toast', '自定义列')">自定义列</span></div>
        <div class="twrap">
          <table>
            <thead><tr>
              <th style="width:56px">序号</th><th style="width:110px">产品编码</th><th>产品名称</th>
              <th style="width:64px">产品图片</th><th style="width:130px">规格信息</th>
              <th style="width:90px">订单数量</th><th style="width:90px">交货件数</th>
              <th style="width:90px">退货数量</th><th style="width:90px">需补件数</th>
              <th style="width:90px">已补件数</th><th style="width:100px">不补货数量</th><th style="width:70px">操作</th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="`${row.code}-${index}`">
                <td>{{ index + 1 }}</td><td class="blue">{{ row.code }}</td><td>{{ row.name }}</td>
                <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
                <td>{{ row.spec || "无" }}</td><td>{{ row.qty }}</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td>
                <td><a class="link" href="javascript:;" @click="emit('toast', '退货处理')">处理</a></td>
              </tr>
              <tr v-if="!rows.length"><td colspan="12"><div class="empty">暂无数据</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="tab === 'log'" class="pane on">
        <div class="sec po-sec-first">操作日志</div>
        <table v-if="order.logs?.length" class="po-log-table">
          <thead><tr>
            <th style="width:160px">操作时间</th><th style="width:100px">操作</th>
            <th style="width:200px">状态变化</th><th>意见/说明</th><th style="width:90px">操作人</th>
          </tr></thead>
          <tbody>
            <tr v-for="(log, index) in order.logs" :key="index">
              <td>{{ log.time }}</td><td>{{ log.action }}</td><td>{{ log.from }} → {{ log.to }}</td>
              <td>{{ log.opinion || "—" }}</td><td>{{ log.operator }}</td>
            </tr>
          </tbody>
        </table>
        <div v-else class="empty">暂无操作日志</div>
      </div>
    </div>
  </div>
</template>
