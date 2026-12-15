<template>
  <dialog
    ref="book"
    class="diary-book"
    aria-label="日记"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
    @keydown.left.prevent="turn(-1)"
    @keydown.right.prevent="turn(1)"
  >
    <div class="spread">
      <aside class="index">
        <h2>
          <FontAwesomeIcon icon="book" />
          <span :title="assistant">{{ assistant }}的日记</span>
        </h2>
        <div class="filters" role="group" aria-label="日记分类">
          <button
            v-for="item in filters"
            :key="item.label"
            type="button"
            :aria-pressed="filter === item.kind"
            :disabled="item.kind === 'diary' && locked"
            @click="filter = item.kind"
          >
            <FontAwesomeIcon v-if="item.kind === 'diary' && locked" icon="lock" />
            {{ item.label }}
          </button>
        </div>
        <p v-if="locked" class="unlock">好感度超过 {{ diaryLoveThreshold }} 后可读助手手记</p>
        <div ref="list" class="entries" aria-label="日记目录">
          <button
            v-for="(entry, position) in page?.data"
            :key="entry.day + entry.kind"
            type="button"
            class="entry"
            :aria-current="position === selected ? 'page' : undefined"
            @click="select(position)"
          >
            <span class="date">{{ entry.day.replaceAll('-', '.') }}</span>
            <span class="label">
              <FontAwesomeIcon :icon="entry.kind === 'note' ? 'sticky-note' : 'pen'" />
              {{ entry.kind === 'note' ? '夜间便签' : '助手手记' }}
            </span>
            <span class="preview">{{ entry.summary.slice(0, 72) }}</span>
          </button>
          <p v-if="!loading && !error && !current" class="no-entries">这里还没有记录</p>
        </div>
        <div v-if="page && page.total > limit" class="page-picker">
          <button
            aria-label="上一页目录"
            type="button"
            :disabled="!page.offset || loading"
            @click="load(page.offset - limit)"
          >
            <FontAwesomeIcon icon="chevron-right" :rotation="180" />
          </button>
          <span>{{ page.offset / limit + 1 }} / {{ Math.ceil(page.total / limit) }}</span>
          <button
            aria-label="下一页目录"
            type="button"
            :disabled="page.offset + limit >= page.total || loading"
            @click="load(page.offset + limit)"
          >
            <FontAwesomeIcon icon="chevron-right" />
          </button>
        </div>
      </aside>
      <section class="paper" aria-live="polite">
        <button
          autofocus
          class="close"
          type="button"
          aria-label="关闭日记"
          title="关闭日记（Esc）"
          @click="emit('close')"
        >
          <FontAwesomeIcon icon="xmark" />
        </button>
        <div v-if="loading" class="status">正在翻开日记…</div>
        <div v-else-if="error" class="status">
          <h3>暂时无法读取日记</h3>
          <p>{{ error }}</p>
          <button class="retry" type="button" @click="load(retryOffset)">重试</button>
        </div>
        <template v-else-if="current && page">
          <article :key="current.day + current.kind">
            <time :datetime="current.day">{{ formatDay(current.day) }}</time>
            <h3>{{ current.kind === 'note' ? '夜间便签' : '助手手记' }}</h3>
            <div class="writing" tabindex="0" aria-label="日记正文">{{ current.summary }}</div>
          </article>
          <footer>
            <button type="button" :disabled="!index" title="上一篇（←）" @click="turn(-1)">
              <FontAwesomeIcon icon="chevron-right" :rotation="180" /> 上一篇
            </button>
            <span>{{ index + 1 }} / {{ page.total }}</span>
            <button
              type="button"
              :disabled="index + 1 >= page.total"
              title="下一篇（→）"
              @click="turn(1)"
            >
              下一篇 <FontAwesomeIcon icon="chevron-right" />
            </button>
          </footer>
        </template>
        <div v-else class="status">
          <svg width="148" height="116" viewBox="0 0 148 116" fill="none" aria-hidden="true">
            <ellipse cx="74" cy="100" rx="52" ry="5" fill="#f3e4e3" />
            <path d="M96 19a28 28 0 1 0 35 33 33 33 0 0 1-35-33Z" fill="#ffe4ac" />
            <path
              d="m118 13 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM22 33l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
              fill="#f7ad87"
            />
            <g transform="rotate(-8 69 67)">
              <rect x="29" y="44" width="80" height="51" rx="6" fill="#ef91a7" />
              <rect
                x="39"
                y="24"
                width="60"
                height="60"
                rx="4"
                fill="white"
                stroke="#edc3bc"
                stroke-width="2"
              />
              <path
                d="M48 36h21m-21 9h42m-42 9h32"
                stroke="#efbcba"
                stroke-width="2.5"
                stroke-linecap="round"
              />
              <path d="M29 49 69 76 109 49v40q0 6-6 6H35q-6 0-6-6Z" fill="#ffc2ce" />
              <path d="m31 92 34-24q4-3 8 0l34 24q-1 3-5 3H36q-4 0-5-3Z" fill="#ffaabc" />
              <path d="M69 78c-17-9-7-17 0-11 7-6 17 2 0 11" fill="white" />
            </g>
          </svg>
          <h3>{{ filter === 'diary' ? '还没有手记' : '留一页给今晚' }}</h3>
          <p v-if="filter === 'diary'">
            开启长期记忆后，多聊几轮。第二天再来聊天时，助手会整理前一天的回忆。
          </p>
          <p v-else>夜里点开房间的便签。<br />聊完后存进日记，就能在这里重读。</p>
        </div>
      </section>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { diaryLoveThreshold, type DiaryKind, type DiaryPage } from '@shared/types/desktopRuntime'

