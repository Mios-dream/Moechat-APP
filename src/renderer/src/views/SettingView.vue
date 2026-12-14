<template>
  <div class="settings-view">
    <PageHeading title="设置" description="调整外观、桌宠偏好与模型服务" />
    <div class="settings-workspace">
      <nav class="settings-nav" aria-label="设置目录">
        <div v-for="group in groups" :key="group.label" class="settings-group">
          <h2><FontAwesomeIcon :icon="faStar" />{{ group.label }}</h2>
          <button
            v-for="item in group.items"
            :key="item.id"
            type="button"
            :aria-label="item.label"
            :aria-current="section.id === item.id ? 'page' : undefined"
            @click="selectSection(item.id)"
          >
            <span class="nav-icon" :style="{ '--tone': item.color }"
              ><FontAwesomeIcon :icon="item.icon"
            /></span>
            {{ item.label }}
            <span v-if="hasChanges(item.id)" class="change-dot" title="有未保存的修改"></span>
          </button>
        </div>
      </nav>
      <section class="settings-editor" aria-labelledby="settings-heading">
        <header class="settings-toolbar">
          <h2 id="settings-heading">{{ section.label }}</h2>
          <template v-if="advanced && serverConfigDraft">
            <span v-if="hasRuntimeChanges" class="settings-status" role="status"
              >有未保存的修改</span
            >
            <div class="settings-actions">
              <RoundedButton
                :disabled="!hasRuntimeChanges || isSavingServerConfig"
                @click="resetRuntimeConfig"
              >
                撤销更改
              </RoundedButton>
              <RoundedButton
                class="primary"
                :disabled="!hasRuntimeChanges || isSavingServerConfig"
                @click="saveRuntimeConfig"
              >
                {{ isSavingServerConfig ? '保存中…' : '保存配置' }}
              </RoundedButton>
            </div>
          </template>
          <RoundedButton v-else-if="section.id === 'logs'" @click="openLogs">
            <FontAwesomeIcon :icon="faFolderOpen" />打开日志目录
          </RoundedButton>
          <span v-else-if="section.id === 'general'" class="settings-status auto-save">
            <FontAwesomeIcon :icon="faCircleCheck" />自动保存
          </span>
        </header>
        <div ref="scrollArea" class="settings-scroll" tabindex="0" :aria-label="section.label">
          <div v-if="section.id === 'general'" class="general">
            <section class="startup">
              <h3>启动与更新</h3>
              <div
                v-for="option in startupOptions"
                :key="option.key"
                class="settings-row"
                :style="{ '--tone': option.color }"
              >
                <span class="option-icon"><FontAwesomeIcon :icon="option.icon" /></span>
                <div>
                  <label :for="option.key">{{ option.label }}</label>
                  <p :id="`${option.key}-description`">{{ option.description }}</p>
                </div>
                <ToggleSwitch
                  :id="option.key"
                  :described-by="`${option.key}-description`"
                  :model-value="config[option.key]"
                  :disabled="option.key === 'autoStartOnBoot' && isChangingAutoStart"
                  @update:model-value="changeStartupOption(option.key, $event)"
                />
              </div>
            </section>
            <section class="appearance">
              <h3><label for="settings-theme-color">主题色</label></h3>
              <div class="theme-preview" :style="{ '--preview': preview.value }">
                <div class="theme-caption">
                  <strong>{{ preview.label }}</strong>
                  <code>{{ preview.value.toUpperCase() }}</code>
                </div>
                <img src="../assets/images/助手Q版.png" alt="" />
                <FontAwesomeIcon :icon="faStar" class="star" aria-hidden="true" />
              </div>
              <div class="theme-color">
                <button
                  v-for="color in themeColors"
                  :key="color.value"
                  type="button"
                  :title="color.label"
                  :aria-label="color.label"
                  :aria-pressed="color.value === config.themeColor?.toLowerCase()"
                  :style="{ backgroundColor: color.value }"
                  @mouseenter="hoverColor = color"
                  @mouseleave="hoverColor = null"
                  @focus="hoverColor = color"
                  @blur="hoverColor = null"
                  @click="change('themeColor', color.value)"
                >
                  <FontAwesomeIcon
                    v-if="color.value === config.themeColor?.toLowerCase()"
                    :icon="faCheck"
                  />
                </button>
                <label class="custom-color">
                  <FontAwesomeIcon :icon="faEyeDropper" />
                  自定义
                  <input
                    id="settings-theme-color"
                    type="color"
                    title="自定义主题色"
                    aria-label="自定义主题色"
                    :value="config.themeColor || '#fb7299'"
                    @change="change('themeColor', ($event.target as HTMLInputElement).value)"
                  />
                </label>
              </div>
            </section>
          </div>
          <template v-else-if="section.id === 'logs'">
            <div class="settings-row debug-row">
              <span class="option-icon"><FontAwesomeIcon :icon="faCode" /></span>
              <div>
                <label for="settings-debug-mode">调试模式</label>
                <p id="debug-mode-description">窗口打开时显示开发者工具</p>
              </div>
              <ToggleSwitch
                id="settings-debug-mode"
                :model-value="config.debugMode"
                described-by="debug-mode-description"
                @update:model-value="change('debugMode', $event)"
              />
            </div>
            <SettingsLogPanel />
          </template>
          <section v-else-if="section.id === 'about'" class="about">
            <div class="about-art"><img src="../assets/images/assistant.png" alt="" /></div>
            <div class="about-info">
              <strong>MoeChat</strong>
              <span v-if="currentVersion">v{{ currentVersion }}</span>
              <RoundedButton
                class="primary"
                :disabled="isCheckingUpdate"
                @click="checkForUpdatesAndConfirm"
              >
                {{ isCheckingUpdate ? '检查中…' : '检查更新' }}
              </RoundedButton>
              <div class="settings-actions">
                <RoundedButton @click="openProjectHomepage"
                  >核心项目<FontAwesomeIcon :icon="faArrowUpRightFromSquare"
                /></RoundedButton>
                <RoundedButton @click="openSupportPage"
                  >助手项目<FontAwesomeIcon :icon="faArrowUpRightFromSquare"
                /></RoundedButton>
              </div>
              <span>GNU GPL v3.0 或更高版本</span>
            </div>
          </section>
          <template v-else>
            <p v-if="isLoadingServerConfig" role="status">正在读取配置…</p>
            <div v-else-if="configLoadError" class="settings-row">
              <span role="alert">{{ configLoadError }}</span>
              <RoundedButton @click="loadRuntimeConfig">重试</RoundedButton>
            </div>
            <fieldset v-else-if="serverConfigDraft" :disabled="isSavingServerConfig">
              <RuntimeSettingsPanel
                v-model="serverConfigDraft"
                :section="section.id"
                :worldbook-pending="hasChanges('worldbook') || Boolean(runtimeChanges.LLM)"
              />
            </fieldset>
          </template>
        </div>
      </section>
      <dialog ref="leaveDialog" aria-labelledby="leave-title">
        <h2 id="leave-title">要保存高级设置的修改吗？</h2>
        <p>离开后将无法恢复未保存的内容。</p>
        <form method="dialog" class="settings-actions">
          <RoundedButton type="submit" value="cancel">继续编辑</RoundedButton>
          <RoundedButton type="submit" value="discard">放弃修改</RoundedButton>
          <RoundedButton type="submit" value="save" class="primary">保存并离开</RoundedButton>
        </form>
      </dialog>
    </div>
    <UpdateModal
      v-if="showUpdateModal"
      v-model="showUpdateModal"
      :current-version="currentVersion"
      :new-version="newVersion"
      :release-notes="releaseNotes"
      @close="showUpdateModal = false"
      @confirm="confirmUpdate"
    />
  </div>
