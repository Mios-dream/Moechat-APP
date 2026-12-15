<template>
  <div
    class="workspace"
    :class="[
      { 'in-room': inRoom, harmony: !inRoom, 'wallpaper-only': wallpaperOnly },
      `theme-${theme.id}`
    ]"
  >
    <Transition name="room-wallpaper" :css="inRoom">
      <div v-if="!inRoom || wallpaperOnly" class="workspace-background" aria-hidden="true">
        <Transition name="theme-art">
          <div
            :key="theme.id"
            class="workspace-art"
            :style="{ backgroundImage: `url(${theme.background})` }"
          ></div>
        </Transition>
        <AnimatedBackground petals :character="theme.id === 'pink'" />
      </div>
    </Transition>
    <header class="titlebar">
      <div class="window-actions">
        <button type="button" title="最小化" aria-label="最小化" @click="api.minimizeApp()">
          <svg viewBox="0 0 16 16"><path d="M2 8h12" /></svg>
        </button>
        <button
          type="button"
          title="最大化 / 还原"
          aria-label="最大化或还原"
          @click="api.maximizeApp()"
        >
          <svg viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="2" /></svg>
        </button>
        <button type="button" title="收起到托盘" aria-label="收起到托盘" @click="api.hideApp()">
          <svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3 3 13" /></svg>
        </button>
      </div>
    </header>
    <main>
      <Transition name="switch" mode="out-in">
        <component :is="current.component" :key="current.id" />
      </Transition>
    </main>
    <nav id="tabs-container" class="glass-surface glass-surface--muted" aria-label="主导航">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        :class="{ 'space-tab': tab.id === 'assistant-space' }"
        :aria-label="tab.name"
        :aria-current="tab === current ? 'page' : undefined"
        :title="tab.name"
        @click="switchTo(tab.id)"
      >
        <TabPortrait v-if="tab.id === 'assistant-space'" />
        <font-awesome-icon v-else :icon="tab.icon" />
        <span>{{ tab.name }}</span>
      </button>
    </nav>
    <dialog
      ref="wallpaperDialog"
      class="wallpaper-wake"
      aria-label="壁纸纯享模式"
      @cancel.prevent="wakeWallpaper"
    >
      <button
        type="button"
        autofocus
        aria-label="返回应用界面"
        @click.stop="wakeWallpaper"
      ></button>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
const AnimatedBackground = defineAsyncComponent(
  () => import('../components/AnimatedBackground.vue')
)
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'
import { faCalendarDays } from '@fortawesome/free-solid-svg-icons/faCalendarDays'
import TabPortrait from '../components/main/TabPortrait.vue'
import { useConfigStore } from '../stores/useConfigStore'
import { resolveTheme } from '../theme/themes'
import AssistantDutyView from './AssistantDutyView.vue'
import AssistantManagerView from './AssistantManagerView.vue'
import PluginsView from './PluginManagerView.vue'
import AssistantSpaceView from './AssistantSpaceView.vue'
import SettingView from './SettingView.vue'

const route = useRoute()
const router = useRouter()
const api = window.api
const { config } = storeToRefs(useConfigStore())
const theme = computed(() => resolveTheme(config.value.themeColor))
onUnmounted(
  api.assistant.onModelSettings(() => {
    void router.replace({ name: 'tabs', query: { tab: 'setting', section: 'model' } })
  })
)
const roomTab = {
  id: 'assistant-space',
  name: '助手空间',
  icon: 'house',
  component: AssistantSpaceView
}
const tabs = [
  { id: 'assistant-duty', name: '助手执勤', icon: faCalendarDays, component: AssistantDutyView },
  {
    id: 'assistant-manager',
    name: '助手管理',
    icon: 'user-circle',
    component: AssistantManagerView
  },
  roomTab,
  { id: 'plugin-manager', name: '魔法工坊', icon: 'wand-magic-sparkles', component: PluginsView },
  { id: 'setting', name: '设置', icon: 'gear', component: SettingView }
]
const current = computed(() => tabs.find((tab) => tab.id === route.query.tab) ?? roomTab)
const inRoom = computed(() => current.value === roomTab)

