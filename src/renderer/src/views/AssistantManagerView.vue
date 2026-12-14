<template>
  <AssistantEditorView
    v-if="editor"
    :editing-assistant="editor.assistant"
    @cancel="editor = null"
    @success="onSaved"
  />
  <section v-else class="assistant-manager" aria-labelledby="assistant-heading">
    <div class="manager-inner">
      <PageHeading
        id="assistant-heading"
        title="助手管理"
        description="管理助手状态、配置和相关信息"
      />

      <div class="manager-layout">
        <aside class="roster panel">
          <h2>
            我的助手 <span>{{ assistants.length }}</span>
          </h2>
          <div class="roster-list" aria-label="助手列表">
            <button
              v-for="assistant in assistants"
              :key="assistant.name"
              class="roster-item"
              :aria-pressed="assistant.name === current?.name"
              :disabled="!!busy || syncing.has(assistant.name)"
              :title="assistant.name"
              @click="selectAssistant(assistant)"
              @contextmenu.prevent="showMenu($event, assistant)"
            >
              <span class="avatar">
                <img
                  v-if="avatarUrl(assistant)"
                  :src="avatarUrl(assistant)"
                  alt=""
                  @error="badAvatars.add(assistant.name)"
                />
                <template v-else>{{ assistant.name.slice(0, 1) }}</template>
              </span>
              <strong>{{
                syncing.has(assistant.name)
                  ? '资源更新中'
                  : busy === assistant.name
                    ? '切换中…'
                    : assistant.name
              }}</strong>
              <span v-if="assistant.name === current?.name" class="selected"
                ><font-awesome-icon icon="check"
              /></span>
            </button>
            <button class="new-card" :disabled="!!busy" @click="openEditor(null)">
              <span><font-awesome-icon icon="plus" /></span>添加助手
            </button>
          </div>
        </aside>

        <template v-if="current">
          <section :key="current.name" class="profile panel">
            <div class="profile-top">
              <div class="identity">
                <h2 :title="current.name">{{ current.name }}</h2>
                <span v-if="current.alias" :title="current.alias">{{
                  current.alias.replace(/[,，]/g, ' · ')
                }}</span>
              </div>
              <button
                class="edit"
                title="编辑助手"
                aria-label="编辑助手"
                :disabled="locked"
                @click="openEditor(current)"
              >
                <font-awesome-icon icon="pen" />编辑
              </button>
              <button
                v-if="current.name !== '澪'"
                class="remove"
                title="删除助手"
                aria-label="删除助手"
                :disabled="locked"
                @click="requestDelete(current)"
              >
                <font-awesome-icon icon="trash" />
              </button>
            </div>
            <div class="facts">
              <div class="birthday">
                <font-awesome-icon :icon="faCakeCandles" /><span>生日</span
                ><b>{{ current.birthday ? birthday(current.birthday) : '—' }}</b>
              </div>
              <div class="height">
                <font-awesome-icon :icon="faRulerVertical" /><span>身高</span
                ><b>{{ measurement(current.height, 'cm') }}</b>
              </div>
              <div class="weight">
                <font-awesome-icon :icon="faWeightScale" /><span>体重</span
                ><b>{{ measurement(current.weight, 'kg') }}</b>
              </div>
            </div>
            <h3>角色介绍</h3>
            <div class="bio" tabindex="0" aria-label="角色介绍">
              <p v-for="(paragraph, index) in description.split(/\r?\n\s*\r?\n/)" :key="index">
                {{ paragraph }}
              </p>
            </div>
          </section>

          <article
            class="poster"
            :style="{ '--hue': hue }"
            :aria-label="current.name + '的立绘展示'"
          >
            <svg class="melody" viewBox="0 0 510 610" fill="none" aria-hidden="true">
              <defs>
                <path id="melody-line" d="M-40 387C83 535 182 534 332 302Q423 157 564 198" />
                <g id="duet-note" fill="currentColor">
                  <path d="M0 1V-31L25-39V-5H22V-30L3-24V1Z" />
                  <ellipse cx="-4" cy="1" rx="8" ry="5.4" transform="rotate(-18 -4 1)" />
                  <ellipse cx="18" cy="-6" rx="8" ry="5.4" transform="rotate(-18 18 -6)" />
                </g>
              </defs>
              <g stroke="white" stroke-width="1.7" opacity=".9">
                <use v-for="i in 5" :key="i" href="#melody-line" :y="(i - 1) * 10" />
              </g>
              <use href="#duet-note" transform="translate(428 239) rotate(-10)" color="white" />
              <use
                href="#duet-note"
                transform="translate(47 482) scale(.75) rotate(12)"
                color="white"
              />
            </svg>
            <div class="scallop" aria-hidden="true" />
            <div class="halo" aria-hidden="true"></div>
            <div class="streamers" aria-hidden="true">
              <svg viewBox="0 0 400 540" preserveAspectRatio="none">
                <defs>
                  <path
                    id="look-star"
                    d="M0 -15 C2 -4 4 -2 12 0 C4 2 2 4 0 15 C-2 4 -4 2 -12 0 C-4 -2 -2 -4 0 -15"
                  />
                  <path
                    id="look-heart"
                    d="M0 10C-4 7 -15 0 -10 -7Q-6 -12 0 -6Q6 -12 10 -7C15 0 4 7 0 10Z"
                  />
                </defs>
                <g fill="white">
                  <use href="#look-star" transform="translate(83 105) scale(1.4)" />
                  <use href="#look-star" transform="translate(62 127) scale(.58)" />
                  <use href="#look-star" transform="translate(338 332) scale(1.25)" />
                  <use href="#look-star" transform="translate(321 348) scale(.55)" />
                  <use href="#look-heart" transform="translate(78 357) rotate(-20)" />
                  <use href="#look-heart" transform="translate(335 147) rotate(15) scale(.75)" />
                </g>
                <g fill="#ffd676" stroke="white" stroke-width="2">
                  <use href="#look-star" transform="translate(100 134) scale(.8)" />
                  <use href="#look-star" transform="translate(304 100) scale(1.15)" />
                  <use href="#look-star" transform="translate(49 320) scale(1.2)" />
                  <use href="#look-star" transform="translate(360 364) scale(.8)" />
                </g>
                <g fill="var(--edge)">
                  <use href="#look-heart" transform="translate(385 178) scale(.48)" />
                  <use href="#look-heart" transform="translate(385 201) scale(.48)" />
                  <use href="#look-heart" transform="translate(385 224) scale(.48)" />
                </g>
              </svg>
            </div>
            <Transition name="pose">
              <img
                :key="portrait"
                class="character"
                :class="{ office: petOpen, custom: !petOpen && !!artwork }"
                :src="portrait"
                :alt="petOpen ? '执勤立绘' : '日常立绘'"
                @error="artwork = ''"
              />
            </Transition>
            <aside class="bond" aria-label="相伴记录">
              <span><font-awesome-icon :icon="faCalendarDays" />相伴</span><b>{{ days }} 天</b>
              <span><font-awesome-icon icon="heart" />好感度</span
              ><b>{{ current.userState.love }}</b>
            </aside>
            <button
              class="pet-action"
              role="switch"
              aria-label="桌宠模式"
              :aria-checked="petOpen"
              :disabled="petBusy || locked"
              @click="togglePet(!petOpen)"
            >
              <font-awesome-icon icon="paw" />
              {{ petBusy ? '切换中…' : '桌宠模式' }}<span aria-hidden="true"></span>
            </button>
          </article>
        </template>
        <div v-else-if="loading" class="empty"><Loader /> 正在加载助手…</div>
        <div v-else class="empty">
          <img src="../assets/images/助手Q版.png" alt="" />
          <h2>{{ loadFailed ? '暂时无法读取助手' : '迎接第一位助手' }}</h2>
          <RoundedButton v-if="loadFailed" @click="loadAssistants">重新加载</RoundedButton>
          <RoundedButton v-else-if="assistants.length" @click="selectAssistant(assistants[0])"
            >选择 {{ assistants[0].name }}</RoundedButton
          >
          <p v-else>点击「添加助手」，创建新角色或导入已有的角色卡。</p>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="menu" class="assistant-menu" :style="menu.style" @keydown.esc="menu = null">
        <button @click="openEditor(menu.assistant)">
          <font-awesome-icon icon="fa-solid fa-pen" /> 编辑助手
        </button>
        <button :disabled="menu.assistant.name === '澪'" @click="requestDelete(menu.assistant)">
          <font-awesome-icon icon="fa-solid fa-trash" /> 删除助手
        </button>
      </div>
    </Teleport>
    <ConfirmDialog
      v-model="showConfirm"
      title="删除助手"
      :message="'确定删除「' + deleting + '」及其本地资料、资源和记录吗？删除后无法恢复。'"
      @confirm="deleteAssistant"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import PageHeading from '../components/main/PageHeading.vue'