</template>

<script setup lang="ts">
import PageHeading from '../components/main/PageHeading.vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faStar } from '@fortawesome/free-solid-svg-icons/faStar'
import { faRocket } from '@fortawesome/free-solid-svg-icons/faRocket'
import { faCloudArrowDown } from '@fortawesome/free-solid-svg-icons/faCloudArrowDown'
import { faMoon } from '@fortawesome/free-solid-svg-icons/faMoon'
import { faEyeDropper } from '@fortawesome/free-solid-svg-icons/faEyeDropper'
import { faCode } from '@fortawesome/free-solid-svg-icons/faCode'
import { faSliders } from '@fortawesome/free-solid-svg-icons/faSliders'
import { faBookOpen } from '@fortawesome/free-solid-svg-icons/faBookOpen'
import { faFileLines } from '@fortawesome/free-solid-svg-icons/faFileLines'
import { faCircleInfo } from '@fortawesome/free-solid-svg-icons/faCircleInfo'
import { faMicrochip } from '@fortawesome/free-solid-svg-icons/faMicrochip'
import { faWaveSquare } from '@fortawesome/free-solid-svg-icons/faWaveSquare'
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons/faArrowUpRightFromSquare'
import { faCheck } from '@fortawesome/free-solid-svg-icons/faCheck'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons/faCircleCheck'
import { faFolderOpen } from '@fortawesome/free-solid-svg-icons/faFolderOpen'
import { useRouter, useRoute, onBeforeRouteUpdate, onBeforeRouteLeave } from 'vue-router'
import SettingsLogPanel from '../components/main/SettingsLogPanel.vue'
import RoundedButton from '../components/RoundedButton.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import UpdateModal from '../components/UpdateDialog.vue'
import RuntimeSettingsPanel from '../components/main/RuntimeSettingsPanel.vue'
import { useConfigStore } from '../stores/useConfigStore'
import { NotificationService } from '../services/NotificationService'
import { changedServerConfig, normalizeServerConfig } from '../types/serverConfig'
import type { ServerConfig } from '../types/serverConfig'
import { storeToRefs } from 'pinia'
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'

