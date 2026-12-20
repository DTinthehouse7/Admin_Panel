<script setup>
import { computed, ref, watch } from "vue";
import ProModal from "../../components/feedback/ProModal.vue";

const props = defineProps({
  open: Boolean,
  sheet: { type: Object, default: () => ({ rows: [] }) },
  order: { type: Object, default: null }
});
const emit = defineEmits(["close", "toast"]);

const to = ref("");
const cc = ref("");
const subject = ref("");
const attachment = ref(true);
const bodyRef = ref(null);

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

const sheetCode = computed(() => {
  const firstNo = (props.sheet?.rows || []).find((row) => row.no && row.no !== "—")?.no;
  return firstNo || props.sheet?.batchNo || props.order?.no || "生产订单";
});

const senderEmail = computed(() => {
  return props.order?.senderEmail || props.order?.creatorEmail || "demo@anshihua.com";
});

const attachmentName = computed(() => `生产订单(${sheetCode.value}).pdf`);

const bodyHtml = computed(() => {
  const sheet = props.sheet || { rows: [] };
  const rows = (sheet.rows || []).map((row) => `
    <tr>
      <td>${esc(row.index)}</td>
      <td>${esc(row.code)}</td>
      <td>${esc(row.name)}</td>
      <td>${esc(row.spec)}</td>
      <td>${esc(row.qty)}</td>
      <td>${esc(row.minWeight)}-${esc(row.maxWeight)}</td>
      <td>${esc(row.avgWeight)}</td>
      <td>${esc(row.purity)}</td>
      <td>${esc(row.expectedGold)}</td>
      <td>${esc(row.craft)}</td>
      <td>${esc(row.no)}</td>
      <td>${esc(row.due)}</td>
      <td>${esc(sheet.dispatcher || "—")}</td>
      <td>${esc(row.remark || "")}</td>
    </tr>`).join("");
  return `
    <h2>生产订单</h2>
    <div class="po-mail-meta">
      <span>加工商：${esc(sheet.partner || "—")}</span>
      <span>合计：${esc(sheet.qtyTotal || 0)}件</span>
      <span>预计用金：${esc(sheet.expectedGold || 0)}克</span>
      <span>制单日：${esc(sheet.dispatchDate || "—")}</span>
    </div>
    <table class="po-mail-table">
      <thead>
        <tr>
          <th>序号</th><th>产品编号</th><th>产品名称</th><th>规格信息</th><th>数量</th>
          <th>克重范围(克)</th><th>均重</th><th>成色标准</th><th>预计用金(克)</th>
          <th>产品工艺</th><th>订单号</th><th>交货日期</th><th>制单人</th><th>备注</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="14">暂无数据</td></tr>'}</tbody>
    </table>`;
});

watch(() => [props.open, sheetCode.value], () => {
  if (props.open) {
    subject.value = `生产订单(${sheetCode.value})`;
    to.value = "";
    cc.value = "";
    attachment.value = true;
  }
}, { immediate: true });

function format(command, value) {
  if (bodyRef.value) bodyRef.value.focus();
  try {
    document.execCommand(command, false, value);
  } catch (error) {
    /* 浏览器不支持时忽略 */
  }
}

function fontSizeChange(event) {
  const map = { "12pt": "3", "14pt": "4", "16pt": "5" };
  format("fontSize", map[event.target.value] || "3");
}

function submit() {
  if (!to.value.trim()) return emit("toast", "请选择接收邮箱");
  emit("toast", "邮件已发送（原型演示）");
  emit("close");
}
</script>

