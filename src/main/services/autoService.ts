import { getConfig } from '../config/configManager'
import { createWindow, assistantWindowConfig, chatBoxWindowConfig } from '../windows'
import { widgetWindowService } from './widgetWindowService'
import log from '../utils/logger'
import { AssistantService } from '@/services/assistant/assistantService'
import { OnboardingStoreService } from '../services/onboardingStore'
import { WidgetService } from '../services/widgetService'
import { globalShortcut } from 'electron'

const assistantService = AssistantService.getInstance()
const onboardingStore = OnboardingStoreService.getInstance()
const widgetService = WidgetService.getInstance()

async function startAutoService(): Promise<void> {
  // 首次运行尚未完成引导流程，跳过自启 —— 引导流程中会自行完成内核安装与助手加载
  if (!onboardingStore.getState().completed) {
    log.info('[autoService] 引导未完成，跳过自启服务')
    return
  }
  const assistants = await assistantService.loadAssistants()
  if (!assistants.success) log.error('预加载助手数据失败:', assistants.error)
  // 检查是否启用桌宠
  if (getConfig('assistantEnabled')) {
    createWindow(assistantWindowConfig, { showImmediately: true })
  }

  autoRegisterChatShortcut()

  await autoCreateWidget()
}

function autoRegisterChatShortcut(): void {
  // 注册快捷回复的快捷键
  const chatShortcut = getConfig('chatShortcut')
  globalShortcut.register(chatShortcut, () => {
    createWindow(chatBoxWindowConfig)
  })
}

async function autoCreateWidget(): Promise<void> {
  // 自动创建已启用的小组件窗口
  try {
    const widgetInstances = widgetService.getAllInstances()
    const enabledInstances = widgetInstances.filter((instance) => instance.enabled)
    log.info(`[autoService] 发现 ${enabledInstances.length} 个已启用的小组件`)

    for (const instance of enabledInstances) {
      // 通过宿主窗口 window.open 创建，多个小组件共享同一渲染进程；
      // 位置/尺寸解析由 widgetWindowService 内部完成（优先 boundsStore 恢复）
      await widgetWindowService.createWidgetWindow(instance)
      log.info(`[autoService] 已创建小组件窗口: ${instance.widgetId} (${instance.id})`)
    }
  } catch (error) {
    log.error('[autoService] 创建小组件窗口失败:', error)
  }
}

export { startAutoService }
