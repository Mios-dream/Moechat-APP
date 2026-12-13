<template>
  <div class="background-container">
    <div class="dashboard-content settings-view">
      <header class="settings-header">
        <h1 class="page-title">设置</h1>
        <p class="page-title-description">管理应用偏好、模型与本地推理</p>
      </header>
      <div class="settings-workspace">
        <div class="settings-toolbar">
          <nav class="settings-nav" aria-label="设置分类">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              type="button"
              :aria-current="activeTab === tab.id ? 'page' : undefined"
              @click="selectTab(tab.id)"
            >
              <FontAwesomeIcon :icon="tab.icon" aria-hidden="true" />
              <span>{{ tab.label }}</span>
            </button>
          </nav>
          <div v-if="activeTab === 'advanced' && serverConfigDraft" class="settings-save">
            <span role="status">{{ hasRuntimeChanges ? '有未保存的更改' : '' }}</span>
            <div v-if="hasRuntimeChanges || isSavingServerConfig" class="settings-actions">
              <RoundedButton :disabled="isSavingServerConfig" @click="resetRuntimeConfig">
                撤销更改
              </RoundedButton>
              <RoundedButton :disabled="isSavingServerConfig" @click="saveRuntimeConfig">
                {{ isSavingServerConfig ? '保存中…' : '保存配置' }}
              </RoundedButton>
            </div>
          </div>
        </div>

        <section
          ref="scrollArea"
          class="settings-scroll"
          :class="{ 'settings-scroll--software': activeTab === 'software' }"
          :aria-label="currentTab.label"
        >
          <template v-if="activeTab === 'software'">
            <section class="settings-group">
              <h2>启动与更新</h2>
              <div v-for="option in startupOptions" :key="option.key" class="settings-row">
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

            <section class="settings-group">
              <h2>外观</h2>
              <div class="settings-row">
                <div>
                  <label for="settings-theme-color">主题色</label>
                  <p id="theme-color-description">应用按钮和选中状态使用的颜色</p>
                </div>
                <div class="theme-color">
                  <span>{{ config.themeColor || '#fb7299' }}</span>
                  <input
                    id="settings-theme-color"
                    type="color"
                    aria-describedby="theme-color-description"
                    :value="config.themeColor || '#fb7299'"
                    @input="change('themeColor', ($event.target as HTMLInputElement).value)"
                  />
                </div>
              </div>
            </section>

            <section class="settings-group">
              <h2>诊断</h2>
              <div class="settings-row">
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
              <div class="settings-row">
                <div>运行日志</div>
                <RoundedButton @click="openLogs"> 打开日志目录 </RoundedButton>
              </div>
            </section>
            <section class="settings-group">
              <h2>关于项目</h2>
              <div class="settings-row">
                <div>
                  <div>MoeChat</div>
                  <p>桌面助手客户端</p>
                </div>
                <div class="settings-actions">
                  <RoundedButton @click="openProjectHomepage"> 核心项目 </RoundedButton>
                  <RoundedButton @click="openSupportPage"> 助手项目 </RoundedButton>
                </div>
              </div>
              <div class="settings-row">
                <div>
                  <div>应用版本</div>
                  <p v-if="currentVersion" class="version-text">v{{ currentVersion }}</p>
                </div>
                <RoundedButton :disabled="isCheckingUpdate" @click="checkForUpdatesAndConfirm">
                  {{ isCheckingUpdate ? '检查中…' : '检查更新' }}
                </RoundedButton>
              </div>
            </section>
          </template>
          <template v-else>
            <p v-if="isLoadingServerConfig" class="settings-status" role="status">正在读取配置…</p>
            <div v-else-if="configLoadError" class="settings-group">
              <div class="settings-row">
                <span role="alert">{{ configLoadError }}</span>
                <RoundedButton @click="loadRuntimeConfig"> 重试 </RoundedButton>
              </div>
            </div>
            <fieldset v-else-if="serverConfigDraft" :disabled="isSavingServerConfig">
              <RuntimeSettingsPanel v-model="serverConfigDraft" />
            </fieldset>
          </template>
        </section>
      </div>
    </div>

    <UpdateModal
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
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faSliders } from '@fortawesome/free-solid-svg-icons/faSliders'
import { faWrench } from '@fortawesome/free-solid-svg-icons/faWrench'
import RoundedButton from '../components/RoundedButton.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import UpdateModal from '../components/UpdateDialog.vue'
import RuntimeSettingsPanel from '../components/main/RuntimeSettingsPanel.vue'
import { useConfigStore } from '../stores/useConfigStore'
import { NotificationService } from '../services/NotificationService'
import { changedServerConfig, normalizeServerConfig } from '../types/serverConfig'
import type { ServerConfig } from '../types/serverConfig'
import { storeToRefs } from 'pinia'
import { computed, ref, onMounted, onUnmounted } from 'vue'

const tabs = [
  { id: 'software', label: '软件设置', icon: faSliders },
  { id: 'advanced', label: '高级设置', icon: faWrench }
] as const
type SettingsTab = (typeof tabs)[number]['id']
const activeTab = ref<SettingsTab>('software')
const currentTab = computed(() => tabs.find((tab) => tab.id === activeTab.value) ?? tabs[0])
const scrollArea = ref<HTMLElement | null>(null)

