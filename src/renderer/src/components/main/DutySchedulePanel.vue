<template>
  <section class="schedule" aria-labelledby="duty-schedule-heading">
    <section class="day glass-surface">
      <header class="day-head">
        <div class="sky" aria-hidden="true">
          <svg viewBox="0 0 320 120" fill="none">
            <path d="M3 105Q143 9 317 32" stroke="white" stroke-width="2" stroke-dasharray="3 6" />
            <path
              d="M0 120Q33 90 56 101C60 76 105 66 124 97Q148 89 162 120M215 120Q234 79 258 93C270 63 302 65 320 80V120Z"
              fill="white"
              opacity=".68"
            />
            <path
              d="M84 15Q84 34 100 36Q84 37 84 57Q82 37 67 36Q82 34 84 15M269 39Q271 53 283 54Q271 55 269 69Q267 55 256 54Q267 53 269 39"
              fill="#ffce67"
              stroke="white"
              stroke-width="3"
            />
            <path
              d="M112 44Q113 53 122 54Q113 56 112 65Q110 56 102 54Q110 53 112 44"
              fill="white"
            />
          </svg>
          <img :src="theme.mascot" alt="" />
        </div>
        <div class="clock">
          <font-awesome-icon :icon="icon(minute)" />
          <time :datetime="clockTime">{{ clockTime }}</time>
        </div>
        <div class="summary">
          <h2 id="duty-schedule-heading">
            当前安排 <strong :title="onDutyName">{{ onDutyName }}</strong>
          </h2>
          <p v-if="nextSlot" :title="nextSlot.name || '休息'">
            下一时段 · {{ nextSlot.start === 0 ? '明天 ' : '' }}{{ formatMinute(nextSlot.start) }}
            {{ nextSlot.name || '休息' }}
          </p>
          <p v-else>全天同一安排</p>
        </div>
      </header>

      <div class="timeline" role="group" aria-label="全天时间轴">
        <button
          v-for="(slot, i) in slots"
          :key="i"
          type="button"
          :style="{ flexGrow: duration(i), '--slot-color': slotColor(slot.name) }"
          :aria-label="label(i)"
          :title="label(i)"
          :aria-pressed="selected === i"
          @click="selected = i"
        >
          {{ slot.name || '休息' }}
        </button>
        <i aria-hidden="true" :style="{ left: (minute / midnight) * 100 + '%' }" />
      </div>
      <div class="scale" aria-hidden="true">
        <span v-for="tick in ticks" :key="tick">{{ tick }}</span>
      </div>
    </section>

    <section class="list glass-surface glass-surface--muted" aria-labelledby="duty-list-heading">
      <header class="panel-head">
        <h2 id="duty-list-heading"><font-awesome-icon :icon="faClock" /> 每日排班</h2>
        <span class="badge">{{ slots.length }} 个时段</span>
      </header>
      <div class="rows">
        <button
          v-for="(slot, i) in slots"
          :key="i"
          type="button"
          class="row"
          :aria-current="i === nowIndex ? 'time' : undefined"
          :aria-pressed="selected === i"
          @click="selected = i"
        >
          <span class="row-icon" :class="{ rest: !slot.name }">
            <font-awesome-icon :icon="slot.name ? icon(slot.start) : faMoon" />
          </span>
          <span class="row-info">
            <span class="row-time"
              >{{ formatMinute(slot.start) }} – {{ formatMinute(end(i)) }}</span
            >
            <strong :title="slot.name || '休息'">
              {{ slot.name || '休息'
              }}<small v-if="slot.name && !names.includes(slot.name)">（已移除）</small>
            </strong>
          </span>
          <em v-if="i === nowIndex">当前</em>
        </button>
      </div>
      <p class="preview-note">
        <font-awesome-icon :icon="faCircleInfo" /> 排班仅保存在本机，桌宠需手动切换。
      </p>
    </section>

    <section class="editor glass-surface" aria-labelledby="duty-editor-heading">
      <header class="panel-head">
        <h2 id="duty-editor-heading"><font-awesome-icon :icon="faSliders" /> 编辑时段</h2>
        <span class="badge"
          >{{ formatMinute(selectedSlot.start) }} – {{ formatMinute(end(selected)) }} ·
          {{ durationText }}</span
        >
      </header>
      <div class="fields">
        <div class="time-fields">
          <div class="times">
            <label>
              开始时间
              <input
                type="time"
                :disabled="selected === 0"
                :value="formatMinute(selectedSlot.start)"
                @change="changeTime($event, selected)"
              />
            </label>
            <label>
              结束时间
              <input
                v-if="selected < slots.length - 1"
                type="time"
                :value="formatMinute(end(selected))"
                @change="changeTime($event, selected + 1)"
              />
              <input v-else value="24:00" disabled />
            </label>
          </div>
          <p class="time-help">调整时间会同步更新相邻时段。</p>
        </div>
        <div class="assistant-fields">
          <h3 id="duty-assistant-label">选择助手</h3>
          <div class="choices" role="group" aria-labelledby="duty-assistant-label">
            <button
              v-for="name in choices"
              :key="name"
              type="button"
              :aria-pressed="selectedSlot.name === name"
              @click="assign(name)"
            >
              <img
                v-if="avatars[name] && !failed.has(name)"
                :src="avatars[name]"
                alt=""
                @error="failed.add(name)"
              />
              <span v-else class="choice-avatar">
                <template v-if="name">{{ name.slice(0, 1) }}</template>
                <font-awesome-icon v-else :icon="faMoon" />
              </span>
              <strong :title="name || '休息'">{{ name || '休息' }}</strong>
              <font-awesome-icon
                v-if="selectedSlot.name === name"
                class="choice-check"
                icon="check"
              />
            </button>
          </div>
        </div>
      </div>
      <footer>
        <small role="status" :class="{ error: notice && notice !== '已保存到本机' }">{{
          notice
        }}</small>
        <RoundedButton
          variant="secondary"
          size="small"
          type="button"
          :disabled="!selected"
          title="将这个时段并入上一段"
          @click="merge"
        >
          <font-awesome-icon :icon="faObjectGroup" /> 并入上一段
        </RoundedButton>
        <RoundedButton
          variant="primary"
          size="small"
          type="button"
          :disabled="duration(selected) < 2"
          @click="split"
        >
          <font-awesome-icon icon="plus" /> 拆分时段
        </RoundedButton>
      </footer>
    </section>
  </section>
