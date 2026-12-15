<template>
  <div class="room" :class="[phase, { 'is-chatting': chatOpen }]">
    <RoomScenery :phase="phase" />
    <RoomCharacter
      ref="character"
      :assistant="name"
      :locked="locked"
      :idle="active && !chatOpen && !diaryOpen && !preferences"
      @talk="talk"
      @manage="manage"
    />
    <button
      class="profile floating"
      aria-label="助手管理"
      :title="name ? '好感度 ' + displayLove + ' / 100，点击管理助手' : '挑选助手'"
      @click="manage"
    >
      <img :src="avatar" alt="" @error="avatarFailed = true" />
      <span class="identity">
        <strong>{{ name || (loading ? '正在准备房间…' : '选择助手') }}</strong>
        <span v-if="name" class="affinity">
          <font-awesome-icon icon="heart" />
          <span class="meter"><span :style="{ width: love + '%' }" /></span>
          {{ displayLove }}
        </span>
        <small v-else>助手管理</small>
      </span>
      <font-awesome-icon icon="chevron-right" />
    </button>
    <div v-if="!chatOpen" class="tools">
      <button
        class="time floating"
        aria-label="切换房间光照"
        title="切换房间光照"
        :aria-expanded="lightOpen"
        @click="lightOpen = !lightOpen"
      >
        <font-awesome-icon :icon="icons[phase]" />
        <time>{{ clock }}</time>
        <span>{{ labels[phase] }}</span>
        <font-awesome-icon icon="chevron-down" />
      </button>
      <button
        class="preferences floating"
        title="助手设置"
        aria-label="助手设置"
        @click="preferences = true"
      >
        <font-awesome-icon icon="sliders" />
      </button>
      <div v-if="lightOpen" class="choices" role="group" aria-label="光照时段">
        <button
          v-for="(label, mode) in labels"
          :key="mode"
          :aria-pressed="lighting === mode"
          @click="setLighting(mode)"
        >
          <font-awesome-icon :icon="icons[mode]" />{{ label }}
          <font-awesome-icon v-if="lighting === mode" icon="check" />
        </button>
      </div>
    </div>
    <template v-if="!chatOpen">
      <button class="talk tag" @click="talk">
        <span class="tag-icon"><font-awesome-icon icon="comment-dots" /></span>
        {{ name ? '对话' : '挑选助手' }}
      </button>
      <button class="diary" aria-label="日记" @click="openDiary">
        <DiaryBook />
        <span class="tag">
          <span class="tag-icon"><font-awesome-icon icon="book" /></span>日记
        </span>
      </button>
      <button
        v-if="phase === 'night' && name && !noteSaved"
        class="note"
        aria-label="夜间便签"
        title="打开今晚的便签"
        @click="openNote"
      >
        <span class="paper"><font-awesome-icon :icon="faMoon" /> <span>给你</span></span>
        <span class="pin" />
        <span class="spark">✦</span>
      </button>
    </template>
    <AssistantTips
      v-show="!chatOpen && !diaryOpen && !preferences && config.appSpeechBoard"
      font-size="16px"
    />
    <div v-if="status || voiceError" class="status" role="status">
      {{ status || voiceError }}
      <button v-if="voiceError && !status" @click="settings('voice')">前往设置</button>
      <button v-if="!status" aria-label="关闭提示" @click="voiceError = ''">
        <font-awesome-icon icon="xmark" />
      </button>
    </div>
    <RoomChat
      v-if="name"
      :key="name"
      :visible="chatOpen"
      :assistant="name"
      :avatar="avatar"
      @close="chatOpen = false"
      @saved="saved"
      @settings="settings"
    />
    <DiaryNotebookModal
      :visible="diaryOpen"
      :assistant="name"
      :love="love"
      @close="diaryOpen = false"
    />
    <RoomPreferences
      v-if="preferences"
      v-model:locked="locked"
      @reset="character?.reset()"
      @close="preferences = false"
    />
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { faMoon } from '@fortawesome/free-solid-svg-icons/faMoon'
import { useConfigStore } from '../stores/useConfigStore'
import { ChatManager } from '../chat/ChatManager'
import { Live2DManager } from '../services/Live2dManager'
import { AssistantManager, type AssistantInfo } from '../services/assistantManager'
import { VoicePipelineService } from '../services/VoicePipelineService'
import { InteractionSystem } from '../core/interaction/InteractionSystem'
import DiaryNotebookModal from '../components/main/DiaryNotebookModal.vue'
import AssistantTips from '../components/AssistantTips.vue'
import RoomCharacter from '../components/room/RoomCharacter.vue'
import RoomScenery from '../components/room/RoomScenery.vue'
import RoomChat from '../components/room/RoomChat.vue'
import RoomPreferences from '../components/room/RoomPreferences.vue'
import DiaryBook from '../components/room/DiaryBook.vue'
import { dayKey, readLighting, roomPhase, type Lighting } from '../components/room/roomTime'
import { nightPrompt, roomDraft } from '../components/room/roomDraft'
import defaultAvatar from '../assets/images/assistant_avatar_medium.png'

