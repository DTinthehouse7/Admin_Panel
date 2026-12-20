<script setup>
import ProModal from "../../components/feedback/ProModal.vue";

const props = defineProps({
  open: Boolean,
  fileName: { type: String, default: "生产订单.pdf" }
});
const emit = defineEmits(["close", "toast"]);

function download() {
  emit("toast", `已下载 ${props.fileName}（原型演示）`);
}

function share(app) {
  const label = app === "wechat" ? "微信" : "钉钉";
  emit("toast", `已调起${label}分享（原型演示）`);
}
</script>

<template>
  <ProModal :open="open" title="分享文件" width="340px" @close="emit('close')">
    <div class="po-share">
      <ol>
        <li>先下载生产单 <button type="button" class="po-share-download" @click="download">下载</button></li>
        <li>点击下面的分享按钮调起对应的应用（微信/钉钉）</li>
        <li>把下载好的pdf文件复制拖拽到聊天窗口发送</li>
      </ol>
    </div>
    <template #footer>
      <div class="po-share-actions">
        <button type="button" class="btn po-share-wechat" @click="share('wechat')">微信分享</button>
        <button type="button" class="btn po-share-dingtalk" @click="share('dingtalk')">钉钉分享</button>
      </div>
    </template>
  </ProModal>
</template>