const props = defineProps<{ visible: boolean; assistant: string; love: number }>()
const emit = defineEmits<{ close: [] }>()
const filters = [
  { label: '全部', kind: undefined },
  { label: '便签', kind: 'note' },
  { label: '手记', kind: 'diary' }
] as const
const limit = 20
const book = ref<HTMLDialogElement>()
const list = ref<HTMLElement>()
const filter = ref<DiaryKind>()
const locked = computed(() => props.love <= diaryLoveThreshold)
const loading = ref(false)
const error = ref('')
const page = shallowRef<DiaryPage>()
const selected = ref(0)
const current = computed(() => page.value?.data[selected.value])
const index = computed(() => (page.value?.offset ?? 0) + selected.value)
let request = 0
let retryOffset = 0

const weekday = new Intl.DateTimeFormat('zh-CN', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric'
})
function formatDay(day: string): string {
  const date = new Date(day + 'T12:00:00')
  return Number.isNaN(date.valueOf()) ? day : weekday.format(date)
}

function select(position: number): void {
  selected.value = position
  void nextTick(() => {
    list.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  })
}

async function load(offset = 0, position = 0): Promise<void> {
  const ticket = ++request
  loading.value = true
  error.value = ''
  retryOffset = offset
  try {
    const result = await window.moechatRuntime.readDiary({ kind: filter.value, offset, limit })
    if (ticket !== request) return
    if (result.assistant !== props.assistant) {
      error.value = '助手已切换，请重新打开日记。'
      page.value = undefined
      return
    }
    page.value = result
    select(Math.min(position, Math.max(0, result.count - 1)))
  } catch (reason) {
    if (ticket !== request) return
    console.warn('日记读取失败', reason)
    error.value = '请稍后重试。如仍无法打开，可在软件设置中查看日志。'
    page.value = undefined
  } finally {
    if (ticket === request) loading.value = false
  }
}

function turn(step: number): void {
  const next = index.value + step
  if (!page.value || loading.value || next < 0 || next >= page.value.total) return
  const position = next % limit
  const offset = next - position
  if (offset === page.value.offset) select(position)
  else void load(offset, position)
}

// Changing rooms or reopening the book must discard stale requests as well as old entries.
watch([() => props.visible, () => props.assistant, locked], () => {
  filter.value = undefined
})
watch(
  [() => props.visible, () => props.assistant, locked, filter, book],
  () => {
    request++
    page.value = undefined
    if (!book.value) return
    if (!props.visible) {
      book.value.close()
      return
    }
    if (!book.value.open) book.value.showModal()
    void load()
  },
  { flush: 'post' }
)
</script>

