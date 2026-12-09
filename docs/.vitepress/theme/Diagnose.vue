<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ lang?: 'zh' | 'en' }>()
const zh = computed(() => props.lang !== 'en')

const input = ref('')
const loading = ref(false)
const error = ref('')
const result = ref<any>(null)

const copy = computed(() =>
  zh.value
    ? {
        placeholder: '输入域名，例如 example.com',
        button: '开始诊断',
        running: '正在抓取…',
        hint: '免费、无需登录。以 GPTBot 的身份发一次真实请求，看它到底能拿到什么。',
        empty: '只发 GET，8 秒超时，不执行 JavaScript——和 AI 爬虫看到的一样。',
        grade: '评分',
        next: '下一步该做什么',
        api: '也可以用命令行调用：',
        errPrefix: '诊断失败：'
      }
    : {
        placeholder: 'Enter a domain, e.g. example.com',
        button: 'Run diagnostic',
        running: 'Fetching…',
        hint: 'Free, no login. One real request as GPTBot, so you see exactly what it gets.',
        empty: 'GET only, 8 second timeout, no JavaScript execution — the same view an AI crawler has.',
        grade: 'Score',
        next: 'What to fix first',
        api: 'Or call it from the command line:',
        errPrefix: 'Diagnostic failed: '
      }
)

const statusColor = (s: string) =>
  s === 'pass' ? 'var(--vp-c-green-1, #10b981)' : s === 'warn' ? 'var(--vp-c-yellow-1, #f59e0b)' : 'var(--vp-c-red-1, #ef4444)'

const gradeColor = computed(() => {
  const g = result.value?.grade
  return g === 'A' ? '#10b981' : g === 'B' ? '#22c55e' : g === 'C' ? '#f59e0b' : g === 'D' ? '#f97316' : '#ef4444'
})

async function run() {
  const target = input.value.trim()
  if (!target || loading.value) return
  loading.value = true
  error.value = ''
  result.value = null
  try {
    const res = await fetch(`/api/diagnose?url=${encodeURIComponent(target)}&lang=${zh.value ? 'zh' : 'en'}`)
    const body = await res.json()
    if (!res.ok) throw new Error(body.message || body.error || `HTTP ${res.status}`)
    result.value = body
  } catch (e: any) {
    error.value = (e?.message || String(e)).replace(/^Diagnostic failed:\s*/, '')
  } finally {
    loading.value = false
  }
}

const sample = () => {
  input.value = 'example.com'
}
</script>

<template>
  <div class="dw-diagnose">
    <form class="dw-form" @submit.prevent="run">
      <input
        v-model="input"
        class="dw-input"
        type="text"
        :placeholder="copy.placeholder"
        :disabled="loading"
        spellcheck="false"
        autocomplete="off"
      />
      <button class="dw-btn" type="submit" :disabled="loading || !input.trim()">
        {{ loading ? copy.running : copy.button }}
      </button>
    </form>

    <p class="dw-hint">{{ copy.hint }}</p>

    <p v-if="error" class="dw-error">{{ copy.errPrefix }}{{ error }}</p>

    <div v-if="result" class="dw-result">
      <div class="dw-score">
        <div class="dw-grade" :style="{ color: gradeColor }">{{ result.grade }}</div>
        <div class="dw-num">
          <span class="dw-big">{{ result.score }}</span><span class="dw-small">/100</span>
        </div>
        <div class="dw-target">{{ result.origin }}</div>
      </div>

      <p class="dw-verdict">{{ result.verdict[zh ? 'zh' : 'en'] }}</p>

      <ul class="dw-dims">
        <li v-for="d in result.dimensions" :key="d.id">
          <div class="dw-dim-head">
            <span class="dw-dim-name">{{ d.label[zh ? 'zh' : 'en'] }}</span>
            <span class="dw-dim-score" :style="{ color: statusColor(d.status) }">{{ d.score }}</span>
          </div>
          <div class="dw-bar">
            <span :style="{ width: d.score + '%', background: statusColor(d.status) }"></span>
          </div>
          <p class="dw-note" v-for="(n, i) in d.notes" :key="i">{{ n[zh ? 'zh' : 'en'] }}</p>
        </li>
      </ul>

      <div class="dw-next">
        <h3>{{ copy.next }}</h3>
        <ol>
          <li v-for="(n, i) in result.next" :key="i">{{ n[zh ? 'zh' : 'en'] }}</li>
        </ol>
      </div>

      <p class="dw-api">
        {{ copy.api }}
        <code>curl -s "https://dotwellknown.io/api/diagnose?url={{ result.origin }}&lang={{ zh ? 'zh' : 'en' }}"</code>
      </p>
    </div>

    <p v-else-if="!loading" class="dw-empty">{{ copy.empty }}</p>
  </div>
</template>

<style scoped>
.dw-diagnose {
  margin: 24px 0;
}
.dw-form {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.dw-input {
  flex: 1 1 260px;
  min-width: 0;
  padding: 10px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 15px;
  font-family: var(--vp-font-family-mono), monospace;
}
.dw-input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}
.dw-btn {
  padding: 10px 20px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s;
}
.dw-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.dw-hint,
.dw-empty {
  margin-top: 10px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.dw-error {
  margin-top: 12px;
  color: var(--vp-c-red-1);
  font-size: 14px;
}
.dw-result {
  margin-top: 22px;
}
.dw-score {
  display: flex;
  align-items: baseline;
  gap: 12px;
  flex-wrap: wrap;
}
.dw-grade {
  font-size: 34px;
  font-weight: 800;
  line-height: 1;
}
.dw-num .dw-big {
  font-size: 34px;
  font-weight: 800;
}
.dw-num .dw-small {
  font-size: 15px;
  color: var(--vp-c-text-3);
}
.dw-target {
  font-family: var(--vp-font-family-mono), monospace;
  font-size: 13px;
  color: var(--vp-c-text-2);
}
.dw-verdict {
  margin: 12px 0 18px;
  font-size: 15px;
  line-height: 1.6;
  color: var(--vp-c-text-1);
}
.dw-dims {
  list-style: none;
  padding: 0;
  margin: 0;
}
.dw-dims li {
  padding: 12px 0;
  border-top: 1px solid var(--vp-c-divider);
}
.dw-dim-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 14px;
}
.dw-dim-name {
  font-weight: 600;
}
.dw-dim-score {
  font-family: var(--vp-font-family-mono), monospace;
  font-weight: 700;
}
.dw-bar {
  height: 4px;
  border-radius: 2px;
  background: var(--vp-c-divider);
  margin: 8px 0;
  overflow: hidden;
}
.dw-bar span {
  display: block;
  height: 100%;
  border-radius: 2px;
  transition: width 0.4s ease;
}
.dw-note {
  margin: 4px 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
  line-height: 1.6;
}
.dw-next h3 {
  margin: 24px 0 8px;
  font-size: 15px;
}
.dw-next ol {
  margin: 0;
  padding-left: 20px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--vp-c-text-1);
}
.dw-api {
  margin-top: 20px;
  font-size: 12px;
  color: var(--vp-c-text-3);
  word-break: break-all;
}
.dw-api code {
  font-size: 12px;
}
</style>