const groups = [
  {
    label: '软件设置',
    items: [
      { id: 'general', label: '常规', icon: faSliders, color: '#ef709e' },
      { id: 'logs', label: '应用日志', icon: faFileLines, color: '#589ce4' },
      { id: 'about', label: '关于 MoeChat', icon: faCircleInfo, color: '#ef9e52' }
    ]
  },
  {
    label: '高级设置',
    items: [
      { id: 'model', label: '模型服务', icon: faMicrochip, color: '#9672db' },
      { id: 'voice', label: '语音合成', icon: faWaveSquare, color: '#40b59e' },
      { id: 'worldbook', label: '世界书', icon: faBookOpen, color: '#f07e75' }
    ]
  }
] as const
const sections = [...groups[0].items, ...groups[1].items]
type SectionId = (typeof sections)[number]['id']
const route = useRoute()
const router = useRouter()
const section = computed(
  () => sections.find((item) => item.id === route.query.section) ?? sections[0]
)
const advanced = computed(() => groups[1].items.some((item) => item.id === section.value.id))
const scrollArea = ref<HTMLElement | null>(null)

const themeColors = [
  { label: '默认粉', value: '#fb7299' },
  { label: '杏橙', value: '#ee9155' },
  { label: '薄荷绿', value: '#3bb298' },
  { label: '晴空蓝', value: '#599beb' },
  { label: '薰衣草紫', value: '#9977db' }
]

const hoverColor = ref<(typeof themeColors)[number] | null>(null)
const preview = computed(() => {
  const selected = config.value.themeColor?.toLowerCase() || '#fb7299'
  return (
    hoverColor.value ??
    themeColors.find((color) => color.value === selected) ?? { label: '自定义', value: selected }
  )
})

const startupOptions = [
  {
    key: 'autoStartOnBoot',
    label: '开机启动',
    icon: faRocket,
    color: '#ed8f61',
    description: '登录系统时启动 MoeChat'
  },
  {
    key: 'autoUpdate',
    label: '自动更新',
    icon: faCloudArrowDown,
    color: '#599beb',
    description: '有新版本时自动尝试更新'
  },
  {
    key: 'silentMode',
    label: '静默模式',
    icon: faMoon,
    color: '#9977db',
    description: '启动时不自动打开主窗口'
  }
] as const

const configStore = useConfigStore()
const { config } = storeToRefs(configStore)

