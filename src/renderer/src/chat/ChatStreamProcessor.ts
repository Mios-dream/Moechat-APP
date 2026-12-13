import type { ChatResultMessage, ChatDoneMessage, ErrorMessage } from '@shared/types/chatProtocol'
import {
  getSpeechDurationMs,
  type ChatPlaybackSegment,
  type Live2DMotionStep
} from './ChatPlaybackController'

/**
 * 将聊天 IPC 事件交给播放控制器。
 */
export class ChatStreamProcessor {
  /**
   * @param enqueue - 将同步完成的句子交给播放层
   * @param onComplete - 本轮回复完成回调，用于 ChatManager 保存最终回复历史
   * @param onError - 聊天错误回调
   */
  public constructor(
    private readonly enqueue: (segment: ChatPlaybackSegment) => void,
    private readonly onComplete: (finalText?: string) => void,
    private readonly onError?: (errorData: ErrorMessage) => void
  ) {}

  /**
   * 处理一条聊天事件。
   *
   * - chat:result: 根据 content / extras 直接创建播放段
   * - chat:done: 触发完成回调
   * - error: 触发错误回调
   */
  public feed(data: ChatResultMessage | ChatDoneMessage | ErrorMessage): void {
    switch (data.type) {
      case 'chat:result':
        this.handleChatResult(data)
        return

      case 'chat:done':
        this.onComplete(data.full_text)
        return

      case 'error':
        this.onError?.(data)
        return
    }
  }

  /** 将 chat:result 解析为 ChatPlaybackSegment 并入队播放。 */
  private handleChatResult(data: ChatResultMessage): void {
    // 无文本且无 extras 时跳过（理论上不会出现）
    if (data.content === null && !data.extras) return

    const segment: ChatPlaybackSegment = {
      message: data.content ?? '',
      // content 非空时追加到累积台词板文本；仅 extras 增量更新时不追加
      appendToDisplayText: data.content !== null
    }

    // 解析 extras.audio → audioBlob
    if (data.extras?.audio) {
      segment.audioBlob = new Blob([data.extras.audio], { type: 'audio/wav' })
      segment.audioDurationMs = getSpeechDurationMs(data.extras.audio)
    }

    // 解析 extras.motion → motionSequence
    if (data.extras?.motion) {
      const motion = data.extras.motion
      segment.motionSequence = [
        {
          durationMs: motion.duration,
          fps: motion.fps,
          curves: motion.curves,
          // Live2DMotionStep 使用数组表示表情
          expression: motion.expression ? [motion.expression] : undefined
        }
      ]
      segment.motionDurationMs = motion.duration
    }

    this.enqueue(segment)
  }
}

export type { Live2DMotionStep }