const startupOptions = [
  { key: 'autoStartOnBoot', label: '开机启动', description: '登录系统时启动 MoeChat' },
  { key: 'autoUpdate', label: '自动更新', description: '有新版本时自动尝试更新' },
  { key: 'silentMode', label: '静默模式', description: '启动时不自动打开主窗口' }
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
const showDownloadProgress = ref(false)
const downloadProgress = ref(0)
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

onMounted(async () => {
  currentVersion.value = await window.api.appUpdate.getCurrentVersion()
})

function selectTab(tab: SettingsTab): void {
  if (activeTab.value === tab) return
  activeTab.value = tab
  scrollArea.value?.scrollTo(0, 0)
  if (tab === 'advanced' && !serverConfigDraft.value && !isLoadingServerConfig.value) {
    void loadRuntimeConfig()
  }
}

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
  const result = await window.api.kernel.openLogDir()
  if (!result.success)
    notificationService.error({ title: '无法打开日志目录', message: result.error || '' })
}

// 打开项目
const openProjectHomepage = (): void => {
  window.api.openExternal('https://github.com/Mios-dream/MoeChat')
}

// 打开App页
const openSupportPage = (): void => {
  window.api.openExternal('https://github.com/Mios-dream/Meochat-APP')
}

// 监听更新状态
const removeUpdateStatusListener = window.api.appUpdate.onStatus((msg) => {
  console.log('状态更新:', msg)
  notificationService.info({
    title: '状态更新',
    message: msg
  })
})

// 监听下载进度
const removeUpdateProgressListener = window.api.appUpdate.onProgress((percent) => {
  downloadProgress.value = percent
  console.log('下载进度:', percent)
})

onUnmounted(() => {
  removeUpdateStatusListener()
  removeUpdateProgressListener()
})

async function checkForUpdatesAndConfirm(): Promise<void> {
  isCheckingUpdate.value = true
  try {
    const result = await window.api.appUpdate.checkForUpdate()

    console.log('检查结果:', result)

    if (result.updateAvailable) {
      newVersion.value = result.version || ''
      releaseNotes.value = result.releaseNotes || ''
      showUpdateModal.value = true
    }
  } finally {
    isCheckingUpdate.value = false
  }
}

// 确认更新
async function confirmUpdate(): Promise<void> {
  showDownloadProgress.value = true
  try {
    await window.api.appUpdate.confirmUpdate()
  } catch (error) {
    console.error('更新失败:', error)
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
  } catch (error) {
    console.error('Failed to update auto start:', error)
  } finally {
    isChangingAutoStart.value = false
  }
}

function change<K extends keyof typeof config.value>(
  key: K,
  value: (typeof config.value)[K]
): void {
  configStore.updateConfig(key, value)
}
</script>

<style scoped>
.settings-view {
  --settings-text: #262329;
  --settings-muted: #6e6871;
  --settings-line: #ebe7eb;
  --settings-surface: #fff;
  --settings-tint: color-mix(in srgb, var(--theme-color) 10%, white);
  --settings-accent: color-mix(in srgb, var(--theme-color) 48%, #422130);

  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 14px;
  padding-inline: clamp(20px, 3vw, 42px);
  color: var(--settings-text);
}

.settings-view .page-title {
  margin: 0;
  color: var(--theme-color);
  line-height: 1.25;
}

.settings-header .page-title-description {
  margin: 5px 0 0;
  color: var(--settings-muted);
  font-size: 14px;
}

.settings-workspace {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--settings-line);
  border-radius: 16px;
  background: var(--settings-surface);
  box-shadow: 0 4px 14px rgb(54 37 54 / 7%);
}

.settings-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
  min-height: 60px;
  padding: 8px clamp(16px, 2.5vw, 30px);
  border-bottom: 1px solid var(--settings-line);
}

.settings-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  padding: 3px;
  border-radius: 9px;
  background: #f3f1f3;
}

.settings-nav button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 32px;
  padding: 5px 13px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--settings-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.settings-nav button:hover {
  color: var(--settings-accent);
}

.settings-nav button[aria-current] {
  border-color: var(--settings-line);
  background: var(--settings-surface);
  color: var(--settings-accent);
  box-shadow: 0 1px 2px rgb(44 26 46 / 8%);
}

.settings-scroll {
  min-width: 0;
  min-height: 0;
  container-type: inline-size;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0 clamp(16px, 2.5vw, 30px) 108px;
  scroll-padding-block: 16px 108px;
  scrollbar-gutter: stable;
  scrollbar-color: #cfc7d0 transparent;
}

.settings-scroll--software {
  scrollbar-width: none;
  scrollbar-gutter: auto;
}

.settings-group {
  min-width: 0;
  padding-block: 19px 13px;
}

.settings-group + .settings-group {
  border-top: 1px solid var(--settings-line);
}

.settings-group h2 {
  margin: 0 0 8px;
  font-size: 17px;
  line-height: 1.35;
}

.settings-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 46px;
  padding: 8px 0;
  font-size: 14px;
  font-weight: 600;
}

.settings-row + .settings-row {
  border-top: 1px solid var(--settings-line);
}

.settings-row p,
.settings-status,
.settings-save > span {
  margin: 3px 0 0;
  color: var(--settings-muted);
  font-size: 13px;
  font-weight: 400;
}

.settings-status {
  margin-top: 20px;
}

.settings-scroll fieldset {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.settings-save,
.settings-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.settings-save {
  margin-inline-start: auto;
}

.settings-save > span {
  margin: 0 4px 0 0;
}

.theme-color {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--settings-muted);
  font:
    13px ui-monospace,
    monospace;
}

.theme-color input {
  width: 34px;
  height: 30px;
  padding: 3px;
  border: 1px solid var(--settings-line);
  border-radius: 7px;
  background: white;
  cursor: pointer;
}

.theme-color input::-webkit-color-swatch-wrapper {
  padding: 0;
}

.theme-color input::-webkit-color-swatch {
  border: 0;
  border-radius: 3px;
}

.settings-nav button:focus-visible,
.theme-color input:focus-visible {
  outline: 2px solid var(--theme-color-dark);
  outline-offset: 2px;
}
</style>
