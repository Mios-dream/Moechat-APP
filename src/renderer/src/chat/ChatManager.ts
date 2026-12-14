import { watch } from 'vue'
import { MessageTips } from '../services/MessageTips'
import { Live2DManager } from '../services/Live2dManager'
import { useConfigStore } from '../stores/useConfigStore'
import { normalizeNumber } from '@renderer/utils/MathUtils'
import type { ChatMessage, ChatHistoryApiResponse } from '@shared/types/chat'
import { normalizeContent } from './contentNormalizer'
import { ChatPlaybackController, getSpeechDurationMs } from './ChatPlaybackController'
import { ChatStreamProcessor } from './ChatStreamProcessor'
import { ToolSystem } from '@renderer/composables/useToolSystem'
import {
  registerAllWidgetTools,
  ALL_WIDGET_COMPONENT_DEFINITIONS
} from '@renderer/composables/widgetTools'
import type { ChatCommand, ChatEvent, FileAttachment } from '@shared/types/chatProtocol'

/** 自动交互事件请求载荷。 */
export interface InteractionEventPayload {
  /** 事件类型，例如 idle、mouse、time、festival 等。 */
  event_type: string
  /** 事件发生场景，供后端构造提示词上下文。 */
  scene: string
  /** 事件附加上下文，字段由具体事件处理器决定。 */
  context: Record<string, unknown>
  /** 是否要求后端生成 Live2D 动作帧。 */
  generation_motion: boolean
  /** 是否携带历史上下文。 */
  include_history?: boolean
  /** 后端读取历史上下文时的数量限制。 */
  history_limit?: number
  /** 是否保持睡眠闭眼状态，梦呓等场景下为 true，不触发眼皮微张。 */
  keepSleepEyes?: boolean
  /** 事件图标配置，用于在台词板末尾显示对应图标。 */
  icon?: {
    /** 本地图片路径，如 'icon_bell.png'。 */
    path: string
  }
}

/**
 * 聊天服务门面层
 *
 * 作为 chat 功能域入口，对外提供聊天、交互消息、TTS 播放和提示控制能力。
 */
class ChatManager {
  private static instance: ChatManager
  /** 台词/提示气泡控制器。 */
  private readonly messageTips: MessageTips
  /** 负责台词、音频、Live2D 口型和动作播放。 */
  private readonly playbackController: ChatPlaybackController
  /** 将聊天事件交给播放控制器。 */
  private readonly streamProcessor: ChatStreamProcessor
  /** Live2D 管理器实例，用于动作和口型播放。 */
  private readonly live2DManager: Live2DManager | null
  /** 客户端工具执行系统，管理工具注册表和调度执行。 */
  private readonly toolSystem: ToolSystem
  /** 对话中标志，防止自动交互事件在对话进行中重复触发。 */
  public isChatting: boolean = false
  /** 当前交互事件的图标配置，用于在台词板末尾显示对应图标。 */
  private currentInteractionIcon?: { path: string }
  /** 当前聊天请求的 resolve 函数，chat:done 时调用。 */
  private chatDoneResolve: ((value: boolean, reply?: string) => void) | null = null
  /** 当前聊天请求的 reject 函数，chat:error 或中断时调用。 */
  private chatDoneReject: ((reason: unknown) => void) | null = null
  /** 当前交互请求的 resolve 函数，chat:done 时调用。 */
  private interactionDoneResolve: ((value: string | null) => void) | null = null
  /** 当前交互请求的 reject 函数，chat:error 或中断时调用。 */
  private interactionDoneReject: ((reason: unknown) => void) | null = null
  /** 初始化播放和工具，监听主进程聊天事件。 */
  private constructor() {
    this.messageTips = new MessageTips()
    this.live2DManager = Live2DManager.getInstance()
    // 初始化聊天历史存储、播放控制器和流处理器
    this.playbackController = new ChatPlaybackController(this.live2DManager, (...args) => {
      this.messageTips.showMessage(...args)
    })
    // 流处理器的 enqueue 回调会将播放段推送给播放控制器，并附加当前交互图标（如果有）
    this.streamProcessor = new ChatStreamProcessor(
      (segment) => {
        if (this.currentInteractionIcon) {
          segment.icon = this.currentInteractionIcon
        }
        this.playbackController.enqueue(segment)
      },
      () => this.handleStreamComplete(),
      (errorData) => {
        console.error('[Chat]', errorData.error_code, errorData.data)
      }
    )

    this.toolSystem = new ToolSystem((command) => this.sendCommand(command))
    window.api.chat.onEvent((event) => this.handleChatEvent(event))

    // 整段回复播放完毕后自动隐藏台词板。
    // 若播放结束时有活跃的工具调用（耗时工具等待中），同步重置累积显示文本，
    // 避免工具返回后台词板重新显示时从头重复播放已展示过的旧文本。
    this.playbackController.onSpeechEnd(() => {
      this.messageTips.hideMessage()
    })

    this.registerClientTools()
    this.sendCommand({ type: 'tool:definitions', components: ALL_WIDGET_COMPONENT_DEFINITIONS })

    const configStore = useConfigStore()
    this.setVolume(normalizeNumber(configStore.config.volume))
    watch(
      () => configStore.config.volume,
      (newVolume) => {
        this.setVolume(normalizeNumber(newVolume))
      }
    )
  }

