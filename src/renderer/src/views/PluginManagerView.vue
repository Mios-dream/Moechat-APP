<template>
  <section class="workshop" aria-labelledby="workshop-heading">
    <div class="workshop-inner">
      <header>
        <PageHeading
          id="workshop-heading"
          title="魔法工坊"
          description="挑选小组件，装点你的桌面"
        />
        <div class="mode" role="group" aria-label="工坊分类">
          <button :aria-pressed="!plugins" @click="plugins = false">
            <font-awesome-icon icon="fa-solid fa-cubes" /> 桌面小组件
          </button>
          <button :aria-pressed="plugins" @click="plugins = true">
            <font-awesome-icon icon="fa-solid fa-puzzle-piece" /> 插件
          </button>
        </div>
      </header>

      <div class="workshop-layout" :class="{ catalog: plugins }">
        <section class="instances" :aria-label="plugins ? '插件' : '已添加的小组件'">
          <h2 v-if="!plugins">
            <font-awesome-icon icon="cubes" />
            我的小组件 <small>{{ store.enabledInstances.length }} 个显示中</small>
          </h2>
          <div v-if="!plugins && loading" class="empty" role="status">正在读取桌面配置…</div>
          <div v-else-if="!plugins && !store.loaded" class="empty">
            <p>读取桌面配置失败</p>
            <RoundedButton @click="load">重试</RoundedButton>
          </div>
          <div v-else-if="plugins || !store.instances.length" class="empty illustrated">
            <svg
              class="story"
              viewBox="0 0 320 236"
              aria-hidden="true"
              fill="none"
              stroke-linejoin="round"
              stroke-linecap="round"
            >
              <!-- 星轨与云层 -->
              <ellipse cx="161" cy="216" rx="114" ry="11" fill="#e4cff3" opacity=".48" />
              <circle cx="161" cy="118" r="102" fill="#f1e9ff" />
              <circle
                cx="161"
                cy="118"
                r="94"
                fill="#ffeff6"
                stroke="#fff"
                stroke-width="2.5"
                stroke-dasharray="3 7"
              />
              <path
                fill="#fff"
                d="M64 167C33 167 31 133 59 130C55 111 86 104 95 121C103 109 126 119 126 136C148 136 159 174 115 174Z"
              />
              <path
                fill="#fff"
                d="M222 116C203 116 198 91 215 88C224 64 248 66 258 83C276 76 292 93 284 107Q282 116 267 116Z"
              />
              <ellipse
                cx="160"
                cy="124"
                rx="143"
                ry="54"
                transform="rotate(-20 160 124)"
                stroke="#d6b9eb"
                stroke-width="2"
                stroke-dasharray="3 6"
              />
              <path
                d="M52 65Q74 87 94 61Q67 66 72 35Q47 43 52 65Z"
                fill="#ffdf82"
                stroke="#fff"
                stroke-width="4"
              />
              <path
                d="M34 99Q45 100 46 87Q47 100 58 99Q47 101 46 112Q44 101 34 99M239 36Q252 35 252 19Q253 34 266 36Q253 39 252 52Q251 38 239 36"
                fill="#ffb1cc"
              />
              <path
                d="M275 138L280 149L292 151L283 160L285 172L274 166L263 172L265 159L256 151L269 149Z"
                fill="#ffdc81"
                stroke="#fff"
                stroke-width="4"
              />
              <circle cx="38" cy="162" r="5" fill="#9ed6f6" />
              <circle cx="99" cy="35" r="4" fill="#f4a8c4" />
              <circle cx="285" cy="76" r="5" fill="#ffce6e" />
              <!-- 蝴蝶结兔子 -->
              <g stroke="#84617d" stroke-width="3.1">
                <path d="M151 96C87 18 138 -19 155 72C155 -8 211 8 171 95" fill="#fffaff" />
                <path
                  d="M141 76Q122 35 132 35Q139 35 148 75M161 75Q169 26 178 35Q187 40 170 76"
                  fill="#ffc7d9"
                  stroke="none"
                />
                <path
                  d="M102 121C102 72 132 66 159 66C198 66 217 91 214 123C214 158 176 158 159 158C131 158 102 153 102 121Z"
                  fill="#fffdfd"
                />
                <path
                  d="M150 72Q119 46 122 67L124 81Q129 89 151 76Q179 90 181 79L183 62Q181 52 153 71Z"
                  fill="#ff92b5"
                />
                <circle cx="152" cy="73" r="7" fill="#ff729f" />
                <path d="M149 125Q153 133 159 125Q164 132 169 125" stroke-width="2.5" />
              </g>
              <ellipse cx="134" cy="116" rx="5" ry="8" fill="#694663" />
              <ellipse cx="184" cy="116" rx="5" ry="8" fill="#694663" />
              <circle cx="135" cy="113" r="1.5" fill="white" />
              <circle cx="185" cy="113" r="1.5" fill="white" />
              <ellipse cx="124" cy="128" rx="9" ry="5" fill="#ffc6d3" />
              <ellipse cx="194" cy="128" rx="9" ry="5" fill="#ffc6d3" />
              <!-- 魔法笔与翻开的手账 -->
              <g stroke-width="3" stroke="#84617d">
                <path d="M204 157L241 91" stroke="#fff" stroke-width="12" />
                <path d="M204 157L241 91" stroke="#ae86d9" stroke-width="7" />
                <path
                  d="M245 59L250 77L267 84L251 93L249 111L234 98L217 102L224 85L216 70L235 73Z"
                  fill="#ffdf83"
                  stroke="#e6a954"
                />
                <path
                  d="M89 149Q125 138 159 157Q195 138 230 149L248 205Q204 202 170 217Q160 225 149 217Q112 203 71 205Z"
                  fill="#bd98eb"
                />
                <path
                  d="M91 138Q125 131 159 153Q193 131 228 138L241 196Q194 192 159 211Q121 192 78 196Z"
                  fill="#fff7e3"
                />
                <path d="M159 153V211" stroke="#e7c6a4" />
                <path
                  d="M101 157Q121 154 146 166M96 170Q119 166 146 179M93 183Q124 179 146 191M178 179Q196 170 220 170M178 191Q200 183 225 183"
                  stroke="#e8c7aa"
                  stroke-width="4"
                />
                <path d="M188 148L202 144L208 171L199 166L193 175Z" fill="#ff95af" stroke="none" />
                <path
                  d="M96 137C83 139 86 160 98 159C110 158 109 134 96 137ZM219 136C208 137 208 159 220 158C232 156 232 135 219 136Z"
                  fill="#fff"
                />
              </g>
              <g v-if="plugins" transform="translate(28 117) rotate(-14 30 30)">
                <path
                  d="M9 9H27C20 -9 49 -9 42 9H58V26C75 18 75 48 58 40V58H42C48 42 20 42 27 58H9V40C26 48 26 18 9 26Z"
                  fill="#9ed4fa"
                  stroke="#fff"
                  stroke-width="5"
                />
              </g>
              <g
                v-else
                transform="translate(48 159) rotate(-12 15 23)"
                stroke="#a580ae"
                stroke-width="2.5"
              >
                <path d="M10 6H25V22Q51 48 29 52H5Q-15 47 10 22Z" fill="#fff" />
                <path
                  d="M7 29Q17 35 27 29Q45 50 21 49H10Q-5 49 7 29Z"
                  fill="#a5dff5"
                  stroke="none"
                />
                <rect x="6" width="23" height="10" rx="3" fill="#ffd48f" />
                <circle cx="11" cy="40" r="3" fill="#fff" stroke="none" />
              </g>
            </svg>

            <div v-if="plugins" class="intro">
              <h2>暂无可用插件</h2>
              <p>当前版本暂不支持安装第三方插件。<br />试试给桌面添一张便签，或让助手管理待办。</p>
              <RoundedButton @click="plugins = false"
                >浏览小组件 <font-awesome-icon icon="chevron-right"
              /></RoundedButton>
            </div>
            <div v-else class="intro">
              <strong>第一件小组件，选哪个？</strong>
              <p>从右边挑一个，点「添加」放到桌面。</p>
            </div>
          </div>
          <ul v-else aria-live="polite">
            <li
              v-for="instance in store.instances"
              :key="instance.id"
              :data-kind="instance.widgetId"
            >
              <span class="symbol"
                ><font-awesome-icon
                  :icon="widgetRegistry.get(instance.widgetId)?.icon || 'puzzle-piece'"
              /></span>
              <div class="instance-label" :title="instance.id">
                <strong>{{ instanceName(instance) }}</strong>
                <small>{{
                  busy.has(instance.id)
                    ? '处理中…'
                    : instance.enabled
                      ? instance.pinned
                        ? '已固定'
                        : '显示中'
                      : '已隐藏'
                }}</small>
              </div>
              <button
                :disabled="busy.has(instance.id)"
                :title="instance.enabled ? '隐藏并保留内容' : '显示在桌面上'"
                :aria-label="(instance.enabled ? '隐藏' : '显示') + instanceName(instance)"
                @click="toggleVisibility(instance)"
              >
                <font-awesome-icon :icon="instance.enabled ? faEye : faEyeSlash" />
              </button>
              <button
                :disabled="busy.has(instance.id) || !instance.enabled"
                :aria-pressed="!!instance.pinned"
                :title="instance.pinned ? '取消固定' : '固定在最上层'"
                :aria-label="'固定' + instanceName(instance)"
                @click="pin(instance)"
              >
                <font-awesome-icon icon="fa-solid fa-thumbtack" />
              </button>
              <button
                class="remove"
                :disabled="busy.has(instance.id)"
                title="删除小组件"
                :aria-label="'删除' + instanceName(instance)"
                @click="requestDelete(instance)"
              >
                <font-awesome-icon icon="fa-solid fa-trash" />
              </button>
            </li>
          </ul>
          <div v-if="!plugins && store.instances.length" class="desk-footer">
            <svg viewBox="0 0 260 72" aria-hidden="true" fill="none">
              <path d="M0 61Q70 5 149 44T260 16V72H0" fill="#ffe6ee" />
              <path d="M0 28Q64 65 171 35Q221 18 260 35V72H0" fill="#eadffd" opacity=".7" />
              <path
                d="M17 41Q100 98 240 11"
                stroke="white"
                stroke-width="2"
                stroke-dasharray="3 4"
              />
              <path
                d="M200 18L206 32L222 35L210 47L212 62L198 54L184 62L187 45L176 34L192 32Z"
                fill="#ffce77"
                stroke="white"
                stroke-width="3"
              />
              <path
                d="M45 12Q47 25 57 25Q46 26 45 38Q44 26 33 25Q44 25 45 12M117 33Q119 46 129 46Q118 47 117 59Q116 47 105 46Q116 46 117 33"
                fill="white"
              />
            </svg>
          </div>
        </section>

        <section v-if="!plugins" class="library" aria-label="小组件库">
          <h2>
            <font-awesome-icon icon="box-open" /> 小组件库 <small>{{ widgets.length }} 种</small>
          </h2>
          <div class="previews">
            <article
              v-for="widget in widgets"
              :key="widget.id"
              :title="widget.description"
              :data-kind="widget.id"
            >
              <div class="preview" inert>
                <div class="sky" aria-hidden="true">
                  <svg viewBox="0 0 320 170" preserveAspectRatio="none" class="orbit">
                    <path
                      d="M-7 34Q116 105 331 21M-10 159Q125 89 329 117"
                      fill="none"
                      stroke="white"
                      stroke-width="1.5"
                      stroke-dasharray="3 5"
                      opacity=".8"
                    />
                    <path
                      d="M0 155C-3 124 25 114 41 125C68 103 95 126 96 144C107 143 122 148 127 170H0M205 170C206 154 224 151 235 155C238 125 264 118 282 132C289 109 312 109 320 113V170Z"
                      fill="white"
                      opacity=".53"
                    />
                  </svg>
                  <svg viewBox="0 0 88 90" class="moon" fill="none" stroke-linejoin="round">
                    <path
                      d="M55 4C20 2 13 39 30 58C44 75 75 73 83 43C53 60 28 26 55 4Z"
                      fill="currentColor"
                      stroke="white"
                      stroke-width="4"
                    />
                    <path
                      d="M67 11L71 21L82 24L72 30L71 41L63 33L52 35L57 25L52 15L63 18Z"
                      fill="#ffd064"
                      stroke="white"
                      stroke-width="3"
                    />
                  </svg>
                  <svg viewBox="0 0 86 86" class="constellation" stroke="white" fill="white">
                    <path d="M7 32L31 14L62 30L49 55L74 77" stroke-width="2" fill="none" />
                    <circle cx="7" cy="32" r="3" />
                    <circle cx="62" cy="30" r="4" />
                    <circle cx="74" cy="77" r="3" />
                    <path
                      d="M31 1Q33 11 42 14Q33 17 31 27Q29 17 19 14Q29 11 31 1M49 43Q51 53 61 55Q51 57 49 67Q47 57 37 55Q47 53 49 43"
                      fill="currentColor"
                      stroke-width="2"
                    />
                  </svg>
                  <i>✦</i><i>✦</i>
                </div>

                <div
                  class="preview-content"
                  :style="{
                    '--w': widget.defaultSize.width + 'px',
                    '--h': widget.defaultSize.height + 'px'
                  }"
                >
                  <component :is="widget.component" :preview-mode="true" />
                </div>
                <svg
                  class="star-cluster"
                  viewBox="0 0 112 66"
                  fill="none"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M16 30Q65 38 105 9"
                    stroke="white"
                    stroke-width="2.5"
                    stroke-dasharray="3 4"
                  />
                  <path
                    d="M8 40L24 29L23 10Q23 5 28 8L45 20L64 14Q69 13 67 18L60 36L72 51Q75 55 70 55L50 55L39 69Q35 73 33 68L27 51L9 46Q4 44 8 40Z"
                    transform="translate(2 -2) scale(.91)"
                    fill="currentColor"
                    stroke="white"
                    stroke-width="6"
                  />
                  <path
                    d="M17 36L31 28L29 16L41 25L55 20L44 35L33 41Z"
                    fill="white"
                    opacity=".44"
                  />
                  <path
                    d="M78 8L82 16L91 17L84 24L85 33L77 28L68 32L70 23L64 16L73 16Z"
                    fill="#ffcf61"
                    stroke="white"
                    stroke-width="3"
                  />
                  <path d="M101 0Q102 7 110 9Q103 11 101 18Q99 11 92 9Q99 7 101 0" fill="white" />
                </svg>
              </div>
              <div class="widget-meta">
                <h3><font-awesome-icon :icon="widget.icon" /> {{ widget.name }}</h3>
                <button
                  class="add"
                  :disabled="!store.loaded || busy.has(widget.id)"
                  :aria-label="'添加' + widget.name"
                  :title="'添加' + widget.name + '到桌面'"
                  @click="add(widget.id)"
                >
                  <font-awesome-icon
                    :icon="busy.has(widget.id) ? 'spinner' : 'plus'"
                    :spin="busy.has(widget.id)"
                  />
                  添加
                </button>
              </div>
              <p>
                {{
                  widget.id === 'clock' ? '查看日期和时间，支持 12 / 24 小时制' : widget.description
                }}
              </p>
            </article>
            <aside class="guide" aria-label="小组件使用技巧">
              <div class="tip-head">
                <font-awesome-icon icon="book" /> 桌面小技巧
                <button
                  title="下一条技巧"
                  aria-label="下一条技巧"
                  @click="tipIndex = (tipIndex + 1) % tips.length"
                >
                  <font-awesome-icon icon="arrows-rotate" />
                </button>
              </div>
              <div class="tip-body" aria-live="polite">
                <strong>{{ tips[tipIndex].title }}</strong>
                <p>{{ tips[tipIndex].text }}</p>
              </div>
              <div class="pages" aria-hidden="true">
                <span v-for="(_, i) in tips" :key="i" :class="{ active: i === tipIndex }"></span>
              </div>
              <svg
                class="wand"
                viewBox="0 0 104 108"
                aria-hidden="true"
                stroke="white"
                stroke-width="3"
                stroke-linejoin="round"
              >
                <g transform="rotate(35 52 54)">
                  <rect x="46" y="32" width="12" height="76" rx="6" fill="#c1a0ea" />
                  <path
                    d="M47 62L57 53M47 79L57 70M47 95L57 86"
                    stroke="#ffe2ec"
                    stroke-width="5"
                  />
                  <path
                    d="M52 0L63 19L84 22L69 39L72 60L52 50L32 60L35 38L20 22L42 19Z"
                    fill="#ffcd68"
                  />
                  <path
                    d="M52 14L58 25L69 27L60 35L62 46L52 41L42 46L44 35L36 27L47 25Z"
                    fill="#fff1b3"
                    stroke="none"
                  />
                </g>
                <path
                  d="M23 16Q25 29 35 29Q24 30 23 42Q22 30 11 29Q22 29 23 16M76 71Q78 84 88 84Q77 85 76 97Q75 85 64 84Q75 84 76 71"
                  fill="#ffafca"
                />
              </svg>
            </aside>
          </div>
        </section>
      </div>
    </div>
    <ConfirmDialog
      v-model="showConfirm"
      title="删除小组件"
      :message="
        '确定从桌面移除「' + deleting.name + '」并删除这个实例的配置吗？如需保留，请改用隐藏。'
      "
      @confirm="remove"
    />
  </section>
