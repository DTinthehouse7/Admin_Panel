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
      <div v-if="item.subs && item.subs.length" class="stat-subs">
        <div v-for="sub in item.subs" :key="sub.label" class="stat-sub">
          <span>{{ sub.label }}</span><b>{{ sub.value }}</b>
        </div>
      </div>
    </div>
  </div>
</template>
