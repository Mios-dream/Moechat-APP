/**
 * 统一 Preload 脚本
 *
 * 根据 --window-type 参数选择正确的 API 构建器，
 * 通过 contextBridge 暴露给渲染进程。
 */

import type { DesktopRuntimeApi } from '@shared/types/desktopRuntime'
import { CHANNELS } from '@shared/ipc/channels'
import { contextBridge, ipcRenderer } from 'electron'
import { buildMainWindowApi } from './api/main'
import { buildAssistantWindowApi } from './api/assistant'
import { buildChatBoxWindowApi } from './api/chatBox'
import { buildAssistantSettingsWindowApi } from './api/assistantSettings'
import { buildWidgetWindowApi } from './api/widget'
import { buildTipsWindowApi } from './api/tips'
import type {
  MainWindowApi,
  AssistantWindowApi,
  ChatBoxWindowApi,
  AssistantSettingsWindowApi,
  WidgetWindowApi,
  TipsWindowApi
} from '@shared/ipc/api'

type WindowApi =
  | MainWindowApi
  | AssistantWindowApi
  | ChatBoxWindowApi
  | AssistantSettingsWindowApi
  | WidgetWindowApi
  | TipsWindowApi

const apiBuilders: Record<string, () => WindowApi> = {
  main: buildMainWindowApi,
  assistant: buildAssistantWindowApi,
  chatBox: buildChatBoxWindowApi,
  assistantSettings: buildAssistantSettingsWindowApi,
  widget: buildWidgetWindowApi,
  tips: buildTipsWindowApi
}

const windowType =
  process.argv.find((arg) => arg.startsWith('--window-type='))?.split('=')[1] ?? 'main'

contextBridge.exposeInMainWorld('api', (apiBuilders[windowType] ?? buildMainWindowApi)())

if (['main', 'assistant', 'chatBox', 'assistantSettings'].includes(windowType)) {
  const runtime: DesktopRuntimeApi = {
    readConfig: () => ipcRenderer.invoke(CHANNELS.DESKTOP_READ_CONFIG),
    updateConfig: (changes) => ipcRenderer.invoke(CHANNELS.DESKTOP_UPDATE_CONFIG, changes),
    completeText: (messages) => ipcRenderer.invoke(CHANNELS.DESKTOP_COMPLETE_TEXT, messages),
    synthesize: (text) => ipcRenderer.invoke(CHANNELS.DESKTOP_SYNTHESIZE, text),
    listVoicePresets: () => ipcRenderer.invoke(CHANNELS.DESKTOP_VOICE_PRESETS),
    readDiary: (query) => ipcRenderer.invoke(CHANNELS.DESKTOP_READ_DIARY, query),
    saveDiaryNote: (note) => ipcRenderer.invoke(CHANNELS.DESKTOP_SAVE_DIARY_NOTE, note),
    inspectWorldbook: (action) => ipcRenderer.invoke(CHANNELS.DESKTOP_WORLDBOOK, action),
    openVoice: () => ipcRenderer.invoke(CHANNELS.DESKTOP_VOICE_OPEN),
    closeVoice: () => ipcRenderer.send(CHANNELS.DESKTOP_VOICE_CLOSE),
    sendVoice: (data) => ipcRenderer.send(CHANNELS.DESKTOP_VOICE_SEND, data),
    onVoice: (listener) => {
      const handler: Parameters<typeof ipcRenderer.on>[1] = (_, event) => listener(event)
      ipcRenderer.on(CHANNELS.DESKTOP_VOICE_EVENT, handler)
      return () => ipcRenderer.removeListener(CHANNELS.DESKTOP_VOICE_EVENT, handler)
    }
  }
  contextBridge.exposeInMainWorld('moechatRuntime', runtime)
}