</template>

<script setup lang="ts">
import PageHeading from '../components/main/PageHeading.vue'
import { onMounted, onUnmounted, ref } from 'vue'
import { faEye } from '@fortawesome/free-solid-svg-icons/faEye'
import { faEyeSlash } from '@fortawesome/free-solid-svg-icons/faEyeSlash'
import type { WidgetInstance } from '@shared/types/widget'
import { useWidgetStore } from '../stores/useWidgetStore'
import { WidgetManager } from '../services/widgetManager'
import { widgetRegistry } from '../services/widgetRegistry'
import { NotificationService } from '../services/NotificationService'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import RoundedButton from '../components/RoundedButton.vue'

const plugins = ref(false)
const tipIndex = ref(0)
const tips = [
  { title: '把时钟留在手边', text: '点图钉固定小组件，它会留在其他窗口上方。' },
  { title: '腾出桌面空间', text: '点击眼睛图标暂时隐藏小组件，随时可以恢复。' },
  { title: '换个位置', text: '取消固定后，按住小组件顶部拖到喜欢的位置。' }
]
const store = useWidgetStore()
const manager = WidgetManager.getInstance()
const widgets = widgetRegistry.getAll()
const notifications = NotificationService.getInstance()
const busy = ref(new Set<string>())
const loading = ref(true)
const showConfirm = ref(false)
const deleting = ref({ id: '', name: '' })