<template>
  <ProModal :open="open" title="发邮件" width="min(1000px, calc(100vw - 70px))" @close="emit('close')">
    <div class="po-mail">
      <div class="po-mail-fields">
        <div class="po-mail-row">
          <label>发送邮箱：</label>
          <span class="po-mail-sender">{{ senderEmail }}</span>
        </div>
        <div class="po-mail-row">
          <label>接收邮箱：</label>
          <input v-model="to" placeholder="请选择接收邮箱">
        </div>
        <div class="po-mail-row">
          <label>抄送邮箱：</label>
          <input v-model="cc" placeholder="请选择抄送邮箱">
        </div>
        <div class="po-mail-row">
          <label>主题：</label>
          <input v-model="subject" placeholder="请输入邮件主题">
        </div>
        <div class="po-mail-row po-mail-attach-row">
          <label>附件：</label>
          <div v-if="attachment" class="po-mail-attachment">
            <span class="po-mail-file-icon" aria-hidden="true">
              <svg viewBox="0 0 40 46">
                <path d="M6 3h20l8 8v32H6V3Z" fill="#8aa4b8"/>
                <path d="M26 3v8h8" fill="#b8cbd9"/>
                <path d="M12 20h16M12 26h16M12 32h10" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </span>
            <div class="po-mail-file-info">
              <div class="po-mail-file-name">
                {{ attachmentName }}
                <button type="button" aria-label="移除附件" @click="attachment = false">×</button>
              </div>
              <div class="po-mail-file-size">文件大小：195KB</div>
            </div>
          </div>
          <button v-else type="button" class="po-link-btn" @click="attachment = true">重新添加 {{ attachmentName }}</button>
        </div>
      </div>

      <div class="po-mail-editor">
        <div class="po-mail-toolbar">
          <select class="po-mail-size" value="12pt" @change="fontSizeChange">
            <option value="12pt">12 pt</option>
            <option value="14pt">14 pt</option>
            <option value="16pt">16 pt</option>
          </select>
          <span class="po-mail-sep" />
          <button type="button" title="加粗" @mousedown.prevent="format('bold')"><b>B</b></button>
          <button type="button" title="斜体" @mousedown.prevent="format('italic')"><i>I</i></button>
          <button type="button" title="下划线" @mousedown.prevent="format('underline')"><u>U</u></button>
          <button type="button" title="删除线" @mousedown.prevent="format('strikeThrough')"><s>S</s></button>
          <span class="po-mail-sep" />
          <button type="button" title="无序列表" @mousedown.prevent="format('insertUnorderedList')"><b>•≡</b></button>
          <button type="button" title="有序列表" @mousedown.prevent="format('insertOrderedList')"><b>1≡</b></button>
          <span class="po-mail-sep" />
          <button type="button" title="左对齐" @mousedown.prevent="format('justifyLeft')">
            <svg viewBox="0 0 16 16"><path d="M2 3h12M2 6h8M2 9h12M2 12h8"/></svg>
          </button>
          <button type="button" title="居中" @mousedown.prevent="format('justifyCenter')">
            <svg viewBox="0 0 16 16"><path d="M2 3h12M4 6h8M2 9h12M4 12h8"/></svg>
          </button>
          <button type="button" title="右对齐" @mousedown.prevent="format('justifyRight')">
            <svg viewBox="0 0 16 16"><path d="M2 3h12M6 6h8M2 9h12M6 12h8"/></svg>
          </button>
          <span class="po-mail-sep" />
          <button type="button" title="减少缩进" @mousedown.prevent="format('outdent')">
            <svg viewBox="0 0 16 16"><path d="M6 3h8M6 6h8M6 9h8M6 12h8M2 5l2 2-2 2"/></svg>
          </button>
          <button type="button" title="增加缩进" @mousedown.prevent="format('indent')">
            <svg viewBox="0 0 16 16"><path d="M6 3h8M6 6h8M6 9h8M6 12h8M2 5l2 2-2 2"/></svg>
          </button>
        </div>
        <div ref="bodyRef" class="po-mail-body" contenteditable="true" v-html="bodyHtml" />
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">取消</button>
      <button type="button" class="btn primary" @click="submit">确定</button>
    </template>
  </ProModal>
</template>