import { portraitHue } from '../utils/portraitHue'
import { useConfigStore } from '../stores/useConfigStore'
import type { AssistantInfo } from '../services/assistantManager'
import { NotificationService } from '../services/NotificationService'
import AssistantEditorView from './AssistantEditorView.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import Loader from '../components/Loader.vue'
import RoundedButton from '../components/RoundedButton.vue'
import { faCakeCandles } from '@fortawesome/free-solid-svg-icons/faCakeCandles'
import { faWeightScale } from '@fortawesome/free-solid-svg-icons/faWeightScale'
import { faRulerVertical } from '@fortawesome/free-solid-svg-icons/faRulerVertical'
import { faCalendarDays } from '@fortawesome/free-solid-svg-icons/faCalendarDays'
import sidePortrait from '../assets/images/assistant.png'
import defaultAvatar from '../assets/images/assistant_avatar_medium.png'
import officePortrait from '../assets/images/assistant_office.png'

const configStore = useConfigStore()
const api = window.api.assistant
const notifications = NotificationService.getInstance()
const assistants = ref<AssistantInfo[]>([])
const current = ref<AssistantInfo | null>(null)
const loading = ref(true)
const loadFailed = ref(false)
const busy = ref('')
const syncing = ref(new Set<string>())
const locked = computed(
  () => !!busy.value || !current.value || syncing.value.has(current.value.name)
)
const petOpen = ref(configStore.config.assistantEnabled)
const petBusy = ref(false)
const editor = ref<{ assistant: AssistantInfo | null } | null>(null)
const showConfirm = ref(false)
const deleting = ref('')
const menu = ref<{ assistant: AssistantInfo; style: { top: string; left: string } } | null>(null)
const badAvatars = ref(new Set<string>())
const artwork = ref('')
const revision = ref(Date.now())
const days = computed(() => {
  const since = current.value?.userState.firstMeetTime
  return since ? Math.max(1, Math.floor((Date.now() / 1000 - since) / 86400)) : 0
})

