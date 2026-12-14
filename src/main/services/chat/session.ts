import type { WebContents } from 'electron'
import { randomUUID } from 'node:crypto'
import { CHANNELS } from '@shared/ipc/channels'
import type {
  ChatEvent,
  ChatCommand,
  ToolDefinitionsMessage,
  MotionExtraData
} from '@shared/types/chatProtocol'
import type { ToolCall } from '@shared/types/chat'
import log from '../../utils/logger'
import { windowRegistry } from '../../windows'
import { readAssistantExpressions } from '../assistant/assistantExpressions'
import { AssistantService } from '../assistant/assistantService'
import { chatHistoryStore } from '../chatHistoryStore'
import { readRuntimeConfig } from '../../config/runtimeConfig'
import { resolveAssistantDataDir, resolveRuntimeDir } from '../../utils/pathResolve'
import { runChatTurn, type ChatTool, type TurnInput } from './chatTurn'
import { completeText, type LlmConfig } from './llmClient'
import { synthesizeSpeech } from './speechService'
import { EmotionService } from './emotionService'
import { recognizeImage } from './ocrService'
import { localInference } from './localInference'
import { archiveChat, chatContext, executeMemoryTool } from './chatContext'

class ChatSession {
  private readonly definitions = new WeakMap<WebContents, ToolDefinitionsMessage>()
  private active?: { controller: AbortController; sender: WebContents }
  private archive = Promise.resolve()
  private emotion?: EmotionService
  private readonly pending = new Map<string, (result: string) => void>()

  dispatch(message: ChatCommand, sender: WebContents): void {
    switch (message.type) {
      case 'tool:definitions':
        this.definitions.set(sender, message)
        break
      case 'interaction:send':
        if (this.active) throw new Error('已有对话正在进行')
        void this.startTurn(message, sender)
        break
      case 'chat:send':
        this.cancelTurn(sender)
        void this.startTurn(message, sender)
        break
      case 'chat:cancel':
        if (this.active?.sender === sender) this.cancelTurn(sender)
        break
      case 'tool:confirm':
        if (this.active?.sender === sender && !message.confirmed)
          this.pending.get(message.call_id)?.(message.deny_reason || '用户取消')
        break
      case 'tool:result':
        if (this.active?.sender !== sender) break
        this.pending.get(message.call_id)?.(
          message.success ? message.result : message.error || message.result
        )
        break
    }
  }

  cancelTurn(sender?: WebContents): void {
    const turn = this.active
    if (!turn || turn.controller.signal.aborted) return
    turn.controller.abort()
    if (turn.sender !== sender && !turn.sender.isDestroyed()) {
      turn.sender.send(CHANNELS.CHAT_EVENT, {
        type: 'error',
        error_code: 'CHAT_CANCELLED',
        data: '聊天已取消'
      } satisfies ChatEvent)
    }
  }