function instanceName(instance: WidgetInstance): string {
  const name = widgetRegistry.get(instance.widgetId)?.name ?? instance.widgetId
  const group = store.instances.filter((item) => item.widgetId === instance.widgetId)
  return group.length > 1
    ? name + ' ' + (group.findIndex((item) => item.id === instance.id) + 1)
    : name
}

async function run(id: string, operation: () => Promise<void>): Promise<void> {
  if (busy.value.has(id)) return
  busy.value.add(id)
  try {
    await operation()
  } catch (error) {
    notifications.error({
      title: '小组件操作失败',
      message: error instanceof Error ? error.message : String(error)
    })
  } finally {
    busy.value.delete(id)
  }
}

function add(widgetId: string): void {
  void run(widgetId, async () => {
    const offset = (store.instances.length % 8) * 30
    const instance = manager.createInstance(widgetId, {
      enabled: true,
      position: { x: 90 + offset, y: 70 + offset }
    })
    if (!instance || !(await store.addInstance(instance)))
      throw new Error('无法添加小组件，请重试。')
    busy.value.add(instance.id)
    try {
      if (!(await store.createWindow(instance.id))) {
        await store.toggleEnabled(instance.id, false)
        throw new Error('小组件已添加，但窗口未能打开。请在「我的小组件」中重试显示。')
      }
    } finally {
      busy.value.delete(instance.id)
    }
  })
}