function birthday(value: string): string {
  const match = /^(?:\d{4}[-/])?(\d{1,2})[-/](\d{1,2})(?:T.*)?$/.exec(value)
  return match ? Number(match[1]) + '月' + Number(match[2]) + '日' : value
}

function measurement(value: string | number, unit: 'cm' | 'kg'): string {
  const label = String(value ?? '').trim()
  if (!label || Number(label) === 0) return '—'
  return /^\d+(\.\d+)?$/.test(label) ? label + ' ' + unit : label
}

function resourceUrl(path: string): string {
  if (!path) return ''
  const localPath = path
    .replace(/^app-resource:\/\//, '')
    .split('?')[0]
    .replaceAll('\\', '/')
  return 'app-resource://' + localPath + '?v=' + revision.value
}

function avatarUrl(assistant: AssistantInfo): string {
  if (assistant.avatar && !badAvatars.value.has(assistant.name))
    return resourceUrl(assistant.avatar)
  return assistant.name === '澪' ? defaultAvatar : ''
}

const description = computed(
  () =>
    current.value?.description
      ?.trim()
      .replace(/([\u3400-\u9fff])[ \t]*\r?\n[ \t]*(?=[\u3400-\u9fff])/g, '$1') ||
    '还没有角色介绍，点「编辑助手」为我写一段吧。'
)
const restingPortrait = computed(() => artwork.value || sidePortrait)
const portrait = computed(() => (petOpen.value ? officePortrait : restingPortrait.value))
const hue = ref(342)
// 执勤时仍以日常立绘取色，切换姿势时底色保持一致。
watch(
  restingPortrait,
  async (src, _, onCleanup) => {
    let cancelled = false
    onCleanup(() => {
      cancelled = true
    })
    const next = await portraitHue(src)
    if (!cancelled) hue.value = next
  },
  { immediate: true }
)

watch([() => current.value?.name, revision], async ([name], _previous, onCleanup) => {
  let cancelled = false
  onCleanup(() => {
    cancelled = true
  })
  artwork.value = ''
  if (!name) return
  try {
    const result = await api.getAssistantAssets(name)
    if (result.success && !cancelled) artwork.value = resourceUrl(result.data.characterImages)
  } catch {
    // 角色可以没有独立资源包。
  }
})

function applyProfiles(payload: {
  assistants: AssistantInfo[]
  currentAssistant: AssistantInfo | null
}): void {
  assistants.value = payload.assistants
  current.value = payload.currentAssistant
  menu.value = null
}

async function loadAssistants(): Promise<void> {
  loading.value = true
  try {
    const refresh = await api.refreshAssistantData()
    if (!refresh.success) throw new Error(refresh.error)
    const [all, active] = await Promise.all([api.getAllAssistants(), api.getCurrentAssistant()])
    if (!all.success) throw new Error(all.error)
    applyProfiles({
      assistants: all.data ?? [],
      currentAssistant: active.success ? active.data : null
    })
    loadFailed.value = false
  } catch (error) {
    loadFailed.value = true
    notifications.error({ title: '加载助手失败', message: String(error) })
  } finally {
    loading.value = false
  }
}

async function selectAssistant(assistant: AssistantInfo): Promise<void> {
  if (busy.value || syncing.value.has(assistant.name) || assistant.name === current.value?.name)
    return
  busy.value = assistant.name
  try {
    const result = await api.switchAssistant(assistant.name)
    if (!result.success) throw new Error(result.error)
    current.value = result.data
  } catch (error) {
    notifications.error({ title: '切换助手失败', message: String(error) })
  } finally {
    busy.value = ''
  }
}

watch(
  () => configStore.config.assistantEnabled,
  (enabled) => {
    petOpen.value = enabled
  }
)
async function togglePet(enabled: boolean): Promise<void> {
  if (petBusy.value) return
  petBusy.value = true
  try {
    if (enabled) api.openAssistant()
    else api.closeAssistant()
    await configStore.updateConfig('assistantEnabled', enabled)
    petOpen.value = enabled
  } catch (error) {
    notifications.error({ title: '桌宠设置失败', message: String(error) })
    petOpen.value = await api.getAssistantStatus()
  } finally {
    petBusy.value = false
  }
}

function showMenu(event: MouseEvent, assistant: AssistantInfo): void {
  if (busy.value || syncing.value.has(assistant.name)) return
  menu.value = {
    assistant,
    style: {
      top: Math.min(event.clientY, window.innerHeight - 104) + 'px',
      left: Math.min(event.clientX, window.innerWidth - 148) + 'px'
    }
  }
}
function dismissMenu(event: Event): void {
  if (menu.value && !(event.target as Element)?.closest?.('.assistant-menu')) menu.value = null
}
function dismissByKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  menu.value = null
  showConfirm.value = false
}