  /** 获取 ChatManager 单例实例。 */
  public static getInstance(): ChatManager {
    if (!ChatManager.instance) {
      ChatManager.instance = new ChatManager()
    }

    return ChatManager.instance
  }

  /** 初始化消息提示渲染回调。 */
  public initializeMessageTips(
    _element: HTMLElement,
    renderCallback: Parameters<MessageTips['setRenderCallback']>[0]
  ): () => void {
    this.messageTips.setRenderCallback(renderCallback)
    return () => this.messageTips.setRenderCallback(null)
  }

  /** 获取当前助手的聊天历史（从主进程）。 */
  public async getChatHistory(): Promise<ChatMessage[]> {
    return normalizeChatHistory(await window.api.chat.getHistory())
  }

  /** 清空聊天历史（本地 + 云端）。 */
  public async clearChatHistory(): Promise<void> {
    await window.api.chat.clearHistory()
  }

  public listenForChatBoxRequests(isSleepMode: () => boolean): () => void {
    const stopRequests = window.api.chat.onInvokeRequest(
      async ({ requestId, text, attachments }) => {
        try {
          const success = await this.chat(text, isSleepMode(), attachments)
          window.api.chat.sendInvokeResult({ requestId, success })
        } catch (error) {
          window.api.chat.sendInvokeResult({ requestId, success: false, error: String(error) })
        }
      }
    )
    const stopCancel = window.api.chat.onCancelMessage(() => this.interruptCurrentPlayback())
    const stopClear = window.api.chat.onClearHistory(() => this.interruptCurrentPlayback())
    return () => {
      stopRequests()
      stopCancel()
      stopClear()
    }
  }

  /** 获取当前是否处于语音/动作回复播放中。 */
  public getReplyStatus(): boolean {
    return this.playbackController.isReplying()
  }

  /** 注册语音播放开始回调。 */
  public onSpeechStart(callback: (message: string) => void): void {
    this.playbackController.onSpeechStart(callback)
  }

  /** 注册语音播放结束回调。 */
  public onSpeechEnd(callback: () => void): void {
    this.playbackController.onSpeechEnd(callback)
  }

  /** 获取当前台词板累积展示文本。 */
  public getCurrentDisplayText(): string {
    return this.playbackController.getCurrentDisplayText()
  }

  /**
   * 通过 IPC 发送用户聊天消息，并等待主进程完成对话。
   *
   * @param message - 用户输入的消息文本
   * @param isSleepMode - 是否为睡眠模式（受限回复）
   * @param attachments - 附件列表（文件名 + 本地路径）
   * @returns 发送成功返回 true，参数为空或 Live2D 不可用时返回 false
   */
  public async chat(
    message: string,
    isSleepMode: boolean = false,
    attachments?: { name: string; path: string }[],
    onReply?: (reply: string) => void
  ): Promise<boolean> {
    if ((!message || !message.trim()) && (!attachments || attachments.length === 0)) {
      return false
    }

    this.interruptCurrentPlayback()
    this.isChatting = true
    // 标记本轮为普通用户对话，写入历史的助手/工具消息携带该类别

    // 清理上一轮未 resolve/reject 的 Promise
    if (this.chatDoneResolve) {
      this.chatDoneResolve(false)
      this.chatDoneResolve = null
      this.chatDoneReject = null
    }

    // 图片扩展名列表，用于分类附件
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'ico']
    const getExt = (name: string): string => name.split('.').pop()?.toLowerCase() ?? ''

