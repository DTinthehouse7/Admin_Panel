<script setup>
import { onBeforeUnmount, onMounted } from "vue";

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  width: { type: String, default: "460px" }
});
const emit = defineEmits(["close"]);

function onKeydown(event) {
  if (event.key === "Escape" && props.open) emit("close");
}
onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dlg-mask open" @mousedown.self="$emit('close')">
      <div class="dlg" :style="{ width }" role="dialog" aria-modal="true" :aria-label="title">
        <div class="dlg-head">
          <span>{{ title }}</span>
          <button type="button" class="dlg-close" aria-label="关闭" @click="$emit('close')">×</button>
        </div>
        <div class="dlg-body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="dlg-foot">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
