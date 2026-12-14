import {
  utilityProcess,
  type IpcMainInvokeEvent,
  type UtilityProcess,
  type WebContents
} from 'electron'
import { CHANNELS } from '@shared/ipc/channels'
import { diaryLoveThreshold } from '@shared/types/desktopRuntime'
import type {
  DiaryNote,
  DiaryQuery,
  TextCompletionMessage,
  UpdateRuntimeConfigResult,
  VoicePreset
} from '@shared/types/desktopRuntime'
import type { WorldbookStatus } from '@shared/types/worldbook'
import path from 'node:path'
import { readFile, readdir } from 'node:fs/promises'
import { readRuntimeConfig, RuntimeConfigError, updateRuntimeConfig } from '../config/runtimeConfig'
import voiceProcessPath from '@/workers/voiceProcess?modulePath'
import {
  resolveAssistantDataDir,
  resolveBundledRuntimeDir,
  resolveRuntimeDir
} from '../utils/pathResolve'
import { AssistantService } from '../services/assistant/assistantService'
import { readAssistantDiary, saveAssistantDiaryNote } from '../services/assistant/assistantDiary'
import { completeText, type LlmConfig } from '../services/chat/llmClient'
import { synthesizeSpeech } from '../services/chat/speechService'
import { localInference } from '../services/chat/localInference'
import log from '../utils/logger'
import { registerHandle, registerOn } from '../utils/registerIpcHandler'
import { windowRegistry } from '../windows'

function requireRuntimeWindow({ sender }: IpcMainInvokeEvent): void {
  if (!windowRegistry.getBroadcastableWindows().some((win) => win.webContents === sender)) {
    throw new Error('窗口无权使用应用运行组件')
  }
}