function toggleVisibility({ id, enabled }: WidgetInstance): void {
  void run(id, async () => {
    if (!(await store.toggleEnabled(id, !enabled))) throw new Error('无法保存显示设置。')
    const changed = enabled ? await store.closeWindow(id) : await store.createWindow(id)
    if (!changed) {
      await store.toggleEnabled(id, enabled)
      throw new Error(enabled ? '无法隐藏小组件。' : '无法打开小组件。')
    }
  })
}

function pin(instance: WidgetInstance): void {
  void run(instance.id, async () => {
    const result = await window.api.widgetManager.togglePin(instance.id, !instance.pinned)
    if (!result.success) throw new Error(result.error || '无法更改固定状态。')
  })
}

function requestDelete(instance: WidgetInstance): void {
  deleting.value = { id: instance.id, name: instanceName(instance) }
  showConfirm.value = true
}

function remove(): void {
  const id = deleting.value.id
  void run(id, async () => {
    if (!(await store.deleteInstance(id))) throw new Error('无法删除小组件。')
  })
}

async function load(): Promise<void> {
  loading.value = true
  await store.loadConfig()
  loading.value = false
}

let unsubscribe: (() => void) | undefined
onMounted(() => {
  manager.registerWidgets(widgets.filter((widget) => !manager.isRegistered(widget.id)))
  // 订阅只存活到离开工坊，避免反复切换页面时累积监听器。
  unsubscribe = window.api.widgetManager.onConfigChanged((config) => {
    store.instances = config.instances
    store.globalSettings = config.globalSettings
  })
  void load()
})
onUnmounted(() => unsubscribe?.())
</script>

