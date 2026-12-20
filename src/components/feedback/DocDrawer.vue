<script setup>
import { onBeforeUnmount, onMounted } from "vue";

const props = defineProps({
  open: { type: Boolean, default: false },
  doc: { type: Object, required: true }
});
const emit = defineEmits(["close"]);

function onKeydown(event) {
  if (event.key === "Escape" && props.open) emit("close");
}
onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));

function jump(id) {
  const el = document.getElementById("docd-" + id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}
</script>

<template>
  <Teleport to="body">
    <Transition name="docd">
      <div v-if="open" class="docd-host">
        <div class="docd-mask" @click="emit('close')"></div>
        <aside class="docd" role="dialog" aria-modal="true" :aria-label="doc.title + ' 说明文档'">
          <div class="docd-head">
            <div class="docd-head-main">
              <h3>{{ doc.title }}<span class="docd-badge">{{ doc.subtitle || "说明文档" }}</span></h3>
              <p class="docd-meta">
                <span v-if="doc.module">所属模块：{{ doc.module }}</span>
                <span v-if="doc.page">页面：{{ doc.page }}</span>
                <span v-if="doc.version">版本：{{ doc.version }}</span>
                <span v-if="doc.updated">更新：{{ doc.updated }}</span>
              </p>
            </div>
            <button type="button" class="docd-close" aria-label="关闭" @click="emit('close')">×</button>
          </div>

          <div v-if="doc.note" class="docd-note">{{ doc.note }}</div>

          <nav class="docd-toc" aria-label="章节导航">
            <button v-for="(sec, index) in doc.sections" :key="sec.id" type="button" @click="jump(sec.id)">
              {{ index + 1 }}. {{ sec.title }}
            </button>
          </nav>

          <div class="docd-body">
            <section v-for="(sec, index) in doc.sections" :id="'docd-' + sec.id" :key="sec.id" class="docd-sec">
              <h4><i>{{ index + 1 }}</i>{{ sec.title }}</h4>
              <p v-if="sec.desc" class="docd-desc">{{ sec.desc }}</p>

              <ul v-if="sec.kind === 'list'" class="docd-list">
                <li v-for="(item, i) in sec.items" :key="i" :class="{ empty: item.startsWith('（') }">{{ item }}</li>
              </ul>

              <div v-else-if="sec.kind === 'table'" class="docd-table-wrap">
                <table class="docd-table">
                  <thead>
                    <tr><th v-for="col in sec.columns" :key="col">{{ col }}</th></tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, r) in sec.rows" :key="r">
                      <td v-for="(cell, c) in row" :key="c">{{ cell }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div v-else class="docd-placeholder">{{ sec.placeholder || "（内容待补充）" }}</div>
            </section>
            <div class="docd-foot">本文档为框架稿，用于确认章节结构与呈现形式。</div>
          </div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.docd-host { position: fixed; inset: 0; z-index: 120; }
.docd-mask { position: absolute; inset: 0; background: rgba(20, 23, 26, .35); }
.docd {
  position: absolute; top: 0; right: 0; bottom: 0;
  width: 620px; max-width: 94vw;
  display: flex; flex-direction: column;
  background: #fff;
  box-shadow: -10px 0 30px rgba(20, 23, 26, .18);
}
.docd-head {
  flex: 0 0 auto; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding: 16px 20px 12px; border-bottom: 1px solid #e6e9ec;
}
.docd-head h3 { margin: 0; font-size: 16px; font-weight: 600; color: #2b3036; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.docd-badge {
  font-size: 11px; font-weight: 400; color: #0569a8; background: #eaf6fc;
  border: 1px solid #cce8f7; border-radius: 2px; padding: 1px 6px; line-height: 18px;
}
.docd-meta { margin: 6px 0 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 11.5px; color: #6c747f; }
.docd-close {
  flex: none; width: 28px; height: 28px; border: 0; background: transparent; cursor: pointer;
  color: #6c747f; font-size: 20px; line-height: 1;
}
.docd-close:hover { color: #2b3036; }
.docd-note {
  flex: 0 0 auto; margin: 10px 20px 0; padding: 7px 10px;
  background: #f7f8fa; border: 1px solid #e6e9ec; border-radius: 2px;
  color: #6c747f; font-size: 12px; line-height: 1.6;
}
.docd-toc {
  flex: 0 0 auto; display: flex; flex-wrap: wrap; gap: 6px;
  padding: 12px 20px 10px; border-bottom: 1px solid #eef0f4;
}
.docd-toc button {
  border: 1px solid #d4d9df; background: #fff; color: #4b5158;
  border-radius: 2px; padding: 2px 8px; font-size: 11.5px; line-height: 20px; cursor: pointer;
}
.docd-toc button:hover { color: #038cd4; border-color: #8dd0f0; background: #f5fbfe; }
.docd-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 16px 20px 26px; }
.docd-sec { margin-bottom: 20px; scroll-margin-top: 12px; }
.docd-sec h4 {
  display: flex; align-items: center; gap: 8px; margin: 0 0 8px;
  font-size: 13.5px; font-weight: 600; color: #2b3036;
}
.docd-sec h4 i {
  flex: none; width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center;
  font-style: normal; font-size: 11px; font-weight: 600; color: #fff; background: #038cd4; border-radius: 2px;
}
.docd-desc { margin: 0 0 8px; font-size: 12px; color: #6c747f; line-height: 1.7; }
.docd-placeholder {
  border: 1px dashed #d4d9df; border-radius: 2px; background: #f7f8fa;
  color: #848c95; font-size: 12px; padding: 18px 12px; text-align: center;
}
.docd-list { margin: 0; padding: 0; list-style: none; border: 1px solid #e6e9ec; border-radius: 2px; }
.docd-list li { padding: 7px 10px; border-bottom: 1px solid #eef0f4; font-size: 12px; color: #2b3036; line-height: 1.6; }
.docd-list li:last-child { border-bottom: 0; }
.docd-list li.empty { color: #848c95; background: #f7f8fa; }
.docd-table-wrap { overflow-x: auto; border: 1px solid #e6e9ec; border-radius: 2px; }
.docd-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.docd-table th, .docd-table td {
  border-right: 1px solid #eef0f4; border-bottom: 1px solid #eef0f4;
  padding: 7px 8px; text-align: left; vertical-align: top; color: #2b3036;
}
.docd-table th:last-child, .docd-table td:last-child { border-right: 0; }
.docd-table tbody tr:last-child td { border-bottom: 0; }
.docd-table th { background: #f7f8fa; color: #4b5158; font-weight: 600; white-space: nowrap; }
.docd-foot { margin-top: 8px; font-size: 11.5px; color: #848c95; }

.docd-enter-active, .docd-leave-active { transition: opacity .22s ease; }
.docd-enter-from, .docd-leave-to { opacity: 0; }
.docd-enter-active .docd, .docd-leave-active .docd { transition: transform .24s ease; }
.docd-enter-from .docd, .docd-leave-to .docd { transform: translateX(100%); }
</style>