async function listVoicePresets(): Promise<VoicePreset[]> {
  const directory = path.join(resolveBundledRuntimeDir(), 'data', 'resources')
  const entries = await readdir(directory, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  const presets: VoicePreset[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    try {
      const preset = JSON.parse(
        await readFile(path.join(directory, entry.name, 'resource.json'), 'utf8')
      )
      if (
        typeof preset.files?.refAudio !== 'string' ||
        typeof preset.config?.promptText !== 'string'
      )
        continue
      presets.push({
        name: typeof preset.name === 'string' ? preset.name : entry.name,
        type: typeof preset.type === 'string' ? preset.type : 'gsv',
        description: typeof preset.description === 'string' ? preset.description : '',
        files: {
          genieModelDir:
            typeof preset.files.genieModelDir === 'string' ? preset.files.genieModelDir : undefined,
          refAudio: preset.files.refAudio
        },
        config: {
          textLang: typeof preset.config.textLang === 'string' ? preset.config.textLang : 'zh',
          promptText: preset.config.promptText,
          promptLang: typeof preset.config.promptLang === 'string' ? preset.config.promptLang : 'zh'
        }
      })
    } catch {
      // Ignore directories without a usable preset.
    }
  }
  return presets
}

export function setupDesktopRuntimeIPC(): void {
  const voices = new Map<WebContents, { process: UtilityProcess; close: () => void }>()

  registerHandle(CHANNELS.DESKTOP_READ_CONFIG, (event) => {
    requireRuntimeWindow(event)
    return readRuntimeConfig(resolveRuntimeDir())
  })
  registerHandle<UpdateRuntimeConfigResult>(
    CHANNELS.DESKTOP_UPDATE_CONFIG,
    (event, changes: unknown) => {
      requireRuntimeWindow(event)
      try {
        return { success: true, config: updateRuntimeConfig(resolveRuntimeDir(), changes) }
      } catch (error) {
        if (!(error instanceof RuntimeConfigError)) throw error
        return { success: false, error: error.message }
      }
    }
  )
  registerHandle(
    CHANNELS.DESKTOP_COMPLETE_TEXT,
    async (event, messages: TextCompletionMessage[]) => {
      requireRuntimeWindow(event)
      if (
        !Array.isArray(messages) ||
        !messages.length ||
        !messages.every(
          (message) =>
            message &&
            ['user', 'assistant', 'system'].includes(message.role) &&
            typeof message.content === 'string'
        )
      ) {
        throw new Error('大模型消息无效')
      }
      const config = readRuntimeConfig(resolveRuntimeDir()).LLM as LlmConfig
      const content = await completeText(config, messages, AbortSignal.timeout(30_000))
      if (!content) throw new Error('大模型返回空回复')
      return content
    }
  )
  registerHandle(CHANNELS.DESKTOP_SYNTHESIZE, async (event, text: unknown) => {
    requireRuntimeWindow(event)
    if (typeof text !== 'string') throw new Error('消息必须为文本')
    const assistant = AssistantService.getInstance().getCurrentAssistant()
    if (!assistant) return null
    try {
      return (await synthesizeSpeech(assistant, text)) ?? null
    } catch (error) {
      log.warn('[Genie-TTS]', (error as Error).message)
      return null
    }
  })
  registerHandle(CHANNELS.DESKTOP_VOICE_PRESETS, (event) => {
    requireRuntimeWindow(event)
    return listVoicePresets()
  })
  registerHandle(CHANNELS.DESKTOP_READ_DIARY, (event, query?: DiaryQuery) => {
    requireRuntimeWindow(event)
    const assistant = AssistantService.getInstance().getCurrentAssistant()
    if (!assistant) throw new Error('当前没有加载助手')
    return readAssistantDiary(
      resolveAssistantDataDir(),
      assistant.name,
      query,
      assistant.userState.love > diaryLoveThreshold
    )
  })
  registerHandle(CHANNELS.DESKTOP_SAVE_DIARY_NOTE, (event, note: DiaryNote) => {
    requireRuntimeWindow(event)
    const assistant = AssistantService.getInstance().getCurrentAssistant()
    if (!assistant) throw new Error('当前没有加载助手')
    return saveAssistantDiaryNote(resolveAssistantDataDir(), assistant.name, note)
  })
  registerHandle(CHANNELS.DESKTOP_WORLDBOOK, (event, action: unknown) => {
    requireRuntimeWindow(event)
    if (action !== 'status' && action !== 'rebuild') throw new Error('世界书操作无效')
    return localInference<WorldbookStatus>(
      resolveRuntimeDir(),
      { type: 'lore-maintenance', action },
      AbortSignal.timeout(action === 'rebuild' ? 120_000 : 30_000)
    )
  })

  registerHandle(CHANNELS.DESKTOP_VOICE_OPEN, (event) => {
    const { sender } = event
    requireRuntimeWindow(event)
    if (voices.has(sender)) return

    // Sherpa and onnxruntime-node ship different ORT versions. Windows resolves
    // their shared DLL name process-wide, so a Worker thread cannot isolate them.
    const voice = utilityProcess.fork(
      voiceProcessPath,
      [path.join(resolveBundledRuntimeDir(), 'data', 'models')],
      { serviceName: 'MoeChat Voice' }
    )
    function close(): void {
      if (!voices.delete(sender)) return
      sender.removeListener('destroyed', close)
      voice.kill()
    }

    voices.set(sender, { process: voice, close })
    sender.once('destroyed', close)
    voice.once('spawn', () => {
      if (voices.get(sender)?.process !== voice) voice.kill()
    })
    voice.on('message', (message) => {
      if (!sender.isDestroyed() && voices.get(sender)?.process === voice) {
        sender.send(CHANNELS.DESKTOP_VOICE_EVENT, message)
      }
    })
    voice.on('error', (type, location) => {
      log.error('[Voice]', type, location)
    })
    voice.once('exit', (code) => {
      if (voices.get(sender)?.process !== voice) return
      voices.delete(sender)
      sender.removeListener('destroyed', close)
      if (sender.isDestroyed()) return
      if (code !== 0) {
        sender.send(CHANNELS.DESKTOP_VOICE_EVENT, {
          type: 'error',
          message: '语音识别进程异常退出（' + code + '）'
        })
      }
      sender.send(CHANNELS.DESKTOP_VOICE_EVENT, { type: 'close' })
    })
  })

  registerOn(CHANNELS.DESKTOP_VOICE_SEND, ({ sender }, data: unknown) => {
    const voice = voices.get(sender)?.process
    if (!voice) return
    if (data instanceof Uint8Array && data.byteLength <= 16384 && data.byteLength % 2 === 0) {
      voice.postMessage(data)
      return
    }
    if (data === 'stop') {
      voice.postMessage(null)
      return
    }
    if (data === 'conversation') {
      voice.postMessage({ mode: data })
      return
    }
    if (data !== 'background') return
    const current = AssistantService.getInstance().getCurrentAssistant()
    const names = [current?.name, ...(current?.alias ?? '').split(/[,，]/)]
      .map((name) => name?.trim())
      .filter((name): name is string => Boolean(name))
    try {
      const { WakeWord } = readRuntimeConfig(resolveRuntimeDir())
      const settings = WakeWord as
        | { keywords_score?: unknown; keywords_threshold?: unknown }
        | undefined
      const score = settings?.keywords_score
      const threshold = settings?.keywords_threshold
      voice.postMessage({
        mode: data,
        names,
        score: typeof score === 'number' && Number.isFinite(score) && score > 0 ? score : 1,
        threshold:
          typeof threshold === 'number' && threshold > 0 && threshold <= 1 ? threshold : 0.25
      })
    } catch (error) {
      sender.send(CHANNELS.DESKTOP_VOICE_EVENT, {
        type: 'error',
        message: (error as Error).message
      })
    }
  })

  registerOn(CHANNELS.DESKTOP_VOICE_CLOSE, ({ sender }) => {
    voices.get(sender)?.close()
  })
}