// User-testing delay. Set to 120 seconds for the regular idle experience.
const wallpaperDelay = 120_000
const wallpaperOnly = ref(false)
const wallpaperDialog = ref<HTMLDialogElement>()
const activityEvents = ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const
let idleTimer: number | undefined
let lastActivity = 0

function isForeground(): boolean {
  return document.visibilityState === 'visible' && document.hasFocus()
}

function recordActivity(): void {
  if (!wallpaperOnly.value) lastActivity = performance.now()
}

function checkIdle(): void {
  if (!isForeground() || wallpaperOnly.value) return
  const remaining = wallpaperDelay - (performance.now() - lastActivity)
  if (remaining > 0) {
    idleTimer = window.setTimeout(checkIdle, remaining)
    return
  }
  wallpaperDialog.value?.showModal()
  wallpaperOnly.value = true
}

function restartIdleTimer(): void {
  window.clearTimeout(idleTimer)
  if (!isForeground() || wallpaperOnly.value) return
  recordActivity()
  idleTimer = window.setTimeout(checkIdle, wallpaperDelay)
}

function wakeWallpaper(): void {
  if (!wallpaperOnly.value) return
  wallpaperOnly.value = false
  wallpaperDialog.value?.close()
  restartIdleTimer()
}

onMounted(() => {
  for (const event of activityEvents) {
    window.addEventListener(event, recordActivity, { capture: true, passive: true })
  }
  window.addEventListener('focus', restartIdleTimer)
  window.addEventListener('blur', restartIdleTimer)
  document.addEventListener('visibilitychange', restartIdleTimer)
  restartIdleTimer()
})

onUnmounted(() => {
  window.clearTimeout(idleTimer)
  for (const event of activityEvents) window.removeEventListener(event, recordActivity, true)
  window.removeEventListener('focus', restartIdleTimer)
  window.removeEventListener('blur', restartIdleTimer)
  document.removeEventListener('visibilitychange', restartIdleTimer)
})

watch(
  () => route.fullPath,
  () => {
    if (wallpaperOnly.value) wakeWallpaper()
    else restartIdleTimer()
  }
)

function switchTo(tab: string): void {
  if (tab !== current.value.id) void router.replace({ name: 'tabs', query: { tab } })
}
</script>

<style scoped>
.workspace {
  --bar: 36px;
  --wallpaper-transition: 360ms ease;
  --page-padding: 0px clamp(24px, 3vw, 64px) 84px;
  height: 100vh;
  width: 100vw;
  position: relative;
  overflow: hidden;
  color: #353744;
  background: #f7f8fb;
  font-family: 'Segoe UI', 'Microsoft YaHei UI', sans-serif;
}
.workspace-background {
  position: absolute;
  inset: 0;
  pointer-events: none;
  filter: blur(12px);
  background: #faeff6;
  transition:
    filter var(--wallpaper-transition),
    opacity var(--wallpaper-transition);
}
.workspace-art {
  position: absolute;
  inset: 0;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
}
.theme-art-enter-active {
  transition: opacity 320ms ease-out;
}
.theme-art-leave-active {
  transition: opacity 240ms ease-in;
}
.theme-art-enter-from,
.theme-art-leave-to {
  opacity: 0;
}
.theme-blue .workspace-background {
  background: #eaf3ff;
}

