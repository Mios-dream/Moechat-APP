<template>
  <div class="background-container">
    <div class="dashboard-content">
      <h1 class="page-title">设置</h1>
      <nav class="settings-tabs" aria-label="设置分类">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          :aria-pressed="activeTab === tab.id"
          @click="selectTab(tab.id)"
        >
          {{ tab.label }}
        </button>
      </nav>

      <div v-if="activeTab === 'software'" class="setting-container">
        <h2 class="setting-title">启动与更新</h2>
        <div class="setting-item">
          <form class="setting-form">
            <div class="title">
              <label for="autoStartOnBoot">开机启动</label>
              <div class="description">应用会在开机时自动启动</div>
            </div>
            <ToggleSwitch
              :model-value="config.autoStartOnBoot"
              @update:model-value="(v) => change('autoStartOnBoot', v)"
            />
          </form>
          <div class="divider"></div>
          <form class="setting-form">
            <div class="title">
              <label for="autoUpdate">自动更新</label>
              <div class="description">当有新版本发布时，会尝试自动更新</div>
            </div>
            <ToggleSwitch
              :model-value="config.autoUpdate"
              @update:model-value="(v) => change('autoUpdate', v)"
            />
          </form>
          <div class="divider"></div>
          <form class="setting-form">
            <div class="title">
              <label for="silentMode">静默模式</label>
              <div class="description">启动时不会自动打开主窗口</div>
            </div>
            <ToggleSwitch
              :model-value="config.silentMode"
              @update:model-value="(v) => change('silentMode', v)"
            />
          </form>
        </div>
        <h2 class="setting-title">外观</h2>
        <div class="setting-item">
          <form class="setting-form">
            <div class="title">
              <label for="themeColor">主题色</label>
              <div class="description">设置应用的主题颜色</div>
            </div>
            <div class="color-picker-container">
              <span class="color-value">{{ config.themeColor || '#fb7299' }}</span>
              <div class="color-picker-wrapper" @click="triggerColorPicker">
                <div
                  class="color-preview"
                  :style="{ backgroundColor: config.themeColor || '#fb7299' }"
                ></div>
              </div>
              <input
                ref="colorInputRef"
                type="color"
                class="color-input"
                :value="config.themeColor || '#fb7299'"
                @input="handleColorChange"
              />
            </div>
          </form>
        </div>
      </div>

      <div v-else-if="activeTab === 'models' || activeTab === 'advanced'" class="setting-container">
        <template v-if="activeTab === 'advanced'">
          <h2 class="setting-title">诊断</h2>
          <div class="setting-item">
            <div class="setting-form">
              <div class="title">
                <label id="debug-mode-label">调试模式</label>
                <div class="description">窗口打开时显示开发者工具</div>
              </div>
              <ToggleSwitch
                :model-value="config.debugMode"
                aria-labelledby="debug-mode-label"
                @update:model-value="(value) => change('debugMode', value)"
              />
            </div>
            <div class="divider"></div>
            <div class="setting-form">
              <span>运行日志</span>
              <RoundedButton @click="openLogs">打开日志目录</RoundedButton>
            </div>
          </div>
        </template>
        <p v-if="isLoadingServerConfig" role="status" class="config-status">正在读取配置…</p>
        <div v-else-if="configLoadError" class="setting-item">
          <div class="setting-form">
            <span role="alert">{{ configLoadError }}</span>
            <RoundedButton @click="loadRuntimeConfig">重试</RoundedButton>
          </div>
        </div>
        <template v-else-if="serverConfigDraft">
          <fieldset class="runtime-fields" :disabled="isSavingServerConfig">
            <RuntimeSettingsPanel v-model="serverConfigDraft" :section="activeTab" />
          </fieldset>
          <div class="runtime-actions">
            <RoundedButton
              :disabled="!hasRuntimeChanges || isSavingServerConfig"
              @click="resetRuntimeConfig"
            >
              撤销更改
            </RoundedButton>
            <RoundedButton
              :disabled="!hasRuntimeChanges || isSavingServerConfig"
              @click="saveRuntimeConfig"
            >
              {{ isSavingServerConfig ? '保存中…' : '保存配置' }}
            </RoundedButton>
          </div>
        </template>
      </div>

      <div v-else class="setting-container">
        <h2 class="setting-title">关于项目</h2>
        <div class="setting-item">
          <div class="setting-form">
            <div class="title">
              <label for="project-info">项目信息</label>
              <div class="description">MoeChat桌面助手客户端</div>
            </div>
            <div class="support-buttons">
              <button class="support-button" @click="openProjectHomepage">核心项目</button>
              <button class="support-button" @click="openSupportPage">助手项目</button>
            </div>
          </div>
          <div class="divider"></div>
          <form class="setting-form">
            <div class="title">
              <label for="version-info">版本信息</label>
              <div class="description">当前版本和更新信息</div>
            </div>
            <div class="version-info">
              <span class="version-text">v{{ currentVersion }}</span>
              <RoundedButton :disabled="isCheckingUpdate" @click="checkForUpdatesAndConfirm">
                {{ isCheckingUpdate ? '检查中...' : '检查更新' }}
              </RoundedButton>
            </div>
          </form>
        </div>
      </div>
    </div>

    <!-- 更新弹窗 -->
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
import ToggleSwitch from '../components/ToggleSwitch.vue'
import UpdateModal from '../components/UpdateDialog.vue'
import RoundedButton from '../components/RoundedButton.vue'
import RuntimeSettingsPanel from '../components/main/RuntimeSettingsPanel.vue'
import { useConfigStore } from '../stores/useConfigStore'
import { NotificationService } from '../services/NotificationService'
import { changedServerConfig, normalizeServerConfig } from '../types/serverConfig'
import type { ServerConfig } from '../types/serverConfig'
import { storeToRefs } from 'pinia'
import { computed, ref, onMounted, onUnmounted } from 'vue'