<style scoped>
.workshop {
  --brand: #fb7299;
  --line: #f2e4ee;
  --muted: #777586;
  --ink: #393645;
  --gap: clamp(12px, 1.8vh, 22px);
  height: 100%;
  overflow: auto;
  color: var(--ink);
  background: transparent;
  text-align: left;
  padding: var(--page-padding);
  font:
    14px/1.5 'Microsoft YaHei UI',
    system-ui,
    sans-serif;
}
.workshop-inner {
  height: 100%;
  min-height: 390px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--gap);
}
h2,
h3,
p,
ul {
  margin: 0;
}
header,
h2,
h3,
button,
.mode,
li,
.widget-meta,
.tip-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
header,
.widget-meta {
  justify-content: space-between;
}
h2 {
  font-size: clamp(16px, 1.05vw, 19px);
}
h2 > svg {
  color: var(--brand);
}
small,
p {
  font-size: clamp(12px, 0.8vw, 14px);
  font-weight: 400;
  color: var(--muted);
}
h2 small {
  color: #b74e71;
  background: #fff0f5;
  padding: 2px 9px;
  border-radius: 20px;
  font-size: 12px;
}
button {
  border: 0;
  color: var(--muted);
  font: inherit;
  cursor: pointer;
  border-radius: 10px;
  background: transparent;
  justify-content: center;
  transition:
    background 0.2s,
    color 0.2s;
}
button:focus-visible {
  outline: 3px solid #a272c8;
  outline-offset: 1px;
}
button:hover:not(:disabled) {
  color: #bb456a;
  background: #fff0f5;
}
button:disabled {
  cursor: default;
  opacity: 0.5;
}
.mode,
.instances,
.library,
article,
.guide {
  background: var(--sheet, white);
  backdrop-filter: var(--glass-filter, none);
  border: 1px solid var(--glass-line, var(--line));
  border-radius: 20px;
  box-shadow: var(--glass-shadow, 0 5px 17px #9d729411);
}
.mode {
  padding: 4px;
  gap: 4px;
  border-radius: 15px;
}
.mode button {
  padding: 7px 18px;
  font-weight: 600;
  font-size: 13px;
}
button[aria-pressed='true'] {
  background: var(--brand);
  color: white;
  box-shadow: 0 3px 9px #fb729930;
}
button[aria-pressed='true']:hover:not(:disabled) {
  background: #ee5c8b;
  color: white;
}
.workshop-layout {
  display: grid;
  grid-template-columns: clamp(278px, 24vw, 395px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: clamp(18px, 1.65vw, 32px);
}
.instances {
  background: var(--veil, white);
  padding: clamp(13px, 1.3vw, 24px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}
.instances h2 small {
  margin-left: auto;
}
.instances > h2 {
  padding: 0 2px 13px;
  border-bottom: 1px dashed #eedde8;
}
ul {
  list-style: none;
  overflow: auto;
  padding: 0;
  flex: 1;
  z-index: 1;
}
li {
  gap: 4px;
  padding: clamp(9px, 1.7vh, 18px) 0;
  border-bottom: 1px solid #f4edf3;
}
.symbol {
  display: grid;
  place-items: center;
  color: var(--accent);
  background: var(--sky);
  width: clamp(34px, 2.7vw, 47px);
  aspect-ratio: 1;
  border-radius: 12px;
  margin-right: 5px;
  font-size: 17px;
}
.instance-label {
  display: grid;
  min-width: 0;
  flex: 1;
}
.instance-label strong {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: clamp(13px, 0.9vw, 16px);
}
.instance-label small {
  font-size: 12px;
}
li button {
  width: clamp(27px, 2vw, 34px);
  aspect-ratio: 1;
  font-size: 13px;
}
li .remove:hover:not(:disabled) {
  color: #cc3f57;
}
.desk-footer {
  margin: auto -10% -10%;
  pointer-events: none;
  height: clamp(68px, 12vh, 125px);
}
.desk-footer svg {
  width: 100%;
  height: 100%;
}
.empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-direction: column;
  text-align: center;
}
.illustrated {
  background: radial-gradient(ellipse at center, #ffeff755, transparent 70%);
}
.story {
  width: 95%;
  max-height: 57%;
  overflow: visible;
}
.intro strong {
  font-size: clamp(15px, 1.05vw, 20px);
}
.intro p {
  margin-top: 9px;
  line-height: 1.8;
}
.catalog {
  grid-template-columns: 1fr;
}
.catalog .instances {
  background:
    radial-gradient(circle at 5% 2%, #ffe1ec, transparent 37%),
    radial-gradient(circle at 96% 100%, #e9deff, transparent 38%),
    radial-gradient(circle, #efddeb 1px, transparent 1.5px) 0 0 /18px 18px,
    #fffbfe;
}
.catalog .empty {
  flex-direction: row;
  gap: clamp(30px, 6vw, 110px);
  text-align: left;
  background: radial-gradient(ellipse at center, white 25%, transparent 75%);
}
.catalog .story {
  width: 42%;
  max-width: 615px;
  max-height: 88%;
}
.catalog h2 {
  font-size: clamp(25px, 2.2vw, 38px);
}
.catalog p {
  font-size: clamp(14px, 0.95vw, 18px);
}
.catalog .button {
  color: white;
  background: var(--brand);
  border: none;
  border-radius: 13px;
  font-size: 15px;
  padding: 12px 19px;
  margin-top: 24px;
  gap: 14px;
  box-shadow: 0 4px 12px #fb72992e;
}
.library {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: clamp(10px, 1.5vh, 17px);
  min-height: 0;
  min-width: 0;
  padding: clamp(12px, 1.25vw, 22px);
  background: #faf5fb;
}
.library > h2 {
  padding: 0 2px clamp(8px, 1.15vh, 13px);
  border-bottom: 1px dashed #eedde8;
}
.library article {
  background: #fff;
  border-color: #efe4ef;
  backdrop-filter: none;
  box-shadow: 0 3px 10px #62426e0d;
}
.library article:hover {
  border-color: var(--accent);
}
.previews {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-auto-rows: minmax(0, 1fr);
  gap: var(--gap);
}
[data-kind] {
  --sky: #ffe0ed;
  --dawn: #fff1d8;
  --accent: #fd88ac;
}
[data-kind='daily-quote'] {
  --sky: #e5d9ff;
  --dawn: #ffebfa;
  --accent: #a488e0;
}
[data-kind='weather'] {
  --sky: #c5e7ff;
  --dawn: #ddfbff;
  --accent: #64baf3;
}
[data-kind='todo'] {
  --sky: #caf2ed;
  --dawn: #f3f7d9;
  --accent: #45bbaa;
}
[data-kind='note'] {
  --sky: #ffe4bc;
  --dawn: #fff3d7;
  --accent: #f4a05e;
}
article {
  min-width: 0;
  padding: clamp(7px, 0.68vw, 13px);
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto auto;
  position: relative;
}
article:hover {
  border-color: var(--accent);
  box-shadow: 0 6px 20px #97658b18;
}
.preview {
  container-type: size;
  overflow: clip;
  overflow-clip-margin: 18px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  min-height: 0;
  isolation: isolate;
}
.preview-content {
  flex: none;
  width: var(--w);
  height: var(--h);
  transform: scale(min(1, (100cqw - 38px) / var(--w), (100cqh - 18px) / var(--h)));
  pointer-events: none;
  filter: drop-shadow(0 4px 7px #63406718);
}
.preview-content > :deep(*) {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
.widget-meta {
  padding: clamp(12px, 1.9vh, 20px) 6px 4px 8px;
}
h3 {
  font-size: clamp(14px, 0.98vw, 18px);
}
h3 svg {
  color: var(--accent);
}
article p {
  margin: 1px 8px 8px;
  line-height: 1.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.add {
  flex-shrink: 0;
  font-size: clamp(12px, 0.85vw, 14px);
  font-weight: 600;
  gap: 4px;
  color: #c7456d;
  background: #fff0f5;
  padding: 6px 11px;
  border-radius: 10px;
}
.add:hover:not(:disabled) {
  background: var(--brand);
  color: white;
}
.guide {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: clamp(13px, 1.55vw, 30px);
  background:
    radial-gradient(circle at 92% 85%, white 0%, transparent 34%),
    linear-gradient(140deg, #fff4fa, #eee6ff);
  border-color: white;
  outline: 1px solid #eadaf3;
  outline-offset: -5px;
}
.tip-head {
  font-weight: 600;
  color: #9771ba;
  font-size: clamp(13px, 0.95vw, 16px);
}
.tip-head button {
  margin-left: auto;
  width: 30px;
  height: 30px;
  color: #9174af;
  background: white;
  border-radius: 50%;
}
.tip-body {
  width: 73%;
}
.tip-body strong {
  font-size: clamp(15px, 1.3vw, 25px);
}
.tip-body p {
  color: #746484;
  margin-top: 6px;
  font-size: clamp(12px, 0.93vw, 16px);
  line-height: 1.7;
}
.pages {
  display: flex;
  gap: 5px;
}
.pages span {
  background: #d9c5eb;
  width: 7px;
  height: 7px;
  border-radius: 8px;
}
.pages .active {
  background: #ac81d6;
  width: 20px;
}
.wand {
  width: 30%;
  position: absolute;
  right: 3%;
  bottom: 9%;
  z-index: -1;
  filter: drop-shadow(0 5px 6px #aa83cd31);
}
@media (max-height: 735px) {
  article p {
    display: none;
  }
  .widget-meta {
    padding: 12px 5px 2px;
  }
  .add {
    padding: 5px 10px;
  }
  .story {
    max-height: 58%;
  }
}

.sky,
.orbit {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.sky {
  border-radius: inherit;
  background:
    radial-gradient(circle, #ffffff8c 1px, transparent 1.3px) 0 0 / 15px 15px,
    linear-gradient(135deg, var(--sky), var(--dawn));
  color: var(--accent);
}
.moon,
.constellation {
  position: absolute;
  width: 21%;
  max-width: 82px;
}
.moon {
  top: 8%;
  right: 4%;
}
.constellation {
  top: 9%;
  left: 6%;
}
i {
  position: absolute;
  right: 8%;
  bottom: 8%;
  font: 22px/1 system-ui;
  color: white;
}
i:last-child {
  right: 15%;
  bottom: 16%;
  font-size: 14px;
}
.star-cluster {
  position: absolute;
  bottom: -15px;
  left: 0;
  width: clamp(66px, 6.6vw, 106px);
  color: var(--accent);
  pointer-events: none;
  filter: drop-shadow(0 2px 2px #7b51902a);
  transition: transform 0.24s;
  transform-origin: 35% 56%;
}
@media (prefers-reduced-motion: no-preference) {
  article:hover .star-cluster {
    transform: rotate(-9deg) scale(1.08);
  }
}
</style>
