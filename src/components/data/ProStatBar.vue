<script setup>
defineProps({
  items: { type: Array, default: () => [] },
  compact: Boolean
});
</script>

<template>
  <div class="stats" :class="{ compact }">
    <div v-for="item in items" :key="item.label" class="stat" :style="item.width ? { flex: `0 0 ${item.width}px` } : undefined">
      <b><slot name="value" :item="item">{{ item.value }}</slot></b>
      <span>{{ item.label }}</span>
    </div>
  </div>
</template>
