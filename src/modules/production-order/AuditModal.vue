<script setup>
import { computed, ref, watch } from "vue";
import ProModal from "../../components/feedback/ProModal.vue";

const props = defineProps({
  open: Boolean,
  kind: { type: String, default: "audit" }
});
const emit = defineEmits(["close", "confirm"]);
const pass = ref(true);
const opinion = ref("");

watch(() => props.open, (open) => {
  if (open) {
    pass.value = true;
    opinion.value = "";
  }
});

const title = computed(() => props.kind === "cancelAudit" ? "取消审核提示" : "审核提示");
</script>

<template>
  <ProModal :open="open" :title="title" @close="emit('close')">
    <div class="dlg-sec">审核结果</div>
    <div class="quick-radio">
      <label><input v-model="pass" type="radio" :value="true">通过</label>
      <label><input v-model="pass" type="radio" :value="false">不通过</label>
    </div>
    <div class="dlg-sec">审核处理</div>
    <textarea v-model="opinion" placeholder="请输入不通过原因（选填）" />
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">关闭</button>
      <button type="button" class="btn primary" @click="emit('confirm', { pass, opinion })">确定</button>
    </template>
  </ProModal>
</template>