function openEditor(assistant: AssistantInfo | null): void {
  menu.value = null
  editor.value = { assistant }
}
function onSaved(): void {
  editor.value = null
  badAvatars.value.clear()
  revision.value = Date.now()
  // 主进程保存完成时已广播最新的助手列表。
}

function requestDelete(assistant: AssistantInfo): void {
  menu.value = null
  if (assistant.name === '澪' || syncing.value.has(assistant.name)) return
  deleting.value = assistant.name
  showConfirm.value = true
}

async function deleteAssistant(): Promise<void> {
  if (!deleting.value || busy.value) return
  busy.value = deleting.value
  try {
    const result = await api.deleteAssistant(deleting.value)
    if (!result.success) throw new Error(result.error)
  } catch (error) {
    notifications.error({ title: '删除助手失败', message: String(error) })
  } finally {
    deleting.value = ''
    busy.value = ''
  }
}

function updateProgress({
  status,
  assistantName,
  progress
}: {
  status?: string
  assistantName?: string
  progress?: number
}): void {
  if (status === 'idle' || status === 'completed') syncing.value.clear()
  else if (assistantName) {
    if (status === 'failed' || (progress ?? 0) >= 100) syncing.value.delete(assistantName)
    else if (status === 'downloading' || progress !== undefined) syncing.value.add(assistantName)
  }
}