const isChangingAutoStart = ref(false)
const isCheckingUpdate = ref(false)
// 更新弹窗相关状态
const showUpdateModal = ref(false)
const currentVersion = ref('')
const newVersion = ref('')
const releaseNotes = ref('')
const notificationService = NotificationService.getInstance()
const isLoadingServerConfig = ref(false)
const isSavingServerConfig = ref(false)
const configLoadError = ref('')
const savedRuntimeConfig = ref<ServerConfig | null>(null)
const serverConfigDraft = ref<ServerConfig | null>(null)
const runtimeChanges = computed(() =>
  savedRuntimeConfig.value && serverConfigDraft.value
    ? changedServerConfig({ ...savedRuntimeConfig.value }, { ...serverConfigDraft.value })
    : {}
)
const hasRuntimeChanges = computed(() => Object.keys(runtimeChanges.value).length > 0)

const leaveDialog = ref<HTMLDialogElement | null>(null)

async function confirmLeave(): Promise<boolean> {
  if (!hasRuntimeChanges.value) return true
  const dialog = leaveDialog.value
  if (!dialog || dialog.open || isSavingServerConfig.value) return false
  dialog.returnValue = ''
  dialog.showModal()
  await new Promise<void>((resolve) =>
    dialog.addEventListener('close', () => resolve(), { once: true })
  )
  if (dialog.returnValue === 'save') {
    await saveRuntimeConfig()
    return !hasRuntimeChanges.value
  }
  return dialog.returnValue === 'discard'
}

onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate((to, from) => to.query.tab === from.query.tab || confirmLeave())

function hasChanges(id: SectionId): boolean {
  const patch = runtimeChanges.value
  if (id === 'model') return Boolean(patch.ChatLLM || patch.LLM)
  if (id === 'voice') return Boolean(patch.TTS)
  if (id === 'worldbook') return Boolean(patch.KnowledgeBase)
  return false
}

onMounted(async () => {
  try {
    currentVersion.value = await window.api.appUpdate.getCurrentVersion()
  } catch {
    currentVersion.value = ''
  }
})

function selectSection(id: SectionId): void {
  void router.replace({ query: { ...route.query, section: id } })
}

watch(
  section,
  () => {
    hoverColor.value = null
    scrollArea.value?.scrollTo(0, 0)
    if (advanced.value && !serverConfigDraft.value && !isLoadingServerConfig.value) {
      void loadRuntimeConfig()
    }
  },
  { immediate: true }
)

function resetRuntimeConfig(): void {
  if (savedRuntimeConfig.value) {
    serverConfigDraft.value = normalizeServerConfig(savedRuntimeConfig.value)
  }
}

async function loadRuntimeConfig(): Promise<void> {
  configLoadError.value = ''
  isLoadingServerConfig.value = true
  try {
    savedRuntimeConfig.value = normalizeServerConfig(await window.moechatRuntime.readConfig())
    resetRuntimeConfig()
  } catch (error) {
    console.error('获取运行配置失败:', error)
    configLoadError.value = '无法读取应用运行配置'
  } finally {
    isLoadingServerConfig.value = false
  }
}

async function saveRuntimeConfig(): Promise<void> {
  if (!hasRuntimeChanges.value || isSavingServerConfig.value) return
  isSavingServerConfig.value = true
  try {
    const result = await window.moechatRuntime.updateConfig(runtimeChanges.value)
    if (!result.success) {
      notificationService.error({ title: '保存失败', message: result.error })
      return
    }
    savedRuntimeConfig.value = normalizeServerConfig(result.config)
    resetRuntimeConfig()

    notificationService.success({
      title: '保存成功',
      message: '配置更新成功'
    })
  } catch (error) {
    console.error('保存运行配置失败:', error)
    notificationService.error({
      title: '保存失败',
      message: '配置更新失败，请稍后重试'
    })
  } finally {
    isSavingServerConfig.value = false
  }
}

async function openLogs(): Promise<void> {
  try {
    const result = await window.api.kernel.openLogDir()
    if (!result.success) throw new Error(result.error || '请检查日志目录是否存在')
  } catch (error) {
    notificationService.error({
      title: '无法打开日志目录',
      message: error instanceof Error ? error.message : ''
    })
  }
}

// 打开项目
const openProjectHomepage = (): void => {
  window.api.openExternal('https://github.com/Mios-dream/MoeChat')
}

// 打开App页
const openSupportPage = (): void => {
  window.api.openExternal('https://github.com/Mios-dream/MoeChat-APP')
}

