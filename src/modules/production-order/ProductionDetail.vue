<script setup>
import { computed, ref, watch } from "vue";
import ProStatBar from "../../components/data/ProStatBar.vue";
import ProductImage from "../../components/product/ProductImage.vue";
import { productUrl } from "../../core/router.js";
import ScheduleTaskTables from "./ScheduleTaskTables.vue";
import { num, stat, orderQty } from "../../domain/order-metrics.js";
import { customerNoOf } from "../../domain/customer-order.js";
import { deliveryRows, scheduleTasksOf, productionType, taskRemaining, taskFinishedGoods } from "../../domain/schedule-tasks.js";

const props = defineProps({
  order: { type: Object, default: null },
  workshopData: { type: Object, default: null }
});
const emit = defineEmits(["audit", "cancel-audit", "cancel-dispatch"]);

const tab = ref("base");
watch(() => props.order?.no, () => { tab.value = "base"; });

/* 详情页签（Tab）：只负责切换下方内容面板。 */
const TABS = [
  ["base", "基本信息"], ["dispatch", "安排信息"], ["delivery", "交货信息"],
  ["cancel", "取消信息"], ["return", "退货信息"], ["log", "操作日志"]
];
const total = computed(() => props.order ? orderQty(props.order) : 0);
const dispatched = computed(() => props.order?.production?.status === "已派发");
const tasks = computed(() => props.order ? scheduleTasksOf(props.order, props.workshopData) : []);
const deliveryData = computed(() => deliveryRows(props.order));
const s0 = computed(() => stat(props.order, 0));
const s1 = computed(() => stat(props.order, 1));
const s5 = computed(() => stat(props.order, 5));
const s6 = computed(() => stat(props.order, 6));
const s7 = computed(() => stat(props.order, 7));

function splitByShare(total, internal, external) {
  if (!total) return [0, 0];
  const sum = internal + external;
  const internalPart = sum > 0
    ? Math.min(total, Math.round(total * internal / sum))
    : Math.ceil(total / 2);
  return [internalPart, total - internalPart];
}

const dispatchStatusStats = computed(() => {
  const allTasks = tasks.value;
  const internalTasks = allTasks.filter((task) => productionType(task) === "内部生产");
  const externalTasks = allTasks.filter((task) => productionType(task) === "委外生产");
  const sumQty = (list) => list.reduce((sum, task) => sum + num(task.qty), 0);
  const sumDone = (list) => list.reduce((sum, task) => sum + num(task.done), 0);
  const sumRemaining = (list) => list.reduce((sum, task) => sum + taskRemaining(task), 0);
  const sumGoods = (list) => list.reduce((sum, task) => sum + taskFinishedGoods(task), 0);
  const internalScheduled = sumQty(internalTasks);
  const externalScheduled = sumQty(externalTasks);
  const scheduled = internalScheduled + externalScheduled;
  const internalDone = sumDone(internalTasks);
  const externalDone = sumDone(externalTasks);
  const internalGoods = sumGoods(internalTasks);
  const externalGoods = sumGoods(externalTasks);
  const internalRemaining = sumRemaining(internalTasks);
  const externalRemaining = sumRemaining(externalTasks);
  const cancelled = s1.value;
  const unarranged = Math.max(0, total.value - scheduled - cancelled);
  const [unarrangedInternal, unarrangedExternal] = splitByShare(unarranged, internalScheduled, externalScheduled);
  const [cancelInternal, cancelExternal] = splitByShare(cancelled, internalScheduled, externalScheduled);
  const over = s5.value;
  const [overInternal, overExternal] = splitByShare(over, internalScheduled, externalScheduled);
  return [
    { label: "订单量", value: total.value },
    {
      label: "已安排", value: scheduled,
      subs: [{ label: "已排产", value: internalScheduled }, { label: "已派发", value: externalScheduled }]
    },
    {
      label: "未安排", value: unarranged,
      subs: [{ label: "未排产", value: unarrangedInternal }, { label: "未派发", value: unarrangedExternal }]
    },
    {
      label: "取消安排", value: cancelled,
      subs: [{ label: "取消排产", value: cancelInternal }, { label: "取消派发", value: cancelExternal }]
    },
    {
      label: "已完成", value: internalDone + externalDone,
      subs: [{ label: "排产已完成", value: internalDone }, { label: "派发已交货", value: externalDone }]
    },
    {
      label: "总成品数", value: internalGoods + externalGoods,
      subs: [{ label: "排产成品数", value: internalGoods }, { label: "派发成品数", value: externalGoods }]
    },
    {
      label: "未完成", value: internalRemaining + externalRemaining,
      subs: [{ label: "排产未完成", value: internalRemaining }, { label: "派发未交货", value: externalRemaining }]
    },
    {
      label: "超交件数", value: over,
      subs: [{ label: "排产超交", value: overInternal }, { label: "派发超交", value: overExternal }]
    }
  ];
});