const unsubscribe: Array<() => void> = []
onMounted(() => {
  unsubscribe.push(
    api.onUploadProgress(updateProgress),
    api.onDownloadProgress(updateProgress),
    api.onAssistantDataUpdated(applyProfiles)
  )
  document.addEventListener('pointerdown', dismissMenu)
  document.addEventListener('keydown', dismissByKey)
  void api.getAssistantStatus().then((open) => {
    if (!petBusy.value) petOpen.value = open
  })
  void loadAssistants()
})
onUnmounted(() => {
  unsubscribe.forEach((remove) => remove())
  document.removeEventListener('pointerdown', dismissMenu)
  document.removeEventListener('keydown', dismissByKey)
})
</script>

<style scoped>
.assistant-manager,
.assistant-menu {
  --brand: #fb7299;
  --ink: #393645;
  --muted: #787588;
  --line: #f1e4ee;
  color: var(--ink);
  font:
    14px/1.5 'Microsoft YaHei UI',
    system-ui,
    sans-serif;
  text-align: left;
}
.assistant-manager {
  --gap: clamp(12px, 1.8vh, 22px);
  height: 100%;
  padding: var(--page-padding);
}
.manager-inner {
  height: 100%;
  min-height: 390px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: var(--gap);
}
h1,
h2,
h3,
p {
  margin: 0;
}
button {
  font: inherit;
  background: transparent;
  color: inherit;
  border: 0;
  cursor: pointer;
  padding: 0;
}
button:focus-visible,
.bio:focus-visible {
  outline: 2px solid #a95597;
  outline-offset: -2px;
}
button:disabled {
  opacity: 0.6;
  cursor: default;
}
.roster h2,
.profile-top,
.edit,
h3,
.assistant-menu button {
  display: flex;
  align-items: center;
  gap: 10px;
}
.manager-layout {
  display: grid;
  grid-template-columns: 24% minmax(0, 1fr) 37%;
  gap: clamp(14px, 1.45vw, 26px);
  grid-template-rows: minmax(0, 1fr);
}
.panel,
.poster,
.empty {
  min-width: 0;
  background: white;
  border: 1px solid var(--line);
  border-radius: 22px;
  box-shadow: 0 5px 20px #9b688512;
  overflow: hidden;
  position: relative;
}
.roster {
  padding: clamp(14px, 1.4vw, 24px);
  display: flex;
  flex-direction: column;
  gap: clamp(12px, 1.9vh, 20px);
}
.roster h2 {
  gap: 8px;
  font-size: clamp(16px, 1.1vw, 19px);
}
.roster h2 span {
  font-size: 12px;
  background: #fff0f5;
  color: #d44973;
  padding: 1px 9px;
  border-radius: 15px;
}
.roster-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 9px;
  align-content: start;
  overflow: auto;
  min-height: 0;
}
.roster-item,
.new-card {
  aspect-ratio: 0.8;
  display: flex;
  position: relative;
  overflow: hidden;
  flex-direction: column;
  border: 2px solid #f1edf4;
  background: white;
  border-radius: 15px;
  transition:
    border-color 0.2s,
    background 0.2s;
  align-items: center;
  justify-content: center;
}
.avatar {
  display: grid;
  place-items: center;
  width: 100%;
  min-height: 0;
  flex: 1;
  position: relative;
  background:
    radial-gradient(#ffffffbd 1.5px, transparent 1.6px) 0 0/11px 11px,
    linear-gradient(135deg, #bfd9fc, #e5deff);
  font-size: 33px;
  color: white;
}
.roster-item:nth-child(3n + 2) .avatar {
  background-color: #f4c1e6;
  background-blend-mode: soft-light;
}
.roster-item:nth-child(3n) .avatar {
  background-color: #c0f3e0;
  background-blend-mode: soft-light;
}
.avatar img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 16%;
}
.roster-item strong {
  font-size: clamp(12px, 1vw, 15px);
  padding: 6px 2px;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.new-card {
  border: 1.5px dashed #efbfd0;
  gap: 10px;
  color: #c25476;
  background: #fffbfd;
  font-size: 13px;
  font-weight: 600;
}
.new-card span {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #ffe5ef;
  color: var(--brand);
  font-size: 18px;
}
.roster-item:hover,
.new-card:hover {
  background: #fff4f9;
  border-color: #ffafc8;
}
.roster-item[aria-pressed='true'] {
  border-color: var(--brand);
  color: #d64874;
  background: #fff4f7;
}
.selected {
  display: grid;
  place-items: center;
  position: absolute;
  right: -1px;
  top: -1px;
  width: 23px;
  height: 22px;
  background: var(--brand);
  color: white;
  border-radius: 0 10px 0 12px;
  font-size: 12px;
}

.profile {
  padding: clamp(17px, 2.15vw, 36px);
  display: flex;
  flex-direction: column;
  background: radial-gradient(ellipse 120% 36% at 0 0, #fff4f8, white);
}
.profile-top {
  gap: 6px;
  margin-bottom: clamp(15px, 2.8vh, 34px);
  align-items: flex-start;
}
.identity {
  min-width: 0;
  flex: 1;
}
.identity span {
  display: block;
  margin-top: 5px;
  letter-spacing: 0.05em;
}
.profile-top button {
  margin-top: 3px;
  border-radius: 18px;
  height: 32px;
  padding: 0 12px;
  gap: 6px;
  font-size: 13px;
  color: #be537a;
  background: #ffedf4;
}
.profile-top .remove {
  width: 32px;
  padding: 0;
  color: #958a99;
  background: none;
}
.profile-top button:hover {
  background: #ffdfed;
  color: #b63461;
}
.identity h2 {
  font-size: clamp(25px, 2.45vw, 43px);
  line-height: 1.25;
  letter-spacing: 0.035em;
  max-width: 100%;
  flex: 0 1 auto;
}
.identity span {
  color: var(--muted);
  font-size: clamp(12px, 1vw, 16px);
  min-width: 0;
}
.identity > * {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.facts {
  display: flex;
  gap: clamp(7px, 1vw, 14px);
}
.facts > div {
  flex: 1;
  min-width: 0;
  padding: clamp(7px, 1.25vh, 16px) 6px;
  border-radius: 14px;
  display: grid;
  grid-template-columns: auto auto;
  justify-content: center;
  align-items: center;
  gap: 4px 7px;
  background: #fff1f5;
  color: #d45780;
  font-size: 12px;
  text-align: center;
}
.facts b {
  font-size: clamp(13px, 1.1vw, 17px);
  color: #514554;
  grid-column: 1/-1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.facts .weight {
  background: #f3edff;
  color: #8660bf;
}
.facts .height {
  background: #edf6ff;
  color: #528ad3;
}
h3 {
  margin-top: clamp(15px, 3vh, 35px);
  font-size: clamp(16px, 1.2vw, 20px);
}
h3::after {
  content: '';
  flex: 1;
  border-top: 1.5px dashed #f4c9da;
}
.bio {
  overflow: auto;
  margin: clamp(9px, 1.5vh, 18px) 0 0;
  flex: 1;
  min-height: 40px;
  white-space: normal;
  overflow-wrap: anywhere;
  user-select: text;
  line-height: 1.95;
  color: #605969;
  font-size: clamp(15px, 1.14vw, 18px);
  padding-right: 8px;
}
.bio p {
  user-select: text;
}
.bio p + p {
  margin-top: 0.55em;
}
.poster {
  --edge: hsl(var(--hue) 91% 72%);
  --shade: hsl(var(--hue) 94% 85%);
  --wash: hsl(var(--hue) 100% 97%);
  background:
    repeating-linear-gradient(35deg, transparent 0 17px, #ffffff80 17px 19px),
    linear-gradient(150deg, var(--shade), var(--wash) 54%, var(--shade));
  border: 3px solid white;
  isolation: isolate;
}
.scallop,
.streamers {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.scallop {
  background:
    radial-gradient(circle at 0 50%, white 0 8px, transparent 8.8px) left top/12px 18px repeat-y,
    radial-gradient(circle at 100% 50%, white 0 8px, transparent 8.8px) right top/12px 18px repeat-y;
}
.scallop:before,
.scallop:after {
  content: '';
  position: absolute;
  width: 43%;
  aspect-ratio: 1;
  border-radius: 40%;
  background: var(--edge);
  opacity: 0.52;
  border: 7px solid white;
  outline: 2px dashed #fff;
  outline-offset: -16px;
  transform: rotate(22deg);
}
.scallop:before {
  top: -14%;
  left: -19%;
}
.scallop:after {
  right: -17%;
  bottom: -14%;
}
.streamers svg {
  width: 100%;
  height: 100%;
}
.halo {
  position: absolute;
  left: 50%;
  top: 43%;
  width: 78%;
  aspect-ratio: 1;
  background: radial-gradient(#fff 3%, #ffffff75 62%, transparent);
  border: 2px solid #fff;
  border-radius: 50%;
  outline: 1.5px dashed #fff;
  outline-offset: 9px;
  transform: translate(-50%, -50%);
}
.character {
  position: absolute;
  inset: 1.7% 0 auto;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center top;
  filter: drop-shadow(1px 8px 8px #89446c23);
  pointer-events: none;
}
.character:not(.office) {
  object-position: 28% top;
}
.character.office {
  height: 119%;
  object-position: 43% top;
  top: 1%;
}
.pose-enter-active,
.pose-leave-active {
  transition:
    opacity 0.35s,
    transform 0.4s cubic-bezier(0.22, 0.72, 0.23, 1);
}
.pose-enter-from {
  opacity: 0;
  transform: translateX(20px);
}
.pose-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
.bond {
  position: absolute;
  top: clamp(12px, 2.4vh, 26px);
  right: clamp(14px, 1.3vw, 26px);
  display: grid;
  grid-template-columns: auto auto;
  align-items: center;
  gap: 6px 12px;
  border-radius: 16px;
  background: #ffffffed;
  border: 2px solid white;
  padding: 10px 13px;
  box-shadow: 0 4px 16px #8446671a;
  color: #705c70;
  font-size: clamp(12px, 0.9vw, 15px);
  font-variant-numeric: tabular-nums;
}
.bond svg {
  color: #f4aa4f;
  margin-right: 6px;
}
.bond span:nth-of-type(2) svg {
  color: #f26690;
}
.bond b {
  text-align: right;
  color: var(--ink);
}
.pet-action {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  bottom: 5%;
  display: flex;
  align-items: center;
  white-space: nowrap;
  gap: 9px;
  padding: 9px 15px;
  border-radius: 25px;
  background: #fffffff2;
  border: 1px solid white;
  color: #5e5060;
  font:
    normal clamp(16px, 1.25vw, 19px)/1.3 'SanJiFangYuanFont',
    'Microsoft YaHei UI',
    sans-serif;
  box-shadow: 0 3px 12px #7d50651c;
  transition: translate 0.2s;
}
.pet-action svg {
  color: hsl(var(--hue) 75% 67%);
  font-size: 0.9em;
}
.pet-action span {
  position: relative;
  width: 32px;
  height: 18px;
  border-radius: 12px;
  background: #ded9e3;
  transition: background 0.2s;
}
.pet-action span::after {
  content: '';
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  top: 2px;
  left: 2px;
  background: white;
  box-shadow: 0 1px 3px #58426132;
  transition: translate 0.2s;
}
.pet-action[aria-checked='true'] span {
  background: hsl(var(--hue) 85% 68%);
}
.pet-action[aria-checked='true'] span::after {
  translate: 14px 0;
}
.pet-action:hover:not(:disabled) {
  translate: 0 -2px;
  background: white;
}
.empty {
  grid-column: 2/-1;
}
.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
}
.empty img {
  height: 120px;
}
.assistant-menu {
  background: white;
  border: 1px solid var(--line);
  border-radius: 15px;
  padding: 6px;
}
.assistant-menu {
  position: fixed;
  z-index: 1100;
  width: 136px;
  box-shadow: 0 4px 20px #33374520;
}
.assistant-menu button {
  width: 100%;
  text-align: left;
  border-radius: 10px;
  padding: 9px 12px;
}
.assistant-menu button:hover:not(:disabled) {
  background: #fff3f6;
}

.harmony .manager-layout {
  grid-template-columns: 22% minmax(0, 1fr) 39%;
}
.harmony .panel,
.harmony .empty {
  background: var(--sheet);
  backdrop-filter: var(--glass-filter);
  border: 1px solid var(--glass-line);
  box-shadow: var(--glass-shadow);
}
.harmony .roster {
  background: var(--veil);
}
.harmony .profile {
  background: linear-gradient(140deg, #fff9fcde, #fffefdce 55%, #fffafbd9);
}
.harmony .facts > div {
  box-shadow: inset 0 1px 3px #72538509;
}
.harmony .bio {
  padding-bottom: 10px;
  color: #574f63;
  line-height: 1.9;
}
.harmony .poster {
  margin: -7vh calc(-1 * clamp(24px, 3vw, 64px)) calc(-1 * clamp(104px, 15vh, 130px)) 0;
  background: none;
  border: 0;
  box-shadow: none;
  border-radius: 0;
  overflow: clip;
}
.harmony .poster::before {
  content: '';
  position: absolute;
  pointer-events: none;
  inset: 3% -3% 0 -8%;
  background: radial-gradient(
    ellipse closest-side,
    hsl(var(--hue) 93% 84% / 0.79),
    hsl(var(--hue) 97% 91% / 0.4) 70%,
    transparent
  );
}
.harmony .scallop,
.harmony .streamers g:last-child {
  display: none;
}
.harmony .halo {
  top: 46%;
  left: 46%;
  width: min(88%, 62vh);
  border: 1px solid #ffffffa3;
  outline: 0;
  background: radial-gradient(ellipse, #fffc, #fff3);
}
.harmony .halo::before,
.harmony .halo::after {
  content: '';
  position: absolute;
  inset: -3%;
  border: 1px dashed #fffc;
  border-radius: 50%;
}
.harmony .halo::after {
  inset: 8% -7%;
  border: 1.5px solid #fffd;
  transform: rotate(-36deg);
}
.harmony .melody {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.harmony .streamers {
  inset: 0 3% 9% -5%;
  filter: drop-shadow(0 2px 6px #ac658f3b);
}
.harmony .character {
  top: auto;
  bottom: 0;
  left: -7%;
  width: 105%;
  height: 100%;
  object-position: 50% bottom;
  filter: drop-shadow(0 1px 1px #fffe) drop-shadow(-4px 14px 18px #79476e35);
}
.harmony .character.office {
  top: 0;
  bottom: auto;
  height: 132%;
  object-position: 50% top;
}
.harmony .character.custom {
  height: 92%;
  width: 93%;
  left: 0;
  object-position: center;
  mask-image: linear-gradient(transparent, black 6%, black 92%, transparent);
}
.harmony .bond {
  top: 1%;
  right: clamp(14px, 1.4vw, 36px);
  border: 1px solid #fff;
  background: #fffc;
  backdrop-filter: blur(12px);
  box-shadow: var(--glass-shadow);
}
.harmony .pet-action {
  left: 46%;
  bottom: 120px;
  background: #fffdfdf0;
  padding: 11px 19px;
  box-shadow: 0 4px 20px #76496930;
}
@media (max-width: 1000px) {
  .harmony .manager-layout {
    grid-template-columns: 22% minmax(0, 1fr) 36%;
  }
}
@media (max-height: 700px) {
  .harmony .bio {
    line-height: 1.75;
  }
  .harmony .poster {
    margin-top: -6vh;
  }

  .profile {
    padding: 14px 19px;
  }
  .profile-top {
    margin-bottom: 10px;
  }
  .identity span {
    margin-top: 2px;
  }
  .identity h2 {
    font-size: 25px;
  }

  .facts > div {
    padding: 6px;
    gap: 1px 6px;
  }
  h3 {
    margin-top: 12px;
  }
  .bio {
    margin: 5px 0 0;
    font-size: 13px;
    line-height: 1.7;
  }
  .bond {
    padding: 6px 9px;
    gap: 3px 8px;
  }
}
@media (max-width: 1000px) {
  .manager-layout {
    grid-template-columns: 20% minmax(0, 1fr) 36%;
  }
  .roster {
    padding-inline: 10px;
  }
  .profile {
    padding-inline: 14px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pose-enter-active,
  .pose-leave-active {
    transition: none;
  }
}
</style>
