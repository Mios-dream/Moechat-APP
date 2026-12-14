<template>
  <section class="schedule" aria-labelledby="duty-schedule-heading">
    <section class="day paper">
      <div class="day-decoration" aria-hidden="true">
        <span>✦</span><span>✧</span><span>✦</span>
      </div>
      <header class="day-head">
        <h2 id="duty-schedule-heading">每日排班</h2>
        <div class="clock" :style="{ '--period-color': periodColor(minute) }">
          <font-awesome-icon :icon="icon(minute)" />
          <time :datetime="formatMinute(minute)">{{ formatMinute(minute) }}</time>
          <span :title="slots[nowIndex].name || '休息'">{{ slots[nowIndex].name || '休息' }}</span>
        </div>
      </header>

      <div class="timeline" role="group" aria-label="全天时间轴">
        <button
          v-for="(slot, i) in slots"
          :key="i"
          type="button"
          :style="{ flexGrow: duration(i), '--slot-color': color(slot.name) }"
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
        <span v-for="n in 9" :key="n">{{ formatMinute((n - 1) * 180) }}</span>
      </div>
    </section>

    <section class="list paper" aria-labelledby="duty-list-heading">
      <header class="panel-head">
        <h2 id="duty-list-heading"><font-awesome-icon :icon="faClock" /> 每日时段</h2>
      </header>
      <div class="rows">
        <button
          v-for="(slot, i) in slots"
          :key="i"
          type="button"
          class="row"
          :aria-pressed="selected === i"
          @click="selected = i"
        >
          <span class="row-icon" :style="{ color: periodColor(slot.start) }">
            <font-awesome-icon :icon="icon(slot.start)" />
          </span>
          <span class="row-info">
            <strong :title="slot.name || '休息'">
              {{ slot.name || '休息'
              }}<small v-if="slot.name && !names.includes(slot.name)">（已移除）</small>
            </strong>
            <span class="row-time"
              >{{ formatMinute(slot.start) }} – {{ formatMinute(end(i)) }}</span
            >
          </span>
          <em v-if="i === nowIndex">当前</em>
        </button>
      </div>
      <p class="preview-note">排班保存在本机，桌宠由你手动切换。</p>
    </section>

    <section class="editor paper" aria-labelledby="duty-editor-heading">
      <header class="panel-head">
        <h2 id="duty-editor-heading"><font-awesome-icon :icon="faSliders" /> 编辑时段</h2>
        <small role="status">{{ notice }}</small>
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
              v-for="name in [...names, '']"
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
        <button type="button" :disabled="!selected" title="将这个时段并入上一段" @click="merge">
          并入上一段
        </button>
        <button type="button" class="split" :disabled="duration(selected) < 2" @click="split">
          <font-awesome-icon icon="plus" /> 拆分时段
        </button>
      </footer>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { faClock } from '@fortawesome/free-solid-svg-icons/faClock'
import { faSliders } from '@fortawesome/free-solid-svg-icons/faSliders'
import { faMoon } from '@fortawesome/free-solid-svg-icons/faMoon'
import { faSun } from '@fortawesome/free-solid-svg-icons/faSun'
import { faCloudSun } from '@fortawesome/free-solid-svg-icons/faCloudSun'
import { formatMinute, midnight, planKey, readPlan } from './dutyPlan'
import { useConfigStore } from '../../stores/useConfigStore'
import type { AssistantInfo } from '@shared/types/assistantTypes'

const slots = ref(readPlan(useConfigStore().config.currentAssistant))
const assistants = ref<AssistantInfo[]>([])
const names = computed(() => assistants.value.map((a) => a.name))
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
const end = (i: number): number => slots.value[i + 1]?.start ?? midnight
const duration = (i: number): number => end(i) - slots.value[i].start
const nowIndex = computed(() => slots.value.findIndex((_, i) => minute.value < end(i)))
const selected = ref(nowIndex.value)
const selectedSlot = computed(() => slots.value[selected.value])
const icon = (m: number): typeof faSun =>
  m < 360 || m >= 1080 ? faMoon : m < 720 ? faCloudSun : faSun
const periodColor = (m: number): string =>
  m < 360 || m >= 1080 ? '#8271ad' : m < 720 ? '#627fa4' : '#a27344'