const arrangeStatusStats = computed(() => dispatchStatusStats.value.filter((item) => item.label !== "超交件数"));

const deliveryStatusStats = computed(() => {
  const shipped = deliveryData.value.reduce((sum, row) => sum + num(row.shipped), 0);
  const finished = dispatchStatusStats.value.find((item) => item.label === "总成品数");
  const over = dispatchStatusStats.value.find((item) => item.label === "超交件数");
  return [
    { label: "订单量", value: total.value },
    { label: "总已交数", value: shipped },
    { label: "总未交数", value: Math.max(0, total.value - shipped) },
    finished,
    over
  ].filter(Boolean);
});

const cancelStatusStats = computed(() => {
  const arranged = dispatchStatusStats.value.find((item) => item.label === "已安排");
  const cancelled = dispatchStatusStats.value.find((item) => item.label === "取消安排");
  const arrangedSubs = arranged?.subs || [];
  const internalScheduled = num(arrangedSubs.find((sub) => sub.label === "已排产")?.value);
  const externalScheduled = num(arrangedSubs.find((sub) => sub.label === "已派发")?.value);
  const cancelAfter = Math.max(0, s0.value - s1.value);
  const [cancelAfterInternal, cancelAfterExternal] = splitByShare(cancelAfter, internalScheduled, externalScheduled);
  return [
    arranged,
    cancelled,
    {
      label: "取消后数量",
      value: cancelAfter,
      subs: [
        { label: "取消后排产量", value: cancelAfterInternal },
        { label: "取消后派发量", value: cancelAfterExternal }
      ]
    }
  ].filter(Boolean);
});

const returnStatusStats = computed(() => {
  const arrangedSubs = dispatchStatusStats.value.find((item) => item.label === "已安排")?.subs || [];
  const internalScheduled = num(arrangedSubs.find((sub) => sub.label === "已排产")?.value);
  const externalScheduled = num(arrangedSubs.find((sub) => sub.label === "已派发")?.value);
  const split = (value) => {
    const [internal, external] = splitByShare(value, internalScheduled, externalScheduled);
    return { internal, external };
  };
  const returned = split(s6.value);
  const needReplenish = split(s6.value);
  const replenished = split(0);
  const unreplenished = split(s7.value);
  const noReplenish = split(0);
  return [
    {
      label: "退货数", value: s6.value,
      subs: [{ label: "排产退货", value: returned.internal }, { label: "派发退货", value: returned.external }]
    },
    {
      label: "需补货数", value: s6.value,
      subs: [{ label: "排产需补货数", value: needReplenish.internal }, { label: "派发需补货数", value: needReplenish.external }]
    },
    {
      label: "已补件数", value: 0,
      subs: [{ label: "排产已补件数", value: replenished.internal }, { label: "派发已补件数", value: replenished.external }]
    },
    {
      label: "未补件数", value: s7.value,
      subs: [{ label: "排产未补件数", value: unreplenished.internal }, { label: "派发未补件数", value: unreplenished.external }]
    },
    {
      label: "不补货", value: 0,
      subs: [{ label: "排产不补货", value: noReplenish.internal }, { label: "派发不补货", value: noReplenish.external }]
    }
  ];
});

const basicStatusStats = computed(() => {
  const merged = [
    ...dispatchStatusStats.value,
    ...deliveryStatusStats.value,
    ...cancelStatusStats.value,
    ...returnStatusStats.value
  ];
  const map = new Map();
  merged.forEach((item) => {
    if (item && !map.has(item.label)) map.set(item.label, item);
  });
  return [
    "订单量", "已安排", "未安排", "取消安排", "取消后数量",
    "总已交数", "总未交数", "已完成", "总成品数", "未完成", "超交件数",
    "退货数", "需补货数", "已补件数", "未补件数", "不补货"
  ].map((label) => map.get(label)).filter(Boolean);
});