<style scoped>
.diary-book {
  --ink: #3e3d48;
  --muted: #78757f;
  --line: #ece6e7;
  --rose: #fb7299;
  width: min(880px, 92vw);
  height: min(600px, calc(100dvh - 104px));
  max-width: none;
  max-height: none;
  padding: 0;
  border: none;
  border-radius: 8px 18px 18px 8px;
  overflow: visible;
  background: #e995aa;
  box-shadow:
    0 22px 55px #39283738,
    0 6px 0 #c77692;
  color: var(--ink);
  font:
    14px/1.6 'SanJiFangYuanFont',
    sans-serif;
  -webkit-app-region: no-drag;
}
.diary-book::backdrop {
  background: #25202f60;
}
.diary-book[open] {
  animation: open-book 0.22s ease-out;
}
.spread {
  position: absolute;
  inset: 5px 7px 9px;
  display: grid;
  grid-template-columns: 33% minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  border-radius: 6px 14px 14px 6px;
  background-color: #fffefa;
  box-shadow:
    0 1px 0 #eaddd7,
    0 3px 0 #fff,
    0 4px 0 #eaddd7,
    0 6px 0 #fff;
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font: inherit;
  font-family: 'LoliFont';
  color: inherit;
  background: none;
  border: 0;
  border-radius: 9px;
  cursor: pointer;
  padding: 6px 10px;
  transition:
    background-color 0.16s,
    color 0.16s;
}
button:hover:not(:disabled) {
  color: #b73d60;
  background-color: #fff0f3;
}
button:focus-visible,
.writing:focus-visible {
  outline: 2px solid var(--rose);
  outline-offset: -2px;
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
.index,
.paper,
article {
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}
.index {
  padding: 28px 24px 20px 20px;
  border-radius: 6px 0 0 6px;
  background: linear-gradient(to left, #38241a12, transparent 14px), #fdf9f6;
  border-right: 1px solid #dcd0c9;
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
}
h2 svg {
  color: var(--rose);
}
h2 span,
.preview {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.filters {
  display: flex;
  margin: 18px 0 12px;
  background-color: #f0eceb;
  border-radius: 10px;
  padding: 3px;
}
.filters button {
  flex: 1;
  padding: 4px;
  font-size: 13px;
}
.filters button[aria-pressed='true'] {
  background: var(--rose);
  color: white;
  font-weight: 600;
}
.filters svg {
  font-size: 10px;
}
.unlock,
.no-entries {
  color: var(--muted);
  font-size: 12px;
  margin-bottom: 10px;
}
.no-entries {
  margin-top: 20px;
  text-align: center;
}
.entries {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.entry {
  width: 100%;
  margin: 2px 0;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 2px;
  padding: 12px;
  text-align: left;
  font-size: 13px;
}
.date {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  font-family: 'LoliFont';
}
.label {
  color: #85665b;
  font-size: 12px;
}
.label svg {
  margin-right: 2px;
}
.entry[aria-current] {
  background-color: #ffe8ee;
  color: #ab3557;
}
.preview {
  grid-column: 1 / -1;
  color: var(--muted);
}
.paper {
  position: relative;
  padding: 34px 42px 18px;
  background: linear-gradient(to right, #634c4020, #634c4006 12px, transparent 32px);
}
.paper::before {
  content: '';
  position: absolute;
  top: -6px;
  width: 21px;
  height: 48px;
  right: 74px;
  background: #f88da7;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
}
.close {
  position: absolute;
  right: 14px;
  top: 14px;
  width: 34px;
  height: 34px;
  color: var(--muted);
  font-size: 18px;
}
article {
  flex: 1;
  animation: turn-page 0.24s ease-out;
  transform-origin: left;
}
time {
  color: var(--muted);
  font-size: 13px;
}
h3 {
  font-size: 24px;
  margin: 8px 0 14px;
}
.writing {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  font-size: 16px;
  line-height: 2.1;
  letter-spacing: 0.03em;
  background: linear-gradient(transparent calc(100% - 1px), var(--line) 0) local;
  background-size: 100% 2.1em;
  padding-bottom: 1em;
}
footer,
.page-picker {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--muted);
  font-size: 13px;
  padding-top: 16px;
}
footer svg,
.page-picker svg {
  font-size: 11px;
}
.page-picker {
  padding-top: 8px;
}
.status {
  margin: auto;
  text-align: center;
  max-width: 290px;
}
.status p {
  color: var(--muted);
  line-height: 1.9;
}
.retry {
  padding-inline: 22px;
  margin-top: 14px;
  background: var(--rose);
  color: white;
}
@media (max-width: 810px) {
  .spread {
    grid-template-columns: 230px minmax(0, 1fr);
  }
  .index {
    padding-inline: 12px;
  }
  .entry {
    padding-inline: 8px;
  }
  .paper {
    padding-inline: 24px;
  }
}
@media (max-height: 660px) {
  .paper,
  .index {
    padding-top: 22px;
    padding-bottom: 12px;
  }
  .filters {
    margin-top: 10px;
  }
  h3 {
    font-size: 21px;
    margin: 6px 0 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .diary-book[open],
  article {
    animation: none;
  }
}
@keyframes open-book {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
}
@keyframes turn-page {
  from {
    opacity: 0.3;
    transform: perspective(1400px) rotateY(-8deg);
  }
}
</style>
