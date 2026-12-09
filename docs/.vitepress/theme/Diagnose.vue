<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{ lang?: 'zh' | 'en' }>()
const zh = computed(() => props.lang !== 'en')

const input = ref('')
const loading = ref(false)
const error = ref('')
const result = ref<any>(null)

/* ---- 订阅登记：只登记，扫描与出报告在后台 ---- */
const email = ref('')
const subDomain = ref('')
const subState = ref<'idle' | 'loading' | 'done' | 'error'>('idle')
const subError = ref('')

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
        errPrefix: '诊断失败：',
        subTitle: '定期检测报告',
        subDesc: '留下邮箱，后台会按周重新扫一遍这个域名，把完整的 PDF 报告发给你。这里只登记，不发营销邮件。',
        subDomain: '要检测的域名',
        subEmail: '你的邮箱',
        subButton: '登记接收报告',
        subSending: '提交中…',
        subDone: '已登记。报告会发到',
        subPrivacy: '每封报告底部都有退订链接，点一下就停。登记邮箱仅用于发送报告。',
        subErr: '登记失败：'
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
        errPrefix: 'Diagnostic failed: ',
        subTitle: 'Recurring report by email',
        subDesc: 'Leave an email and we re-scan this domain weekly, sending the full report as a PDF. This form only registers the address — no marketing mail.',
        subDomain: 'Domain to watch',
        subEmail: 'Your email',
        subButton: 'Send me the report',
        subSending: 'Submitting…',
        subDone: 'Registered. The report goes to',
        subPrivacy: 'Every report has a one-click unsubscribe link. The address is used for reports only.',
        subErr: 'Registration failed: '
      }
)

/* 诊断目标一变，订阅框里的域名跟着走，除非用户已经自己改过 */
let lastTarget = ''
watch(input, (v) => {
  if (!subDomain.value || subDomain.value === lastTarget) {
    subDomain.value = v
    lastTarget = v
  }
})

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

async function subscribe() {
  const mail = email.value.trim()
  const target = subDomain.value.trim()
  if (!mail || !target || subState.value === 'loading') return
  subState.value = 'loading'
  subError.value = ''
  try {
    const res = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: mail,
        domain: target,
        lang: zh.value ? 'zh' : 'en',
        interval: 'weekly',
        score: result.value?.score ?? null,
        grade: result.value?.grade ?? null
      })
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok || !body.ok) {
      throw new Error(body.message || body.error || `HTTP ${res.status}`)
    }
    subState.value = 'done'
  } catch (e: any) {
    subError.value = (e?.message || String(e)).replace(/^Registration failed:\s*/, '')
    subState.value = 'error'
  }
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

    <section class="dw-sub">
      <h3 class="dw-sub-title">{{ copy.subTitle }}</h3>
      <p class="dw-sub-desc">{{ copy.subDesc }}</p>

      <div v-if="subState === 'done'" class="dw-sub-done">
        {{ copy.subDone }} <strong>{{ email.trim() }}</strong>
      </div>

      <form v-else class="dw-form" @submit.prevent="subscribe">
        <input
          v-model="subDomain"
          class="dw-input dw-input-domain"
          type="text"
          :placeholder="copy.subDomain"
          :disabled="subState === 'loading'"
          spellcheck="false"
          autocomplete="off"
          aria-label="domain"
        />
        <input
          v-model="email"
          class="dw-input"
          type="email"
          :placeholder="copy.subEmail"
          :disabled="subState === 'loading'"
          autocomplete="email"
          aria-label="email"
        />
        <button class="dw-btn" type="submit" :disabled="subState === 'loading' || !email.trim() || !subDomain.trim()">
          {{ subState === 'loading' ? copy.subSending : copy.subButton }}
        </button>
      </form>

      <p v-if="subError" class="dw-error">{{ copy.subErr }}{{ subError }}</p>
      <p class="dw-sub-privacy">{{ copy.subPrivacy }}</p>
    </section>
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
.dw-sub {
  margin-top: 32px;
  padding-top: 22px;
  border-top: 1px solid var(--vp-c-divider);
}
.dw-sub-title {
  margin: 0 0 6px;
  font-size: 16px;
  font-weight: 600;
}
.dw-sub-desc {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--vp-c-text-2);
}
.dw-input-domain {
  flex: 1 1 160px;
}
.dw-sub-done {
  padding: 10px 14px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  background: var(--vp-c-brand-soft);
  font-size: 14px;
  color: var(--vp-c-text-1);
}
.dw-sub-privacy {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--vp-c-text-3);
}
</style>