const basicRows = computed(() => {
  const internalTasks = tasks.value.filter((task) => productionType(task) === "内部生产");
  const externalTasks = tasks.value.filter((task) => productionType(task) === "委外生产");
  return (props.order?.rows || []).map((row, index) => {
  const ordered = num(row.qty);
  const dispatchedQty = row.dispatchQty != null ? num(row.dispatchQty) : dispatched.value ? ordered : 0;
  const cancelled = num(row.cancelled);
  const shipped = num(row.shipped);
  const unshipped = Math.max(0, ordered - shipped);
  const arrangements = [internalTasks[index], externalTasks[index]]
    .filter((task) => task && task.no)
    .map((task) => ({
      no: task.no,
      kind: productionType(task) === "委外生产" ? "dispatch" : "workshop"
    }));
  return {
    ...row,
    customerNo: customerNoOf(props.order) || "/",
    dispatchNo: row.dispatchNo || props.order.production?.dispatchNo || props.order.no,
    arrangements,
    dispatchQty: dispatchedQty,
    unarrangedQty: Math.max(0, ordered - dispatchedQty - cancelled),
    cancelledQty: cancelled,
    cancelableQty: Math.max(0, ordered - cancelled - shipped),
    shippedQty: shipped,
    unshippedQty: unshipped,
    overShippedQty: num(row.overShipped),
    returnedQty: num(row.returned),
    replenishQty: num(row.replenishQty ?? row.replenished),
    replenishShippedQty: num(row.replenishShipped),
    deliveryStatus: row.deliveryStatus || props.order.delivery || (unshipped === 0 ? "已完成" : shipped > 0 ? "部分交货" : "未交货"),
    noReplenishQty: num(row.noReplenish),
    dueDate: row.due || props.order.due
  };
  });
});

function arrangementUrl(item) {
  const dispatch = item.kind === "dispatch";
  const slug = dispatch ? "sys-process" : "workshop-schedule-list";
  const param = dispatch ? "dispatchNo" : "scheduleNo";
  const page = dispatch ? "sys-process.html" : "workshop-schedule-list.html";
  try {
    if (window.parent && window.parent !== window && window.parent.location) {
      const u = new URL(window.parent.location.href);
      u.searchParams.set("p", slug);
      u.searchParams.delete("scheduleNo");
      u.searchParams.delete("dispatchNo");
      u.searchParams.set(param, item.no);
      return u.pathname + u.search + u.hash;
    }
  } catch (e) { /* 跨域时退回当前文档路径 */ }
  const base = location.pathname.replace(/\/pages\/[^/]*$/, "/");
  return base + "pages/" + page + "?" + param + "=" + encodeURIComponent(item.no);
}