const route = useRoute()
const router = useRouter()
const { config } = storeToRefs(useConfigStore())
const manager = AssistantManager.getInstance()
const chat = ChatManager.getInstance()
const interaction = InteractionSystem.getInstance()
const voice = VoicePipelineService.getInstance()
const live = Live2DManager.getInstance()
const current = ref<AssistantInfo | null>(null)
const loading = ref(true)
const avatarFailed = ref(false)
const name = computed(() => current.value?.name || '')
const avatar = computed(() =>
  !avatarFailed.value && current.value?.avatar
    ? 'app-resource://' + current.value.avatar
    : defaultAvatar
)
const love = computed(() => Math.min(100, Math.max(0, current.value?.userState?.love ?? 0)))
const displayLove = computed(() => Math.round(love.value * 100) / 100)
const character = ref<InstanceType<typeof RoomCharacter>>()
const locked = ref(true)
const preferences = ref(false)
const chatOpen = ref(false)
const diaryOpen = ref(false)
const lightOpen = ref(false)
const noteSaved = ref(false)
const voiceError = ref('')
const status = ref('')
const now = ref(new Date())
const today = computed(() => dayKey(now.value))
const clock = computed(() =>
  now.value.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
)
const lighting = ref<Lighting>(readLighting())
const labels = { auto: '跟随系统时间', day: '日间', dusk: '傍晚', night: '夜间' }
const icons = { auto: 'clock', day: 'sun', dusk: 'cloud-sun', night: faMoon }
const phase = computed(() => roomPhase(now.value, lighting.value))
const foreground = ref(!document.hidden)
const active = computed(() => Boolean(name.value) && foreground.value && !config.value.quietMode)
let timer: ReturnType<typeof setInterval>
let dismiss: ReturnType<typeof setTimeout>
let offUpdate: () => void
let offVoice: () => void
let stopped = false
function setLighting(mode: Lighting): void {
  lighting.value = mode
  localStorage.setItem('room.lighting', mode)
  lightOpen.value = false
}
function manage(): void {
  void router.replace({ name: 'tabs', query: { tab: 'assistant-manager' } })
}
function settings(section: 'voice' | 'model'): void {
  void router.replace({ name: 'tabs', query: { tab: 'setting', section } })
}
function talk(): void {
  if (!name.value) {
    if (!loading.value) manage()
    return
  }
  lightOpen.value = false
  chatOpen.value = true
}
function openDiary(): void {
  if (!name.value) {
    manage()
    return
  }
  diaryOpen.value = true
}
function openNote(): void {
  const draft = roomDraft(name.value)
  draft.note ??= { day: today.value, prompt: nightPrompt(today.value), lines: [] }
  talk()
}
function saved(day: string, openBook: boolean): void {
  if (today.value === day) noteSaved.value = true
  if (!openBook) return
  chatOpen.value = false
  diaryOpen.value = true
}
function outside(event: PointerEvent): void {
  if (!(event.target as Element).closest('.tools')) lightOpen.value = false
}
function keydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || diaryOpen.value || preferences.value) return
  if (lightOpen.value) lightOpen.value = false
  else if (chatOpen.value) {
    voice.cancelTranscription()
    chatOpen.value = false
  }
}
function visibility(): void {
  now.value = new Date()
  foreground.value = !document.hidden
  window.api.assistant.setRoomActive(foreground.value)
}