const removeUpdateStatusListener = window.api.appUpdate.onStatus((message) => {
  notificationService.info({ title: '应用更新', message, key: 'app-update' })
})

onUnmounted(removeUpdateStatusListener)

async function checkForUpdatesAndConfirm(): Promise<void> {
  isCheckingUpdate.value = true
  try {
    const result = await window.api.appUpdate.checkForUpdate()
    if (result.updateAvailable) {
      newVersion.value = result.version || ''
      releaseNotes.value = result.releaseNotes || ''
      showUpdateModal.value = true
    }
  } catch {
    notificationService.error({ title: '检查更新失败', message: '请稍后重试' })
  } finally {
    isCheckingUpdate.value = false
  }
}

async function confirmUpdate(): Promise<void> {
  try {
    await window.api.appUpdate.confirmUpdate()
  } catch {
    notificationService.error({ title: '更新失败', message: '请检查网络后重试' })
  } finally {
    showUpdateModal.value = false
  }
}

async function changeStartupOption(
  key: (typeof startupOptions)[number]['key'],
  value: boolean
): Promise<void> {
  if (key !== 'autoStartOnBoot') {
    change(key, value)
    return
  }

  isChangingAutoStart.value = true
  try {
    await window.api.setAutoStartOnBoot(value)
    await configStore.updateConfig(key, value)
  } catch {
    notificationService.error({ title: '开机启动设置失败', message: '请检查系统权限' })
  } finally {
    isChangingAutoStart.value = false
  }
}

function change<K extends keyof typeof config.value>(
  key: K,
  value: (typeof config.value)[K]
): void {
  configStore.updateConfig(key, value).catch(() => {
    notificationService.error({ title: '设置未保存', message: '请稍后重试' })
  })
}
</script>

<style scoped>
.settings-view {
  --settings-text: #30313b;
  --settings-muted: #71737f;
  --settings-line: #e8e8ef;
  --settings-tint: color-mix(in srgb, var(--theme-color) 10%, white);
  --settings-accent: color-mix(in srgb, var(--theme-color) 60%, #40243b);
  --settings-padding: clamp(20px, 2vw, 36px);
  height: 100%;
  padding: var(--page-padding);
  display: grid;
  gap: 16px;
  grid-template-rows: auto minmax(0, 1fr);
  color: var(--settings-text);
  font:
    14px/1.5 'Segoe UI',
    'Microsoft YaHei UI',
    sans-serif;
}

.settings-workspace {
  display: grid;
  grid-template-columns: clamp(210px, 18vw, 266px) minmax(0, 1fr);
  gap: clamp(14px, 1.5vw, 26px);
  grid-template-rows: minmax(0, 1fr);
  max-height: 720px;
}

.settings-nav,
.settings-editor {
  overflow: hidden;
  border: 1px solid var(--glass-line, #f0e8f0);
  border-radius: 22px;
  background: var(--sheet, white);
  backdrop-filter: var(--glass-filter, none);
  box-shadow: var(--glass-shadow, 0 7px 24px rgb(90 61 107 / 5%));
}

dialog {
  border-radius: 16px;
  border: 1px solid var(--settings-line);
  color: var(--settings-text);
  padding: 24px;
  box-shadow: 0 12px 40px rgb(40 38 60 / 15%);
}
dialog::backdrop {
  background: rgb(29 26 43 / 26%);
}
dialog h2 {
  margin: 0;
  font-size: 18px;
}
dialog p {
  margin: 8px 0 24px;
  color: var(--settings-muted);
}

.settings-nav {
  background: var(--veil, white);
  display: flex;
  flex-direction: column;
  gap: clamp(14px, 3vh, 32px);
  padding: clamp(14px, 2.6vh, 32px) clamp(10px, 1.1vw, 18px);
  overflow-y: auto;
}
.settings-group {
  display: grid;
  gap: clamp(2px, 0.6vh, 7px);
}
.settings-group h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 12px 5px;
  font-size: 13px;
  color: var(--settings-muted);
  font-weight: 600;
}
.settings-group h2 svg {
  color: #ffbb65;
  font-size: 11px;
}
.settings-group button {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: clamp(42px, 6.6vh, 62px);
  width: 100%;
  padding: 5px 10px;
  border: 0;
  border-radius: 13px;
  background: white;
  color: #515260;
  font: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.16s;
}
.settings-group button:hover {
  background: #f8f7fb;
}
.settings-group button[aria-current] {
  background: var(--settings-tint);
  color: var(--settings-accent);
  font-weight: 650;
}
.nav-icon,
.option-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: clamp(31px, 4vh, 40px);
  aspect-ratio: 1;
  border-radius: 11px;
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) 13%, white);
  font-size: 16px;
}
[aria-current] .nav-icon {
  background: var(--theme-color);
  color: white;
}
.change-dot {
  margin-left: auto;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--theme-color);
}