</template>

<script setup lang="ts">
import RoundedButton from '../RoundedButton.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { faCircleInfo } from '@fortawesome/free-solid-svg-icons/faCircleInfo'
import { faObjectGroup } from '@fortawesome/free-solid-svg-icons/faObjectGroup'
import { faClock } from '@fortawesome/free-solid-svg-icons/faClock'
import { faSliders } from '@fortawesome/free-solid-svg-icons/faSliders'
import { faMoon } from '@fortawesome/free-solid-svg-icons/faMoon'
import { faSun } from '@fortawesome/free-solid-svg-icons/faSun'
import { faCloudSun } from '@fortawesome/free-solid-svg-icons/faCloudSun'
import { formatMinute, midnight, planKey, readPlan } from './dutyPlan'
import { useConfigStore } from '../../stores/useConfigStore'
import { useTheme } from '../../composables/useTheme'
import type { AssistantInfo } from '@shared/types/assistantTypes'

const { theme } = useTheme()
const slots = ref(readPlan(useConfigStore().config.currentAssistant))
const assistants = ref<AssistantInfo[]>([])
const names = computed(() => assistants.value.map((a) => a.name))
const choices = computed(() => [...names.value, ''])
const avatars = computed(() =>
  Object.fromEntries(
    assistants.value.map((a) => [a.name, a.avatar ? 'app-resource://' + a.avatar : ''])
  )
)
const failed = ref(new Set<string>())
const notice = ref('')
const currentMinute = (): number => {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}
const minute = ref(currentMinute())
const clockTime = computed(() => formatMinute(minute.value))
const ticks = Array.from({ length: 9 }, (_, i) => formatMinute(i * 180))
const end = (i: number): number => slots.value[i + 1]?.start ?? midnight
const duration = (i: number): number => end(i) - slots.value[i].start
const nowIndex = computed(() => slots.value.findIndex((_, i) => minute.value < end(i)))
const onDutyName = computed(() => slots.value[nowIndex.value].name || '休息')
const nextSlot = computed(() =>
  slots.value.length > 1 ? slots.value[(nowIndex.value + 1) % slots.value.length] : null
)
const selected = ref(nowIndex.value)
const selectedSlot = computed(() => slots.value[selected.value])
const durationText = computed(() => {
  const total = duration(selected.value)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  if (!minutes) return hours + ' 小时'
  return (hours ? hours + ' 小时 ' : '') + minutes + ' 分钟'
})
const icon = (m: number): typeof faSun =>
  m < 360 || m >= 1080 ? faMoon : m < 720 ? faCloudSun : faSun