  private async startTurn(input: TurnInput, sender: WebContents): Promise<void> {
    const assistants = AssistantService.getInstance()
    const assistant = assistants.getCurrentAssistant()
    const emit = (event: ChatEvent): void => {
      if (!sender.isDestroyed()) sender.send(CHANNELS.CHAT_EVENT, event)
    }
    if (!assistant)
      return emit({ type: 'error', error_code: 'NO_ASSISTANT', data: '当前没有加载助手' })

    const controller = new AbortController()
    const turnId = randomUUID()
    this.active = { controller, sender }
    const abort = (): void => controller.abort()
    sender.once('destroyed', abort)
    const signal = controller.signal
    try {
      const root = resolveRuntimeDir()
      const cfg = readRuntimeConfig(root)
      const policy = cfg.Tools as { enabled?: boolean; max_rounds?: number }
      const maxRounds =
        policy?.enabled === false ? 0 : Math.max(0, Math.trunc(policy?.max_rounds ?? 5))
      const history = await chatHistoryStore.get(assistant.name)
      if (!history.success) throw new Error(history.error)
      let recent = history.data
        .filter((item) => ['user', 'chat', 'interaction'].includes(item.kind))
        .slice(-15)

      const emotion = (this.emotion ??= new EmotionService(resolveAssistantDataDir()))
      const definitions = this.definitions.get(sender)
      const { enableLongMemory, enableEmotionSystem } = assistant.settings
      const modelPath = assistants.getAssistantAssets(assistant.name)?.live2d?.modelPath
      const expressions = [...readAssistantExpressions(modelPath).keys()]
      const transcript = history.data.slice()
      const llm = cfg.LLM as LlmConfig
      const summarize =
        input.type === 'chat:send' ||
        (input.include_history !== false && input.history_limit === undefined)
      const summary =
        summarize &&
        (await chatHistoryStore
          .summarize(
            assistant.name,
            transcript,
            assistant.settings.contextLength,
            (text) =>
              completeText(
                llm,
                [
                  {
                    role: 'system',
                    content:
                      '将对话与已有摘要压缩为 200 字以内，保留关键事件、情感变化与角色称呼，只输出摘要。'
                  },
                  { role: 'user', content: text }
                ],
                AbortSignal.any([signal, AbortSignal.timeout(20_000)])
              ),
            signal
          )
          .catch((error) => {
            signal.throwIfAborted()
            log.warn('[Chat] 摘要失败', (error as Error).message)
            return chatHistoryStore.getSummary(assistant.name)
          }))
      await runChatTurn(
        input,
        assistant,
        cfg.ChatLLM as LlmConfig,
        transcript,
        definitions,
        expressions,
        maxRounds,
        summary || undefined,
        {
          context: (text, signal) => chatContext(root, assistant, text, signal),
          emotion: () => emotion.prompt(assistant),
          ocr: async (image, signal) => {
            try {
              return await recognizeImage(image, signal)
            } catch (error) {
              signal.throwIfAborted()
              log.warn('[OCR]', (error as Error).message)
              return '[图片 OCR 失败]'
            }
          },
          save: async (message) => {
            signal.throwIfAborted()
            const result = await chatHistoryStore.push(assistant.name, {
              ...message,
              timestamp: new Date().toISOString()
            })
            if (!result.success) throw new Error(result.error)
            if (
              message.kind === 'user' ||
              message.kind === 'chat' ||
              message.kind === 'interaction'
            ) {
              recent = [...recent, message].slice(-15)
            }
            windowRegistry.broadcast(CHANNELS.CHAT_HISTORY_CHANGED_EVENT)
          },
          emit: (event) => {
            emit(event)
            if (event.type !== 'chat:done' || input.type !== 'chat:send') return
            if (!enableLongMemory && !enableEmotionSystem) return
            const snapshot = recent
            const date = Date.now()
            this.archive = this.archive.then(async () => {
              const jobs: Promise<void>[] = []
              if (enableLongMemory)
                jobs.push(
                  archiveChat(
                    root,
                    assistant,
                    cfg.LLM as LlmConfig,
                    input.text,
                    event.full_text,
                    date
                  )
                )
              if (enableEmotionSystem) {
                jobs.push(
                  emotion.update(assistant, cfg.LLM as LlmConfig, snapshot).then((love) => {
                    if (love !== undefined) assistants.updateLove(assistant, love)
                  })
                )
              }
              for (const result of await Promise.allSettled(jobs)) {
                if (result.status === 'rejected') log.warn('[Chat] 归档失败', result.reason)
              }
            })
          },
          tool: (tool, spec, signal) =>
            spec.domain === 'server'
              ? executeMemoryTool(root, assistant, tool, signal)
              : this.executeClientTool(tool, spec, emit, signal),
          extras: async (reply, signal) => {
            const voice = assistant.gsvSetting.textLang === 'zh' ? reply.text : reply.tts_text
            const fetchAudio = voice ? synthesizeSpeech(assistant, voice, signal) : undefined
            const expression = reply.actions?.expression
            const motions = reply.actions?.motions
            const fetchMotion =
              modelPath && (input.type === 'chat:send' || input.generation_motion !== false)
                ? localInference<MotionExtraData>(
                    root,
                    {
                      type: 'motion',
                      input: {
                        text: reply.text,
                        turnId,
                        motions: Array.isArray(motions) ? motions : undefined,
                        expression:
                          expression && expressions.includes(expression) ? expression : undefined
                      }
                    },
                    signal
                  )
                : undefined
            const [audio, motion] = await Promise.allSettled([fetchAudio, fetchMotion])
            if (audio.status === 'rejected') log.warn('[Chat] 语音合成失败', audio.reason.message)
            if (motion.status === 'rejected') log.warn('[Chat] 动作生成失败', motion.reason.message)
            return {
              voiceError:
                audio.status === 'rejected'
                  ? String(audio.reason?.message ?? audio.reason)
                  : undefined,
              audio: audio.status === 'fulfilled' ? audio.value : undefined,
              motion: motion.status === 'fulfilled' ? (motion.value ?? undefined) : undefined
            }
          }
        },
        signal
      )
    } catch (error) {
      if (!signal.aborted)
        emit({ type: 'error', error_code: 'CHAT_RUNTIME', data: (error as Error).message })
    } finally {
      sender.removeListener('destroyed', abort)
      if (this.active?.controller === controller) this.active = undefined
    }
  }

  private executeClientTool(
    call: ToolCall,
    spec: ChatTool,
    emit: (event: ChatEvent) => void,
    signal: AbortSignal
  ): Promise<string> {
    const values: unknown = JSON.parse(call.function.arguments || '{}')
    if (!values || typeof values !== 'object' || Array.isArray(values))
      throw new Error('工具参数必须是对象')
    return new Promise((resolve, reject) => {
      signal.throwIfAborted()
      const id = call.id
      const finish = (result: string): void => {
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        this.pending.delete(id)
        resolve(result)
      }
      const cancel = (): void => {
        emit({ type: 'tool:cancel', call_id: id, reason: '聊天已取消' })
        finish('工具调用已取消')
      }
      const timeout = Math.max(1_000, spec.timeout * 1_000)
      const timer = setTimeout(() => {
        emit({ type: 'tool:cancel', call_id: id, reason: '工具执行超时' })
        finish('工具执行超时')
      }, timeout)
      if (this.pending.has(id)) {
        clearTimeout(timer)
        reject(new Error('重复的工具调用 ID'))
        return
      }
      this.pending.set(id, finish)
      signal.addEventListener('abort', cancel, { once: true })
      emit({
        type: 'tool:call',
        call_id: id,
        tool_name: call.function.name,
        arguments: values as Record<string, unknown>,
        timeout_ms: timeout,
        sensitivity: spec.sensitivity,
        mode: spec.mode,
        confirm_message: null
      })
    })
  }
}

export const chatSession = new ChatSession()