.settings-editor {
  display: grid;
  min-width: 0;
  grid-template-rows: auto minmax(0, 1fr);
}

.settings-toolbar,
.settings-row,
.settings-status,
.settings-actions,
.theme-color {
  display: flex;
  align-items: center;
  gap: 10px;
}

.settings-toolbar {
  min-height: clamp(56px, 8vh, 76px);
  padding: 10px var(--settings-padding);
  border-bottom: 1px solid var(--settings-line);
}

.settings-toolbar h2 {
  margin: 0 auto 0 0;
  font-size: 20px;
}

.settings-status,
.settings-row p {
  color: var(--settings-muted);
  font-size: 13px;
  font-weight: 400;
}

.settings-status {
  gap: 6px;
}

.auto-save svg {
  color: #42b896;
}
.settings-scroll {
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  overflow: auto;
  overscroll-behavior: contain;
  padding: clamp(14px, 2.2vh, 24px) var(--settings-padding) clamp(16px, 3vh, 32px);
  scroll-padding-block: 18px;
  scrollbar-color: #cfcfd9 transparent;
}

.settings-scroll fieldset {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.general {
  display: grid;
  grid-template-columns: 1fr 1.12fr;
  gap: clamp(20px, 2.35vw, 38px);
  height: 100%;
  min-height: 268px;
  max-height: 564px;
}
.general h3 {
  margin: 0;
  font-size: 16px;
}
.startup,
.appearance {
  display: grid;
  gap: clamp(10px, 1.8vh, 24px);
}
.startup {
  grid-template-rows: auto repeat(3, 1fr);
}
.settings-row {
  justify-content: space-between;
  border-radius: 16px;
  border: 1px solid color-mix(in srgb, var(--tone, #e9e3ed) 18%, white);
  background: color-mix(in srgb, var(--tone, #e9e3ed) 5%, white);
  padding: 8px clamp(12px, 1.1vw, 21px);
  font-weight: 600;
  gap: clamp(10px, 1vw, 18px);
}
.settings-row > div {
  margin-right: auto;
}
.debug-row {
  --tone: #9577d9;
}
.option-icon {
  width: clamp(38px, 5.6vh, 54px);
  border-radius: 14px;
  font-size: 18px;
}
.settings-row p {
  margin: 2px 0 0;
}

.settings-workspace :deep(.button) {
  min-width: 0;
  min-height: 34px;
  padding: 6px 14px;
  gap: 8px;
  border: 1px solid #dedee6;
  border-radius: 9px;
  color: var(--settings-text);
  background: white;
  font-size: 13px;
}

.settings-workspace :deep(.button:hover:not(:disabled)) {
  background: var(--settings-tint);
  color: var(--settings-accent);
  border-color: var(--theme-color-light);
}

.settings-workspace .button.primary {
  background: var(--theme-color);
  color: white;
  border-color: var(--theme-color);
}

.settings-workspace .button.primary:hover:not(:disabled) {
  background: var(--theme-color-dark);
  color: white;
}

.settings-workspace :deep(.button:disabled) {
  opacity: 0.55;
}

.settings-workspace :deep(.toggle-switch) {
  width: 44px;
  height: 24px;
  border: 0;
  background: #d7d9e1;
}

.settings-workspace :deep(.toggle-thumb) {
  width: 18px;
  height: 18px;
  box-shadow: 0 1px 2px rgb(26 22 32 / 12%);
}

.settings-workspace :deep(.toggle-switch.checked) {
  background: var(--theme-color);
}

.settings-workspace :deep(.toggle-switch.checked .toggle-thumb) {
  transform: translateX(20px);
}

.settings-workspace :deep(.toggle-switch:hover) {
  box-shadow: 0 0 0 3px var(--settings-tint);
}

.appearance {
  grid-template-rows: auto 1fr auto;
}
.theme-preview,
.about-art {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 18px;
  background:
    radial-gradient(circle at 80% 94%, #ffffffa6 0 27%, transparent 27.4%),
    radial-gradient(#fffa 1.5px, transparent 1.5px) 0 0 / 20px 20px,
    linear-gradient(
      125deg,
      color-mix(in srgb, var(--preview) 24%, white),
      color-mix(in srgb, var(--preview) 43%, white)
    );
}
.theme-preview {
  display: flex;
  align-items: center;
  padding: 0 7%;
  container-type: size;
}
.theme-preview img {
  position: absolute;
  right: -1%;
  bottom: 0;
  width: min(67%, 104cqh);
  pointer-events: none;
  filter: drop-shadow(0 0 3px #fffd);
}
.theme-preview .star {
  position: absolute;
  right: 7%;
  top: 14%;
  color: #ffbd61;
  font-size: clamp(17px, 5cqw, 28px);
  transform: rotate(15deg);
  filter: drop-shadow(0 2px 0 white);
}
.theme-preview::before,
.theme-preview::after {
  content: '';
  position: absolute;
  background: white;
  width: 22px;
  height: 32px;
  mask: url('../assets/images/star.png') center/contain no-repeat;
}
.theme-preview::before {
  left: 36%;
  top: 9%;
}
.theme-preview::after {
  left: 28%;
  bottom: 8%;
  scale: 0.72;
}
.theme-caption {
  position: relative;
  display: flex;
  align-items: start;
  flex-direction: column;
  gap: 10px;
  color: color-mix(in srgb, var(--preview) 34%, #342334);
}
.theme-caption strong {
  font-size: clamp(19px, 5.7cqw, 31px);
}
.theme-caption code {
  padding: 4px 11px;
  border-radius: 8px;
  background: #fffe;
  letter-spacing: 0.4px;
  font-size: 13px;
}
.theme-color {
  justify-content: space-between;
  gap: 10px;
  padding: 4px;
}
.theme-color button {
  display: grid;
  place-items: center;
  width: clamp(30px, 3vw, 44px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: none;
  color: white;
  cursor: pointer;
  transition: transform 0.15s;
}
.theme-color button:hover {
  transform: translateY(-2px);
}
.theme-color button[aria-pressed='true'] {
  box-shadow:
    0 0 0 3px white,
    0 0 0 5px var(--theme-color);
}
.custom-color {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 36px;
  padding: 3px 13px;
  border: 1px solid #e6dfec;
  color: #646274;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
}
.custom-color:hover {
  background: var(--settings-tint);
  color: var(--settings-accent);
}
.custom-color input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.about {
  display: grid;
  grid-template-columns: 1fr 1.1fr;
  min-height: 280px;
  height: 100%;
}
.about-art {
  --preview: var(--theme-color);
  display: grid;
  place-items: end center;
}
.about-art img {
  position: absolute;
  height: 110%;
  top: 2%;
}
.about-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--settings-muted);
  font-size: 13px;
}
.about strong {
  color: var(--settings-text);
  font-size: 28px;
  margin-bottom: -8px;
}
.about .settings-actions {
  margin-block: 14px 4px;
}
.custom-color:focus-within,
.settings-nav button:focus-visible,
.theme-color :focus-visible,
.settings-workspace :deep(.button:focus-visible) {
  outline: 2px solid var(--theme-color-dark);
  outline-offset: 2px;
}

@container (max-width:740px) {
  .general {
    grid-template-columns: 1fr;
    height: auto;
    max-height: none;
  }
  .appearance {
    min-height: 280px;
  }
  .about {
    grid-template-columns: 1fr;
  }
  .about-art {
    display: none;
  }
}

@media (min-height: 790px) {
  .settings-group button,
  .settings-row {
    font-size: 15px;
  }
  .settings-row p {
    font-size: 14px;
  }
  .option-icon {
    font-size: 21px;
  }
}
</style>