const assistantSlotColors = ['var(--slot-tint)', '#d6f3ea', '#ffedcc', '#dbeaff']
const slotColor = (name: string): string =>
  name
    ? (assistantSlotColors[names.value.indexOf(name) % assistantSlotColors.length] ??
      'var(--ui-accent-tint)')
    : 'var(--rest-tint)'
const label = (i: number): string =>
  formatMinute(slots.value[i].start) +
  ' – ' +
  formatMinute(end(i)) +
  ' ' +
  (slots.value[i].name || '休息')
function save(): void {
  try {
    localStorage.setItem(planKey, JSON.stringify(slots.value))
    notice.value = '已保存到本机'
  } catch {
    notice.value = '本机保存失败'
  }
}
function assign(name: string): void {
  selectedSlot.value.name = name
  save()
}
function changeTime(event: Event, i: number): void {
  const input = event.target as HTMLInputElement
  const value = input.valueAsNumber / 60000
  if (!Number.isInteger(value) || value <= slots.value[i - 1].start || value >= end(i)) {
    input.value = formatMinute(slots.value[i].start)
    notice.value = '时间需在相邻时段内'
    return
  }
  slots.value[i].start = value
  save()
}
function split(): void {
  const start = selectedSlot.value.start + Math.floor(duration(selected.value) / 2)
  slots.value.splice(selected.value + 1, 0, { start, name: selectedSlot.value.name })
  selected.value++
  save()
}
function merge(): void {
  slots.value.splice(selected.value, 1)
  selected.value--
  save()
}

const api = window.api.assistant
const off = api.onAssistantDataUpdated((data) => {
  assistants.value = data.assistants
})
const timer = window.setInterval(() => {
  minute.value = currentMinute()
}, 10000)
onMounted(async () => {
  try {
    const result = await api.getAllAssistants()
    if (!result.success) throw new Error(result.error)
    assistants.value = result.data ?? []
  } catch {
    notice.value = '助手列表加载失败'
  }
})
onUnmounted(() => {
  off()
  window.clearInterval(timer)
})
</script>