watch([name, today, phase], async ([assistant, day, period], _, onCleanup) => {
  noteSaved.value = false
  if (!assistant || period !== 'night') return
  noteSaved.value = true
  let stale = false
  onCleanup(() => {
    stale = true
  })
  try {
    const page = await window.moechatRuntime.readDiary({ kind: 'note', startDay: day, endDay: day })
    if (!stale && page.assistant === assistant) noteSaved.value = page.total > 0
  } catch (error) {
    if (!stale) noteSaved.value = false
    console.warn('读取便签状态失败', error)
  }
})
watch(name, (next, old) => {
  avatarFailed.value = false
  diaryOpen.value = false
  chatOpen.value = false
  if (old) chat.interruptCurrentPlayback()
  if (next && route.query.welcome === 'true') {
    const greeting = '您好，阁下！初次见面，请多指教！'
    status.value = greeting
    dismiss = setTimeout(() => {
      status.value = ''
    }, 5500)
    void chat.sendMessage(greeting)
    const query = { ...route.query }
    delete query.welcome
    void router.replace({ name: 'tabs', query })
  }
})
watch(active, (enabled) => {
  if (enabled && !interaction.getStatus().isRunning) interaction.start()
  if (!enabled && interaction.getStatus().isRunning) interaction.stop()
})
watch([active, () => config.value.autoChat, name], async ([enabled, listen], _, onCleanup) => {
  voiceError.value = ''
  if (!enabled || !listen) {
    voice.disconnectAll()
    void voice.stopCapture()
    return
  }
  let stale = false
  onCleanup(() => {
    stale = true
  })
  try {
    await voice.startCapture()
    if (!stale) voice.connectVoice()
  } catch (error) {
    if (!stale) voiceError.value = '无法开启语音唤醒。' + (error as Error).message
  }
})
onMounted(async () => {
  const effects = interaction.getEffectDispatcher()
  effects.register('live2d.enterSleep', () => live.enterSleepMode())
  effects.register('live2d.exitSleep', () => live.exitSleepMode())
  document.addEventListener('visibilitychange', visibility)
  document.addEventListener('pointerdown', outside)
  window.addEventListener('keydown', keydown)
  visibility()
  timer = setInterval(() => {
    now.value = new Date()
  }, 10000)
  let updated = false
  offUpdate = window.api.assistant.onAssistantDataUpdated(({ currentAssistant }) => {
    updated = true
    current.value = currentAssistant
    loading.value = false
  })
  offVoice = window.moechatRuntime.onVoice((event) => {
    if (event.type === 'error' && !chatOpen.value)
      voiceError.value = '语音识别失败。' + event.message
  })
  try {
    const value = await manager.getCurrentAssistant()
    if (!stopped && !updated) current.value = value
  } catch (error) {
    console.warn('无法读取当前助手', error)
  } finally {
    loading.value = false
  }
})
onUnmounted(() => {
  stopped = true
  clearInterval(timer)
  clearTimeout(dismiss)
  document.removeEventListener('visibilitychange', visibility)
  document.removeEventListener('pointerdown', outside)
  window.removeEventListener('keydown', keydown)
  offUpdate?.()
  offVoice?.()
  if (interaction.getStatus().isRunning) interaction.stop()
  voice.disconnectAll()
  void voice.stopCapture()
  chat.interruptCurrentPlayback()
  window.api.assistant.setRoomActive(false)
})
</script>
<style scoped>
.room {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #f6d9c2;
}
.room :deep(#l2d-canvas),
.room :deep(.stand-in) {
  filter: drop-shadow(2px 5px 12px #72557726);
  transition:
    opacity 0.4s,
    filter 0.5s;
}
.dusk :deep(#l2d-canvas),
.dusk :deep(.stand-in) {
  filter: sepia(0.2) saturate(1.18) drop-shadow(2px 6px 12px #77224836);
}
.night :deep(#l2d-canvas),
.night :deep(.stand-in) {
  filter: brightness(0.89) saturate(0.9) drop-shadow(4px 2px 15px #ffe0c633);
}
.room > button,
.tools button,
.status button {
  font: inherit;
  font-family: 'LoliFont';
  border: 0;
  cursor: pointer;
  padding: 0;
  color: #393747;
}
.room button:focus-visible {
  outline: 3px solid #694fa4;
  outline-offset: 4px;
}
.floating,
.tag,
.choices,
.status {
  background: #fff;
  box-shadow:
    0 5px 18px #472a5d24,
    0 2px 5px #34163812;
  border-radius: 40px;
}
.floating,
.tag {
  display: inline-flex;
  align-items: center;
  transition: transform 0.18s;
}
.floating:hover,
.tag:hover {
  transform: translateY(-3px);
}
.room .profile {
  display: flex;
  position: absolute;
  left: 2.45%;
  top: max(48px, 6.5%);
  gap: 12px;
  padding: 7px 18px 7px 8px;
  border: 1px solid white;
  background: #fffffff5;
}
.profile img {
  height: 52px;
  width: 52px;
  object-fit: cover;
  object-position: center;
  border-radius: 50%;
  background: #ffdfeb;
}
.profile > svg {
  font-size: 12px;
  color: #aaa9b4;
}
.identity {
  display: grid;
  text-align: left;
  gap: 5px;
  min-width: 95px;
  font-size: 17px;
}
.identity strong {
  max-width: 15vw;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.identity small {
  font-size: 12px;
  color: #747281;
}
.affinity {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 650;
  font-family: 'LoliFont';
  font-size: 12px;
  color: #d94871;
}
.affinity svg {
  color: var(--theme-color);
}
.meter {
  display: block;
  width: 68px;
  height: 6px;
  background: #fde4ec;
  border-radius: 6px;
  overflow: hidden;
}
.meter span {
  display: block;
  height: 100%;
  border-radius: 6px;
  background: var(--theme-color);
}
.tools {
  display: flex;
  position: absolute;
  top: max(48px, 6.5%);
  right: 2.45%;
  gap: 10px;
  z-index: 3;
}
.tools .time,
.tools .preferences {
  height: 46px;
  gap: 9px;
  padding: 0 17px;
  font-size: 14px;
}
.time svg:first-child {
  font-size: 18px;
  color: #f4ab47;
}
.time svg:last-child {
  font-size: 11px;
  color: #85828c;
}
.time time {
  font-size: 17px;
  font-weight: 650;
  font-family: 'LoliFont';
  font-variant-numeric: tabular-nums;
}
.tools .preferences {
  width: 46px;
  justify-content: center;
  padding: 0;
  font-size: 18px;
}
.choices {
  position: absolute;
  top: 55px;
  left: 0;
  padding: 6px;
  border-radius: 17px;
  min-width: 165px;
}
.choices button {
  display: flex;
  align-items: center;
  gap: 8px;
  background: none;
  min-height: 36px;
  border-radius: 11px;
  width: 100%;
  padding: 5px 10px;
  font-size: 14px;
}
.choices button:hover,
.choices button[aria-pressed='true'] {
  background: #fff0f5;
  color: #bd4066;
}
.choices button svg:last-child:not(:first-child) {
  margin-left: auto;
}
.room .tag {
  position: absolute;
  padding: 6px 20px 6px 6px;
  gap: 10px;
  white-space: nowrap;
  font-size: 17px;
  font-weight: 700;
  font-family: 'LoliFont';
  letter-spacing: 2px;
  border: 2px solid white;
}
.tag-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--theme-color);
  color: white;
  font-size: 16px;
}
.talk {
  top: 42%;
  left: 46%;
}
.tag:before {
  content: '';
  position: absolute;
  background: white;
  width: 15px;
  height: 15px;
  transform: rotate(45deg);
  border-radius: 3px;
}
.talk:before {
  left: -5px;
  pointer-events: none;
}
.talk .tag-icon {
  z-index: 1;
}
.diary {
  position: absolute;
  width: 18%;
  height: 16.5%;
  bottom: 11.7%;
  left: 64.4%;
  background: none;
}
.diary > svg {
  width: 100%;
  height: 100%;
  transition: transform 0.28s;
}
.diary .tag {
  bottom: calc(100% + 8px);
  left: 48%;
  translate: -50%;
}
.diary .tag:before {
  bottom: -7px;
  left: 44%;
}
.diary:hover > svg {
  transform: translateY(-5px) rotate(-2deg);
}
.diary:hover .tag {
  transform: translateY(-4px);
}
.room .note {
  position: absolute;
  width: 8.2%;
  height: 11.8%;
  top: 41.8%;
  left: 69.5%;
  background: none;
  transform: rotate(-8deg);
  transition: transform 0.3s;
}
.room .note:hover {
  transform: rotate(2deg) scale(1.08);
}
.paper {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  background: linear-gradient(135deg, #fffbd1 87%, #f1c376 87%);
  box-shadow:
    1px 9px 17px #56334c4f,
    0 0 28px #fff3968c;
  color: #935823;
  font: clamp(22px, 2vw, 35px) ZhiMangXingFont;
}
.paper svg {
  font-size: 17px;
  color: #e9a336;
}
.pin {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  top: -3px;
  left: 44%;
  background: #ff778f;
  border: 2px solid #ffaaa6;
  box-shadow: 1px 3px 4px #98554361;
}
.spark {
  position: absolute;
  top: -34%;
  right: -12%;
  color: #fff5a8;
  text-shadow: 0 0 16px #ffca6b;
  font-size: 34px;
  animation: pulse 2s alternate infinite;
}
@keyframes pulse {
  to {
    transform: scale(0.65);
    opacity: 0.7;
  }
}
.status {
  position: absolute;
  left: 50%;
  top: 10%;
  translate: -50%;
  max-width: 50%;
  padding: 12px 22px;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.status button {
  background: none;
  margin-left: 12px;
  color: #b3385f;
}
.room :deep(#tips-container) {
  position: absolute;
  top: auto;
  bottom: 105px;
  left: 30%;
  transform: translateX(-50%);
  width: min(48%, 570px);
  pointer-events: none;
}
.room :deep(#assistant-tips) {
  animation: none;
  border-color: white;
  background: white;
  box-shadow: 0 6px 20px #553e6724;
  border-radius: 18px;
}
@media (prefers-reduced-motion: reduce) {
  .spark {
    animation: none;
  }
}
</style>