    // 读取附件文件，编码为 Base64，统一放入 files 数组用 type 区分
    const files: FileAttachment[] = []
    if (attachments && attachments.length > 0) {
      const results = await Promise.allSettled(
        attachments.map((att) => window.api.readFileBase64(att.path))
      )
      for (let i = 0; i < results.length; i++) {
        const result = results[i]
        if (result.status === 'rejected' || !result.value.success || !result.value.content) {
          console.warn(
            `[Chat] 读取附件失败: ${attachments[i].name}`,
            result.status === 'rejected' ? result.reason : result.value.error
          )
          continue
        }
        const ext = getExt(attachments[i].name)
        const isImage = imageExts.includes(ext)
        files.push({
          data: isImage
            ? `data:${result.value.mimeType || 'image/png'};base64,${result.value.content}`
            : result.value.content,
          name: attachments[i].name,
          type: isImage ? 'image' : 'text'
        })
      }
    }

    return new Promise<boolean>((resolve, reject) => {
      try {
        // 在 chat:done 时 resolve 当前 Promise，并清理回调引用
        this.chatDoneResolve = (value: boolean, reply?: string) => {
          if (value) onReply?.(reply || '')
          this.isChatting = false
          this.chatDoneResolve = null
          this.chatDoneReject = null
          resolve(value)
        }
        // 在 chat:error 或中断时 reject 当前 Promise，并清理回调引用
        this.chatDoneReject = (reason: unknown) => {
          this.isChatting = false
          this.chatDoneResolve = null
          this.chatDoneReject = null
          reject(reason)
        }

        this.sendCommand(
          {
            type: 'chat:send',
            text: message || `发送了 ${files.length} 个文件`,
            files,
            is_sleep_mode: isSleepMode
          },
          this.chatDoneReject
        )
      } catch (error) {
        this.isChatting = false
        this.chatDoneResolve = null
        this.chatDoneReject = null
        reject(error)
      }
    })
  }

  /**
   * 请求生成自动交互回复。
   *
   * 发送流程:
   *   1. 状态检查（Live2D、isChatting、isReplying）
   *   2. 中断当前播放并重置流处理器
   *   3. 向主进程发送 interaction:send 命令
   *   4. 返回 Promise，在 chat:done 时 resolve 完整回复文本，chat:error 时 reject
   *
   * @param payload - 交互事件载荷
   * @returns 完整回复文本或 null
   */
  public async interactionChat(payload: InteractionEventPayload): Promise<string | null> {
    if (this.live2DManager?.disabled) return null
    if (this.isChatting) return null
    if (this.playbackController.isReplying()) return null

    // 清除上一轮交互残留的台词板显示内容，防止文本堆积
    this.interruptCurrentPlayback()
    this.isChatting = true
    // 标记本轮为自动交互回复，写入历史的助手/工具消息携带该类别

    this.currentInteractionIcon = payload.icon

    // 清理上一轮未 resolve/reject 的 Promise
    if (this.interactionDoneResolve) {
      this.interactionDoneResolve(null)
      this.interactionDoneResolve = null
      this.interactionDoneReject = null
    }

    return new Promise<string | null>((resolve, reject) => {
      try {
        this.playbackController.setKeepSleepEyesClosed(payload.keepSleepEyes === true)

        this.interactionDoneResolve = (value: string | null) => {
          this.interactionDoneResolve = null
          this.interactionDoneReject = null
          this.isChatting = false
          this.currentInteractionIcon = undefined

          resolve(value)
        }
        this.interactionDoneReject = (reason: unknown) => {
          this.interactionDoneResolve = null
          this.interactionDoneReject = null
          this.isChatting = false
          this.currentInteractionIcon = undefined
          reject(reason)
        }

        this.sendCommand(
          {
            type: 'interaction:send',
            event_type: payload.event_type,
            scene: payload.scene,
            context: payload.context,
            generation_motion: payload.generation_motion,
            include_history: payload.include_history,
            history_limit: payload.history_limit
          },
          this.interactionDoneReject
        )
      } catch (error) {
        this.isChatting = false
        this.currentInteractionIcon = undefined
        this.interactionDoneResolve = null
        this.interactionDoneReject = null
        reject(error)
      }
    })
  }

  /** 合成并播放给定的助手台词。 */
  public async sendMessage(message: string): Promise<void> {
    if (this.live2DManager?.disabled) return
    this.interruptCurrentPlayback()
    try {
      const wav = await window.moechatRuntime.synthesize(message)

      if (wav) {
        this.playbackController.enqueue({
          message,
          audioBlob: new Blob([wav], { type: 'audio/wav' }),
          audioDurationMs: getSpeechDurationMs(wav),
          appendToDisplayText: true
        })
      } else {
        this.messageTips.showMessage(message)
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        console.error('发送消息失败:', error)
      }
    }
  }

  /**
   * 中断当前播放和请求。
   *
   * - 向主进程取消当前窗口的聊天请求
   * - 清理本地播放队列和台词板
   * - 拒绝当前 chat() / interactionChat() Promise
   */
  public interruptCurrentPlayback(): void {
    this.messageTips.hideMessage()
    this.playbackController.stopAudio()
    this.playbackController.resetDisplayText()
    this.currentInteractionIcon = undefined

    this.sendCommand({ type: 'chat:cancel' })

    // 拒绝当前聊天 Promise
    if (this.chatDoneReject) {
      this.chatDoneReject(new Error('用户中断'))
    }
    // 拒绝当前交互 Promise
    if (this.interactionDoneReject) {
      this.interactionDoneReject(new Error('用户中断'))
    }
  }

  /** 设置播放音量，范围会被限制在 0-1。 */
  public setVolume(volume: number): void {
    this.playbackController.setVolume(volume)
  }

  /** 获取当前播放音量。 */
  public getVolume(): number {
    return this.playbackController.getVolume()
  }

  private sendCommand(command: ChatCommand, onError?: (error: unknown) => void): void {
    void window.api.chat.sendCommand(command).catch((error) => {
      if (onError === this.chatDoneReject || onError === this.interactionDoneReject)
        onError?.(error)
      else console.warn('[Chat] IPC 命令失败:', command.type, error)
    })
  }

  private handleChatEvent(event: ChatEvent): void {
    if (!this.isChatting) return
    switch (event.type) {
      case 'chat:result':
        if (event.role === 'assistant' && (event.content !== null || event.extras)) {
          this.streamProcessor.feed(event)
        }
        break
      case 'chat:done':
        this.streamProcessor.feed(event)
        this.resolveChatDonePromise(event.full_text)
        break
      case 'error':
        this.streamProcessor.feed(event)
        this.chatDoneReject?.(new Error(event.data))
        this.interactionDoneReject?.(new Error(event.data))
        break
      case 'tool:call':
        void this.toolSystem.handleToolCall(event)
        break
      case 'tool:cancel':
        console.log('[ToolCancel]', event.call_id, event.reason)
        break
    }
  }

  /**
   * 注册所有客户端工具。
   *
   * 根据后端实际注册的工具列表，在此注册对应的客户端执行函数。
   * 工具通过 Electron IPC 或浏览器 API 完成本地操作后回传结果。
   */
  private registerClientTools(): void {
    // 注册所有小组件相关的客户端工具（天气 / 待办 / 便签 / 时钟 / 每日一句）
    registerAllWidgetTools(this.toolSystem)

    // 可按需在此继续注册非小组件类的客户端工具（如文件选择器、截屏等）
    // 示例: 打开文件选择器
    // this.toolSystem.register('file_selector', async (args) => { ... })
  }

  /**
   * resolve 当前聊天或交互请求的 Promise。
   *
   * chat:done 处理完毕后调用，通知 chat() 或 interactionChat() 等待者回复已完成。
   *
   * @param fullText - 本轮回复完整文本，interactionChat 需要它作为返回值
   */
  private resolveChatDonePromise(fullText: string): void {
    if (this.chatDoneResolve) {
      this.chatDoneResolve(true, fullText)
    }
    if (this.interactionDoneResolve) {
      this.interactionDoneResolve(fullText || null)
    }
  }

  /**
   * 流式回复完成回调（chat:done 时触发）。
   *
   * 历史保存已改为按句子实时写入（chat:result content 到达即保存），
   * 因此 done 仅作为聊天完成标记，不再在此拼接整轮文本保存。
   */
  private handleStreamComplete(): void {
    // 无操作：历史按句子保存，见 chat:result 处理逻辑
  }
}

/** 标准化后端聊天历史返回值，保留所有私有展示字段（kind 驱动）。 */
function normalizeChatHistory(rawMessages?: ChatHistoryApiResponse['data']): ChatMessage[] {
  if (!Array.isArray(rawMessages)) return []
  return rawMessages.map((item) => ({
    kind: item.kind,
    content: normalizeContent(item.content),
    ...(item.tool_calls ? { tool_calls: item.tool_calls } : {}),
    ...(item.tool_call_id ? { tool_call_id: item.tool_call_id } : {}),
    ...(item.timestamp ? { timestamp: item.timestamp } : {})
  }))
}

export { ChatManager }
export type { ChatMessage }