<style scoped>
.schedule {
  --line: color-mix(in srgb, var(--theme-color) 16%, #f4f2f6);
  --slot-tint: color-mix(in srgb, var(--theme-color) 33%, white);
  --rest-tint: #ebe9fa;
  --pad: clamp(14px, 2.5vh, 26px);
  --gap: clamp(10px, 1.8vh, 20px);
  display: grid;
  grid-template-areas: 'list day' 'list editor';
  grid-template-columns: clamp(290px, 26vw, 410px) minmax(0, 1fr);
  grid-template-rows: clamp(146px, 26vh, 250px) minmax(0, 1fr);
  gap: var(--gap) clamp(16px, 1.65vw, 30px);
  color: var(--ui-ink);
  font-size: 14px;
  line-height: 1.45;
  min-height: 405px;
}
.schedule > section {
  min-width: 0;
  padding: var(--pad);
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  font-size: clamp(17px, 1.25vw, 21px);
}
button:not(.app-button),
input {
  color: inherit;
  font: inherit;
  border: 1px solid transparent;
  border-radius: 13px;
}
button:not(.app-button) {
  background: transparent;
  font-family: 'LoliFont';
  cursor: pointer;
  transition:
    background var(--ui-motion-fast),
    border-color var(--ui-motion-fast);
}
button:not(.app-button):focus-visible,
input:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: 1px;
  z-index: 1;
}
.day-head,
.clock,
.summary h2,
.panel-head,
.panel-head h2,
.row,
.choices button,
footer {
  display: flex;
  align-items: center;
  gap: 10px;
}
.panel-head,
footer,
.preview-note {
  border: 0 dashed var(--line);
}
.panel-head {
  justify-content: space-between;
  flex-wrap: wrap;
  padding-bottom: var(--gap);
  border-bottom-width: 1px;
}
.panel-head h2 svg,
.preview-note svg {
  color: var(--theme-color);
}
.badge,
.row em {
  font:
    13px/1.5 'SanJiFangYuanFont',
    sans-serif;
  color: var(--ui-accent-text);
  background: var(--ui-accent-tint);
  border-radius: 20px;
  padding: 3px 10px;
}
.summary strong,
.summary p,
.row strong,
.choices strong,
.timeline button {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.summary p,
.scale,
.row strong,
.preview-note,
.time-help,
footer small {
  font:
    13px/1.5 'SanJiFangYuanFont',
    sans-serif;
  color: var(--ui-muted);
}
.clock time,
.row-time,
.scale {
  font-family: 'Segoe UI', sans-serif;
  font-variant-numeric: tabular-nums;
}

/* 全天排班 */
.schedule .day {
  grid-area: day;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto auto;
  padding-block: 0 calc(var(--pad) * 0.65);
  background:
    radial-gradient(circle, #fffc 1px, transparent 1.3px) 0 0/16px 16px,
    linear-gradient(110deg, var(--ui-accent-tint), #fffaf5 52%, var(--slot-tint));
}
.day-head {
  position: relative;
  gap: clamp(14px, 1.6vw, 28px);
  isolation: isolate;
}
.sky {
  position: absolute;
  z-index: -1;
  inset: 0 0 0 auto;
  width: 40%;
  pointer-events: none;
}
.sky svg,
.sky img {
  position: absolute;
  bottom: 0;
  right: 0;
  height: 100%;
  max-width: 100%;
  object-fit: contain;
  object-position: bottom;
}
.sky img {
  right: 20%;
}
.clock {
  color: var(--ui-accent-text);
  font-size: clamp(20px, 3.6vh, 36px);
}
.clock svg {
  color: var(--theme-color);
}
.clock time {
  font-size: 1.35em;
  line-height: 1;
  font-weight: 700;
  letter-spacing: -0.035em;
}
.summary {
  min-width: 0;
  max-width: 43%;
  border-left: 1px solid var(--ui-accent-line);
  padding-left: clamp(14px, 1.6vw, 28px);
}
.summary h2 {
  font-size: 14px;
  white-space: nowrap;
}
.summary strong {
  font-size: clamp(17px, 2.5vh, 24px);
  color: var(--ui-accent-text);
}
.timeline {
  position: relative;
  display: flex;
  background: white;
  border-radius: 10px;
  outline: 3px solid white;
  box-shadow: 0 4px 10px #51385315;
}
.timeline button:not(.app-button) {
  flex-basis: 0;
  min-width: 0;
  height: clamp(30px, 4.8vh, 48px);
  padding: 0;
  border: 0;
  border-radius: 5px;
  box-shadow: inset -2px 0 white;
  background: var(--slot-color);
  font-size: 13px;
  font-weight: 600;
}
.timeline button:not(.app-button):first-child {
  border-start-start-radius: 10px;
  border-end-start-radius: 10px;
}
.timeline button:not(.app-button):last-of-type {
  border-start-end-radius: 10px;
  border-end-end-radius: 10px;
}
.timeline button:not(.app-button):hover,
.timeline button:not(.app-button)[aria-pressed='true'] {
  box-shadow: inset 0 0 0 2px var(--ui-accent-text);
}
.timeline i {
  position: absolute;
  inset-block: -6px -4px;
  width: 2px;
  translate: -50% 0;
  background: var(--theme-color-dark);
  border-radius: 2px;
  box-shadow: 0 0 0 1px white;
  pointer-events: none;
}
.timeline i::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 8px;
  aspect-ratio: 1;
  translate: -50% -40%;
  border-radius: 50%;
  background: inherit;
  box-shadow: 0 0 0 2px white;
}
.scale {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 12px;
}

/* 左侧时段和右侧编辑区分别滚动 */
.list,
.editor {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: var(--gap);
  min-height: 0;
}
.list {
  grid-area: list;
}
.rows,
.choices {
  display: grid;
  align-content: start;
  padding: 3px;
  overflow: auto;
  gap: clamp(6px, 1vh, 12px);
}
.rows {
  grid-auto-rows: clamp(50px, 9vh, 86px);
}
.rows .row,
.choices button:not(.app-button) {
  padding: 5px clamp(9px, 1vw, 16px);
  border-color: var(--line);
  background: #ffffffb5;
  text-align: left;
  min-width: 0;
}
.row-icon,
.choice-avatar,
.choices img {
  display: grid;
  place-items: center;
  width: clamp(30px, 5vh, 48px);
  aspect-ratio: 1;
  flex: none;
  border-radius: 50%;
  background: var(--ui-accent-tint);
  color: var(--ui-accent-text);
}
.row-icon.rest {
  color: #7a6ea4;
  background: var(--rest-tint);
}
.row-info {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.row-time {
  font-size: clamp(14px, 1.9vh, 18px);
  font-weight: 600;
  white-space: nowrap;
}
.row strong {
  font-size: 14px;
}
.row em {
  flex: none;
  padding: 2px 8px;
  margin-left: auto;
  background: white;
  color: var(--ui-accent-text);
  border: 1px solid var(--ui-accent-line);
}
.row:hover,
.choices button:not(.app-button):hover {
  background: var(--ui-accent-tint);
}
.row[aria-pressed='true'],
.choices button:not(.app-button)[aria-pressed='true'] {
  border-color: var(--ui-accent-line);
  background: var(--ui-accent-tint);
  color: var(--ui-accent-text);
  box-shadow: inset 0 0 0 1px var(--ui-accent-line);
}
.row[aria-pressed='true'] .row-icon,
.choices [aria-pressed='true'] .choice-avatar {
  background: white;
}
.preview-note {
  border-top-width: 1px;
  padding-top: var(--gap);
  font-size: 12px;
}
.editor {
  grid-area: editor;
}
.fields,
.times,
.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.fields {
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: var(--pad);
  grid-template-rows: minmax(0, max-content);
  align-content: center;
  min-height: 0;
}
.time-fields,
.assistant-fields {
  min-width: 0;
}
.assistant-fields {
  padding-left: var(--pad);
  border-left: 1px solid var(--line);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  min-height: 0;
}
.fields :is(input, label, h3, strong) {
  font-family: 'SanJiFangYuanFont', sans-serif;
}
.times {
  gap: 12px;
  padding: 0 3px;
}
.times label,
.assistant-fields h3 {
  font-size: 14px;
  font-weight: 600;
}
input {
  width: 100%;
  height: clamp(39px, 6.5vh, 56px);
  margin-top: 8px;
  padding: 0 12px;
  border-color: var(--ui-accent-line);
  color: var(--ui-accent-text);
  background: var(--ui-accent-tint);
  font-size: clamp(16px, 2.2vh, 20px);
  font-weight: 600;
  accent-color: var(--theme-color);
}
input:disabled {
  color: var(--ui-muted);
  background: #f6f6f8;
  border-color: var(--ui-line);
}
.time-help {
  margin: 10px 3px 0;
}
.choices {
  margin-top: 5px;
  min-height: 0;
}
.choices button:not(.app-button) {
  min-height: clamp(42px, 7.4vh, 70px);
}
.choices img {
  object-fit: cover;
  object-position: center 20%;
}
.choice-check {
  margin-left: auto;
  color: var(--ui-accent-text);
}
footer {
  justify-content: flex-end;
  flex-wrap: wrap;
  border-top-width: 1px;
  padding-top: var(--gap);
}
footer small {
  margin-right: auto;
}
footer .error {
  color: var(--ui-danger);
}
footer .app-button {
  --button-height: clamp(32px, 4.8vh, 42px);
  --button-padding: clamp(12px, 1.3vw, 22px);
  font-size: 14px;
}
@media (max-height: 675px) {
  .schedule {
    --pad: 13px;
    --gap: 8px;
  }
  .rows {
    grid-auto-rows: 49px;
  }
  .choices button:not(.app-button) {
    min-height: 39px;
    padding-block: 3px;
  }
  .choices img,
  .choice-avatar {
    width: 28px;
  }
}
@media (max-width: 1050px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto;
    align-content: start;
    overflow: auto;
  }
  .assistant-fields {
    padding-left: 0;
    border-left: 0;
    min-height: auto;
  }
  .summary {
    max-width: 50%;
  }
  .sky {
    width: 24%;
  }
}
@media (max-width: 880px) {
  .schedule {
    grid-template-areas: 'day' 'list' 'editor';
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: 170px auto auto;
  }
  .rows,
  .choices {
    max-height: 38vh;
  }
  .editor {
    grid-template-rows: auto auto auto;
  }
}
@media (max-width: 520px) {
  .sky,
  .scale span:nth-child(even) {
    display: none;
  }
  .summary {
    max-width: none;
  }
  .choices {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