function openArrange(item) {
  if (!item || !item.no) return;
  window.open(arrangementUrl(item), "_blank", "noopener");
}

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
    <!-- 页签栏（Tabs） -->
    <div class="tabs po-detail-tabs">
      <button v-for="[id, label] in TABS" :key="id" type="button" class="tab"
              :class="{ on: tab === id }" @click="tab = id">{{ label }}</button>
      <div class="acts po-detail-actions">
        <button v-for="action in actions" :key="action.id" type="button" class="btn sm" @click="act(action.id)">
          {{ action.label }}
        </button>
      </div>
    </div>

    <!-- 页签内容区；其中 .po-section-title 为页面/区块标题（Section title），不是页签 -->
    <div class="po-pane-scroll">
      <div v-show="tab === 'base'" class="pane on">
        <div class="sec po-section-title po-sec-first">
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
            ['发单对接人', order.contact || '—'], ['备注', order.note || '—'],
            ['创建人', order.creator || '—'], ['创建时间', order.createTime || '—'],
            ['更新人', order.updater || '—'], ['更新时间', order.updateTime || '—']
          ]" :key="field[0]">
            <label>{{ field[0] }}</label><b :class="{ 'po-key-value': field[0] === '系统单号' }" :title="field[1]">{{ field[1] }}</b>
          </div>
        </div>

        <div class="sec po-section-title po-sec-gap">订单状态</div>
        <ProStatBar :items="basicStatusStats" />

        <div class="sec po-section-title po-sec-gap">订单明细</div>
        <div class="twrap">
          <table style="min-width: 2250px">
            <thead><tr>
              <th style="width:56px">序号</th><th style="width:130px">客户单号</th>
              <th style="width:190px">安排单号</th><th style="width:110px">产品编码</th>
              <th>产品名称</th><th style="width:64px">产品图片</th>
              <th style="width:140px">规格信息</th><th style="width:130px">客户产品编码</th>
              <th style="width:90px">订单件数</th><th style="width:90px">已安排</th><th style="width:90px">未安排</th>
              <th style="width:90px">取消件数</th><th style="width:100px">可取消件数</th>
              <th style="width:90px">已交件数</th><th style="width:90px">未交件数</th>
              <th style="width:90px">超交件数</th><th style="width:90px">退货件数</th>
              <th style="width:90px">补货件数</th><th style="width:100px">补货已交数</th>
              <th style="width:100px">交货状态</th><th style="width:100px">不补货件数</th>
              <th style="width:130px">预计交货日期</th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, index) in basicRows" :key="`${row.code}-${index}`">
                <td>{{ index + 1 }}</td>
                <td>{{ row.customerNo }}</td>
                <td>
                  <div v-if="row.arrangements.length" class="po-arrange-links">
                    <button v-for="item in row.arrangements" :key="item.no" type="button"
                            class="po-arrange-link"
                            :title="item.kind === 'dispatch' ? '打开对应的工序派发记录' : '打开对应的车间排产记录'"
                            @click="openArrange(item)">{{ item.no }}</button>
                  </div>
                  <template v-else>{{ row.dispatchNo }}</template>
                </td>
                <td><a v-if="row.code && row.code !== '-'" class="po-product-link" :href="productUrl(row.code)" target="_blank" rel="noopener">{{ row.code }}</a><template v-else>{{ row.code }}</template></td>
                <td>{{ row.name }}</td>
                <td class="order-img"><ProductImage :code="row.code" :name="row.name" /></td>
                <td>{{ row.spec || "无" }}</td>
                <td>{{ row.custCode || "/" }}</td>
                <td>{{ row.qty }}</td><td>{{ row.dispatchQty }}</td><td>{{ row.unarrangedQty }}</td>
                <td>{{ row.cancelledQty }}</td><td>{{ row.cancelableQty }}</td>
                <td>{{ row.shippedQty }}</td><td>{{ row.unshippedQty }}</td>
                <td>{{ row.overShippedQty }}</td><td>{{ row.returnedQty }}</td>
                <td>{{ row.replenishQty }}</td><td>{{ row.replenishShippedQty }}</td>
                <td>{{ row.deliveryStatus }}</td><td>{{ row.noReplenishQty }}</td>
                <td>{{ row.dueDate }}</td>
              </tr>
              <tr v-if="!basicRows.length"><td colspan="22"><div class="empty">暂无数据</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-show="tab === 'dispatch'" class="pane on">
        <div class="sec po-section-title po-sec-first">订单状态</div>
        <ProStatBar :items="arrangeStatusStats" />
        <ScheduleTaskTables :order="order" :workshop-data="workshopData" />
      </div>

      <div v-show="tab === 'delivery'" class="pane on">
        <div class="sec po-section-title po-sec-first">订单状态</div>
        <ProStatBar :items="deliveryStatusStats" />
        <ScheduleTaskTables mode="delivery" :order="order" :workshop-data="workshopData" />
      </div>

      <div v-show="tab === 'cancel'" class="pane on">
        <div class="sec po-section-title po-sec-first">订单状态</div>
        <ProStatBar :items="cancelStatusStats" />
        <ScheduleTaskTables mode="cancel" :order="order" :workshop-data="workshopData" />
      </div>

      <div v-show="tab === 'return'" class="pane on">
        <div class="sec po-section-title po-sec-first">订单状态</div>
        <ProStatBar :items="returnStatusStats" />
        <ScheduleTaskTables mode="return" :order="order" :workshop-data="workshopData" />
      </div>

      <div v-show="tab === 'log'" class="pane on">
        <div class="sec po-section-title po-sec-first">操作日志</div>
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