.workspace-background::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(155deg, #fff9fdc9 2%, #fff7fa21 40%, #eee9ff3b 68%, #ffede83b),
    rgb(255 251 255 / 20%);
}
.theme-blue .workspace-background::after {
  background:
    linear-gradient(155deg, #f8fbffd9 2%, #f1f7ff26 40%, #e7f0ff3b 68%, #f3f0ff3b),
    rgb(247 251 255 / 20%);
}
.wallpaper-only .workspace-background {
  filter: none;
}
.wallpaper-only > :is(.titlebar, main, #tabs-container),
.room-wallpaper-leave-to {
  opacity: 0;
}
.workspace > :is(.titlebar, main) {
  transition: opacity var(--wallpaper-transition);
}
.wallpaper-only > .titlebar,
.wallpaper-wake,
.wallpaper-wake button {
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
.wallpaper-wake {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
}
.wallpaper-wake::backdrop {
  background: transparent;
}
.wallpaper-wake button {
  width: 100%;
  height: 100%;
  outline: none;
}
:global(
  body:has(.wallpaper-only)
    > :is(.blur-modal-overlay, .assistant-menu, .notification-container, .ce-layer)
),
:global(body:has(.wallpaper-only) dialog[open]:not(.wallpaper-wake)),
:global(body:has(.wallpaper-only) dialog[open]:not(.wallpaper-wake)::backdrop) {
  visibility: hidden;
}

.harmony {
  --page-padding: 0 clamp(24px, 3vw, 64px) 90px;
}
.harmony main :deep(.page-title) {
  color: var(--theme-color);
  text-shadow:
    0 2px 1px #fffc,
    0 2px 16px white;
}
.harmony main :deep(.page-title-description) {
  color: #706381;
}
.titlebar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  height: var(--bar);
  color: #515365;
}

.window-actions {
  margin-right: 16px;
  display: flex;
  app-region: no-drag;
  -webkit-app-region: no-drag;
}
button {
  cursor: pointer;
  color: inherit;
  border: 0;
  background: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
button:focus-visible {
  outline: 3px solid #665e91;
  outline-offset: 2px;
}
.window-actions button {
  width: 44px;
  height: var(--bar);
}
.window-actions button:hover {
  background: #84839a25;
}
.window-actions button:last-child:hover {
  color: white;
  background: #ed647c;
}
.window-actions svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  width: 16px;
}
.in-room .window-actions svg {
  filter: drop-shadow(0 1px 2px #48375d9e);
}
main {
  position: absolute;
  inset: var(--bar) 0 0;
}
.in-room main {
  top: 0;
}
nav {
  position: absolute;
  --avatar: round(nearest, clamp(68px, 10.2vh, 88px), 2px);
  --size: round(nearest, clamp(46px, 6.6vh, 55px), 1px);
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 7px;
  border-radius: 42px;
  z-index: 10;
  transition:
    left 0.24s ease,
    opacity var(--wallpaper-transition);
}
.in-room:has(.is-chatting) nav {
  left: 28%;
}
nav button {
  position: relative;
  color: #4e5060;
  background: white;
  box-shadow: 0 2px 6px #5944601a;
  width: var(--size);
  aspect-ratio: 1;
  border-radius: 50%;
  font-size: 20px;
  transition:
    transform 0.22s,
    background 0.2s,
    color 0.2s;
}
nav button[aria-current] {
  color: white;
  background: var(--theme-color);
  box-shadow: 0 4px 12px var(--theme-color-shadow);
}
nav .space-tab {
  width: var(--avatar);
  height: var(--avatar);
  margin-block: calc((var(--size) - var(--avatar)) / 2);
  top: -9px;
  border: 2px solid #f6e5ef;
  background: white;
  box-shadow: 0 3px 11px #75506a30;
}
nav .space-tab[aria-current] {
  border-color: var(--theme-color);
  background: var(--theme-color-light);
}
.space-tab span {
  top: calc(-40% - 38px);
}
nav button:hover {
  transform: translateY(-3px);
}
nav button:not([aria-current]):hover {
  color: var(--theme-color);
}
nav span {
  pointer-events: none;
  position: absolute;
  top: -40px;
  padding: 6px 11px;
  border-radius: 9px;
  color: white;
  font:
    500 13px 'Microsoft YaHei UI',
    sans-serif;
  background: #393648;
  white-space: nowrap;
  opacity: 0;
  transform: translateY(4px);
  transition: 0.16s;
}
nav button:is(:hover, :focus-visible) span {
  opacity: 1;
  transform: translateY(0);
}
.switch-enter-active,
.switch-leave-active {
  transition: opacity 0.14s ease;
}
.switch-enter-from,
.switch-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
  }
}
</style>