const color = (name: string): string =>
  name
    ? ['var(--slot-pink)', '#dceee9', '#f4e7d1', '#e0e9f4'][names.value.indexOf(name) % 4] ||
      '#eae1f1'
    : '#ebe5f1'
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
  --ink: #393645;
  --muted: #70647d;
  --line: color-mix(in srgb, var(--theme-color) 23%, #eae6ef);
  --surface: color-mix(in srgb, var(--theme-color) 10%, white);
  --selected: color-mix(in srgb, var(--theme-color) 22%, white);
  --slot-pink: color-mix(in srgb, var(--theme-color) 31%, white);
  --gap: clamp(14px, 1.65vw, 30px);
  display: grid;
  grid-template-areas:
    'list day'
    'list editor';
  grid-template-columns: clamp(278px, 24vw, 395px) minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  gap: clamp(12px, 1.9vh, 20px) var(--gap);
  color: var(--ink);
  font-size: 14px;
  line-height: 1.45;
}
.paper {
  min-width: 0;
  border: 1px solid var(--glass-line, white);
  border-radius: 20px;
  background: var(--sheet, #fffafe);
  /* box-shadow: var(--glass-shadow, 0 7px 22px #67507813); */
  backdrop-filter: var(--glass-filter, none);
  padding: clamp(13px, 1.6vw, 25px);
}
h2,
h3,
p {
  margin: 0;
}
h2 {
  font-size: clamp(17px, 1.3vw, 21px);
}
h3 {
  font-size: 13px;
}
button,
input {
  color: inherit;
  font: inherit;
  border: 1px solid transparent;
  border-radius: 11px;
}
button {
  background: transparent;
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
button:focus-visible,
input:focus-visible {
  outline: 2px solid var(--theme-color-dark);
  outline-offset: 1px;
}
.panel-head,
.day-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.panel-head {
  padding: 0 2px clamp(8px, 1.2vh, 14px);
  border-bottom: 1px dashed var(--line);
}
.panel-head h2 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.panel-head h2 svg {
  color: var(--theme-color-dark);
  font-size: 0.85em;
}
.day {
  grid-area: day;
  display: flex;
  flex-direction: column;
  min-height: clamp(142px, 24vh, 232px);
  position: relative;
  isolation: isolate;
  row-gap: 6px;
  background:
    radial-gradient(ellipse at 50% 94%, #fffcf1 2%, transparent 73%),
    linear-gradient(105deg, #ebe4f9, #fff2ed 43%, var(--selected) 68%, #e9e4fa);
}
.day-decoration {
  position: absolute;
  z-index: -1;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
  color: white;
  background: radial-gradient(circle, #ffffffb3 1px, transparent 1.4px) 9px 6px / 17px 17px;
}
.day-decoration span {
  position: absolute;
  top: 3%;
  left: 28%;
  font:
    clamp(20px, 3vh, 33px)/1 system-ui,
    sans-serif;
  text-shadow: 0 1px 5px #c99dc640;
}
.day-decoration span:nth-child(2) {
  top: 27%;
  left: 42%;
  font-size: 18px;
}
.day-decoration span:nth-child(3) {
  top: 12%;
  left: 59%;
  font-size: 20px;
}
.day h2 {
  color: #594664;
}
.clock {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 55%;
  padding: 4px 9px;
  color: var(--muted);
  background: #ffffffc9;
  border: 1px solid white;
  border-radius: 18px;
  font-size: 12px;
}
.clock svg {
  color: var(--period-color);
  flex: none;
}
.clock time,
.row-time,
.scale {
  font-variant-numeric: tabular-nums;
}
.clock time {
  color: #584665;
  font-weight: 700;
}
.clock span {
  padding-left: 8px;
  border-left: 1px solid #e8daeb;
}
.clock span,
.row strong,
.choices strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.timeline {
  position: relative;
  display: flex;
  margin-top: auto;
  outline: 3px solid #ffffffac;
  border-radius: 10px;
  background: #fffaff;
}
.timeline button {
  flex-basis: 0;
  min-width: 0;
  height: clamp(27px, 4.3vh, 38px);
  padding: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #514259;
  background: var(--slot-color);
  background-clip: padding-box;
  border: 0;
  box-shadow: inset -1px 0 #ffffffdb;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}
.timeline button:first-child {
  border-radius: 9px 4px 4px 9px;
}
.timeline button:last-of-type {
  border-radius: 4px 9px 9px 4px;
}
.timeline button:only-of-type {
  border-radius: inherit;
}
.timeline button:hover,
.timeline button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 2px var(--theme-color-dark);
}
.timeline i {
  position: absolute;
  inset-block: -5px -3px;
  width: 2px;
  translate: -50% 0;
  background: var(--theme-color-dark);
  border-radius: 2px;
  box-shadow: 0 0 0 1px #fff;
  pointer-events: none;
}
.timeline i::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 7px;
  aspect-ratio: 1;
  translate: -50% -35%;
  border-radius: 50%;
  background: inherit;
  box-shadow: 0 0 0 1px #fff;
}
.scale {
  display: flex;
  justify-content: space-between;
  color: #68536f;
  font-size: 11px;
}
.list,
.editor {
  display: flex;
  flex-direction: column;
  gap: clamp(8px, 1.45vh, 15px);
}
.list {
  grid-area: list;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  min-height: 0;
  overflow: hidden;
}
.editor {
  grid-area: editor;
  overflow: auto;
}
.rows,
.choices {
  display: grid;
  gap: 6px;
  overflow: auto;
  padding: 2px;
  margin: -2px;
}
.rows {
  min-height: 0;
  align-content: start;
  grid-auto-rows: clamp(44px, 7.1vh, 64px);
}
.row,
.choices button {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  border-color: #f0e4ed;
  background: #fffdfd;
  text-align: left;
}
.row {
  padding: 3px clamp(7px, 0.9vw, 14px);
}
.row-icon,
.choice-avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: clamp(25px, 4.5vh, 37px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: #f2eafa;
}
.row-info {
  display: grid;
  flex: 1;
  min-width: 0;
}
.row small {
  font-weight: 400;
  color: var(--muted);
}
.row-time,
.preview-note,
.time-help,
.panel-head small {
  color: var(--muted);
  font-size: 12px;
}
.row-time {
  white-space: nowrap;
}
.row em {
  border-radius: 10px;
  padding: 2px 7px;
  color: var(--ink);
  background: var(--slot-pink);
  white-space: nowrap;
  font-size: 11px;
  font-style: normal;
}
.row:hover,
.choices button:hover {
  background: var(--surface);
}
.row[aria-pressed='true'],
.choices button[aria-pressed='true'] {
  background: var(--selected);
  border-color: var(--theme-color);
}
.preview-note {
  margin-top: auto;
  padding: 2px 2px 0;
}
.fields,
.times,
.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: clamp(6px, 0.8vw, 13px);
}
.fields {
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  margin-block: auto;
  gap: clamp(12px, 1.8vw, 30px);
}
.time-fields,
.assistant-fields {
  display: grid;
  align-content: start;
  gap: 5px;
  min-width: 0;
}
.assistant-fields {
  padding-left: clamp(12px, 1.8vw, 25px);
  border-left: 1px solid var(--line);
}
.times label,
.assistant-fields h3 {
  color: #5d4c69;
  font-size: 13px;
  font-weight: 600;
}
input {
  display: block;
  width: 100%;
  height: clamp(32px, 4.8vh, 41px);
  margin-top: 5px;
  padding: 0 8px;
  border-color: #ede1ee;
  background: #faf5fa;
  font-weight: 600;
}
input:disabled {
  color: var(--muted);
}
.choices {
  max-height: clamp(76px, 15vh, 150px);
  gap: 6px;
}
.choices button {
  min-height: clamp(32px, 4.8vh, 41px);
  padding: 3px 7px;
}
.choices img,
.choice-avatar {
  width: clamp(22px, 3.7vh, 33px);
  height: auto;
  aspect-ratio: 1;
  flex: none;
  object-fit: cover;
  object-position: center 20%;
  border-radius: 50%;
}
.choice-avatar {
  color: #75618d;
  font-size: 12px;
}
.choice-check {
  margin-left: auto;
  color: var(--theme-color-dark);
  font-size: 11px;
}
footer {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line);
}
footer button {
  padding: 5px 12px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
}
footer button:enabled:hover,
footer .split {
  color: var(--ink);
  background: var(--selected);
}
footer .split:enabled:hover {
  background: var(--slot-pink);
}
@media (min-width: 881px) {
  .schedule {
    height: 100%;
    min-height: 335px;
  }
}
@media (max-width: 880px) {
  .schedule {
    grid-template-areas: 'day' 'list' 'editor';
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
  }
  .rows {
    max-height: 45vh;
  }
}
@media (max-width: 520px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .assistant-fields {
    padding-left: 0;
    border-left: 0;
  }
  .scale span:nth-child(even) {
    display: none;
  }
}
</style>
