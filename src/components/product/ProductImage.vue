<script setup>
import { computed } from "vue";

const props = defineProps({
  code: { type: String, default: "" },
  name: { type: String, default: "" }
});

const html = computed(() => window.RecordCard?.productImage(props.code, props.name) || '<span class="order-thumb order-thumb-missing"></span>');
</script>

<template>
  <span class="product-image-cell" v-html="html" />
</template>