const tabs = [
  { id: 'software', label: '软件设置' },
  { id: 'models', label: '模型与推理' },
  { id: 'advanced', label: '高级设置' },
  { id: 'about', label: '关于' }
] as const
type SettingsTab = (typeof tabs)[number]['id']
const activeTab = ref<SettingsTab>('software')

const configStore = useConfigStore()
const { config } = storeToRefs(configStore)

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

const colorInputRef = ref<HTMLInputElement | null>(null)

function triggerColorPicker(): void {
  if (colorInputRef.value) {
    colorInputRef.value.click()
  }
}
function handleColorChange(event: Event): void {
  const target = event.target as HTMLInputElement
  change('themeColor', target.value)
}

onMounted(async () => {
  currentVersion.value = await window.api.appUpdate.getCurrentVersion()
})

function selectTab(tab: SettingsTab): void {
  activeTab.value = tab
  if (
    (tab === 'models' || tab === 'advanced') &&
    !serverConfigDraft.value &&
    !isLoadingServerConfig.value
  ) {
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

// 开机启动需要特殊处理（调用 Electron API）
const handleAutoStartChange = async (value: boolean): Promise<void> => {
  try {
    await window.api.setAutoStartOnBoot(value)
    configStore.updateConfig('autoStartOnBoot', value)
  } catch (error) {
    console.error('Failed to update auto start:', error)
  }
}

function change<K extends keyof typeof config.value>(
  key: K,
  value: (typeof config.value)[K]
): void {
  if (key === 'autoStartOnBoot') {
    handleAutoStartChange(value as boolean)
    return
  }
  configStore.updateConfig(key, value)
}
</script>

<style scoped>
.settings-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  width: fit-content;
  padding: 4px;
  border: 1px solid #e5dce1;
  border-radius: 14px;
  background: #fff;
  margin-bottom: 20px;
}

.settings-tabs button {
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #514852;
  padding: 9px 16px;
  font: inherit;
  cursor: pointer;
}

.settings-tabs button:hover,
.settings-tabs button[aria-pressed='true'] {
  background: color-mix(in srgb, var(--theme-color) 16%, white);
  color: #312431;
}

.settings-tabs button[aria-pressed='true'] {
  font-weight: 650;
}

.runtime-fields {
  border: 0;
  margin: 0;
  padding: 0;
  min-inline-size: 0;
}

.runtime-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;
}

.config-status {
  color: #514852;
}

.divider {
  width: 100%;
  height: 1px;
  background-color: #e0e0e0;
  margin-top: 10px;
  margin-bottom: 10px;
}

.setting-container {
  width: 100%;
  /* height: 100%; */
  scrollbar-width: none;
  margin-bottom: 50px;
}

.setting-title {
  display: flex;
  font-size: 20px;
  font-weight: bold;
  margin-top: 20px;
  margin-left: 5px;
}

.setting-item {
  display: flex;
  background-color: rgba(255, 255, 255, 0.8);
  border-radius: 15px;
  padding: 20px;
  flex-direction: column;
  margin-bottom: 20px;
  margin-top: 10px;
}

.setting-form {
  height: 40px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.setting-form .title {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
}

.setting-form .title .description {
  font-size: 12px;
  color: gray;
}

/* 新增的支持按钮样式 */
.support-buttons {
  display: flex;
  gap: 10px;
}

.support-button {
  padding: 8px 16px;
  background-color: var(--theme-color);
  box-shadow: 0 4px 12px rgba(251, 114, 153, 0.3);
  border: 2px solid transparent;
  color: white;
  border-radius: 50px;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
}

.support-button:hover {
  background-color: var(--theme-color);
}

/* 版本信息样式 */
.version-info {
  display: flex;
  align-items: center;
  gap: 15px;
}

.version-text {
  font-size: 14px;
  color: #666;
  font-weight: 500;
}

.color-picker-container {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
}

.color-picker-wrapper {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #ddd;
  box-sizing: border-box;
  transition:
    transform 0.2s,
    border-color 0.2s;
}

.color-picker-wrapper:hover {
  transform: scale(1.1);
  border-color: var(--theme-color);
}

.color-preview {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.1);
}

.color-input {
  position: absolute;
  right: 0;
  display: flex;
  width: 0;
  height: 0;
  opacity: 0;
}

.color-value {
  font-family: monospace;
  font-size: 14px;
  color: var(--theme-color);
}

/* ─── 模式切换器 ────────────────────────────────────── */

.mode-switcher {
  display: flex;
  gap: 0;
  border-radius: 25px;
  border: 2px solid transparent;
}

.mode-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 16px;
  border: 2px solid transparent;
  border-radius: 20px;
  background: transparent;
  color: #888;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
  letter-spacing: 0.05em;
  min-width: 80px;
}

.mode-btn.active {
  color: #fff;
  background-color: var(--theme-color);
  border: 2px solid var(--theme-color);
  box-shadow: 0 4px 12px rgba(251, 114, 153, 0.3);
}

.mode-btn:not(.active):hover {
  color: var(--theme-color);
}
</style>
