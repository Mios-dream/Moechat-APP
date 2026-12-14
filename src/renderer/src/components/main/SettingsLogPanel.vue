<template>
  <section class="log-panel" aria-labelledby="log-title">
    <header>
      <h3 id="log-title">主窗口日志</h3>
      <span role="status">{{ entries.length }} / {{ history.length }} 条</span>
    </header>
    <div class="log-controls">
      <input
        v-model.trim="query"
        type="search"
        class="form-control"
        placeholder="搜索日志内容"
        aria-label="搜索日志内容"
      />
      <select v-model="filter" class="form-control" aria-label="日志级别">
        <option :value="null">全部级别</option>
        <option v-for="level in levels" :key="level.value" :value="level.value">
          {{ level.label }}
        </option>
      </select>
      <RoundedButton @click="refresh"> <FontAwesomeIcon :icon="faRotate" />刷新 </RoundedButton>
    </div>
    <p class="log-hint">显示本次启动以来最近 200 条记录，完整日志可在日志目录中查看。</p>
    <ul v-if="entries.length">
      <li v-for="entry in entries" :key="entry.id">
        <time :datetime="entry.timestamp" :title="new Date(entry.timestamp).toLocaleString()">
          {{ timeFormat.format(new Date(entry.timestamp)) }}
        </time>
        <span class="level" :class="levels[entry.level].color">{{
          levels[entry.level].label
        }}</span>
        <code>{{ entry.message }}</code>
      </li>
    </ul>
    <p v-else class="empty">{{ history.length ? '没有匹配的日志' : '本次启动暂无日志' }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faRotate } from '@fortawesome/free-solid-svg-icons/faRotate'
import { logService, LogLevel } from '../../services/LogService'
import RoundedButton from '../RoundedButton.vue'
import '../../assets/form-controls.css'

const levels = [
  { value: LogLevel.DEBUG, label: '调试', color: 'debug' },
  { value: LogLevel.INFO, label: '信息', color: 'info' },
  { value: LogLevel.WARNING, label: '警告', color: 'warning' },
  { value: LogLevel.ERROR, label: '错误', color: 'error' }
]

const timeFormat = new Intl.DateTimeFormat('zh-CN', { timeStyle: 'medium', hour12: false })
const history = shallowRef(logService.getLogHistory().reverse())
const filter = ref<LogLevel | null>(null)
const query = ref('')
const entries = computed(() => {
  const search = query.value.toLowerCase()
  return history.value.filter(
    (entry) =>
      (filter.value === null || entry.level === filter.value) &&
      (!search || entry.message.toLowerCase().includes(search))
  )
})

function refresh(): void {
  history.value = logService.getLogHistory().reverse()
}
</script>

<style scoped>
.log-panel {
  margin-top: 14px;
}

header {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

h3 {
  margin: 0;
  font-size: 15px;
}

header span,
.log-hint,
.empty {
  color: var(--settings-muted);
  font-size: 12px;
}

.log-controls {
  margin-top: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px auto;
  gap: 10px;
}

.log-controls .form-control {
  min-height: 34px;
  padding-block: 6px;
  font-size: 13px;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  align-items: start;
  grid-template-columns: 66px 40px minmax(0, 1fr);
  gap: 8px;
  padding-block: 9px;
  border-top: 1px solid var(--settings-line);
  font-size: 12px;
  line-height: 20px;
}

time {
  color: var(--settings-muted);
  font-variant-numeric: tabular-nums;
}

.level {
  border-radius: 6px;
  color: #565c70;
  background: #f1f2f5;
  text-align: center;
}

.info {
  color: #31558d;
  background: #eef4ff;
}

.warning {
  color: #8a5500;
  background: #fff4dd;
}

.error {
  color: #ad3344;
  background: #ffedf1;
}

code {
  user-select: text;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font:
    13px/20px Consolas,
    monospace;
}

.empty {
  text-align: center;
  padding-block: 24px;
}
</style>
