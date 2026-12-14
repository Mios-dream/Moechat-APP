import type { ComponentToolDefinition } from './widget'
import type { ToolCall } from './chat'

export interface MotionExtraData {
  duration: number
  fps: number
  curves: Record<string, number[]>
  expression?: string
}

export interface ChatResultExtras {
  audio?: ArrayBuffer
  voiceError?: string
  motion?: MotionExtraData
}

export interface ChatResultMessage {
  type: 'chat:result'
  role: 'assistant' | 'tool'
  content: string | null
  tool_calls?: ToolCall[]
  tool_call_id?: string
  extras?: ChatResultExtras
}

export interface ChatDoneMessage {
  type: 'chat:done'
  full_text: string
  elapsed_ms: number
  tool_calls_count: number
}

export interface ErrorMessage {
  type: 'error'
  data: string
  error_code: string | null
}

export type ToolSensitivity = 'safe' | 'normal' | 'sensitive' | 'dangerous'
export type ToolExecMode = 'sync' | 'async'

export interface ToolCallMessage {
  type: 'tool:call'
  call_id: string
  tool_name: string
  arguments: Record<string, unknown>
  timeout_ms: number
  sensitivity: ToolSensitivity
  mode: ToolExecMode
  confirm_message: string | null
}

export type ChatEvent =
  | ChatResultMessage
  | ChatDoneMessage
  | ErrorMessage
  | ToolCallMessage
  | { type: 'tool:cancel'; call_id: string; reason: string }

export interface FileAttachment {
  data: string
  name?: string
  type: 'image' | 'text'
}

export interface ChatSendMessage {
  type: 'chat:send'
  text: string
  files: FileAttachment[]
  is_sleep_mode: boolean
}

export interface InteractionSendMessage {
  type: 'interaction:send'
  event_type: string
  scene: string
  context: Record<string, unknown>
  generation_motion?: boolean
  include_history?: boolean
  history_limit?: number
}

export interface ToolDefinitionsMessage {
  type: 'tool:definitions'
  components: ComponentToolDefinition[]
}

export type ChatCommand =
  | ChatSendMessage
  | InteractionSendMessage
  | { type: 'chat:cancel' }
  | { type: 'tool:confirm'; call_id: string; confirmed: boolean; deny_reason: string }
  | {
      type: 'tool:result'
      call_id: string
      success: boolean
      result: string
      error?: string
      error_code?: string
    }
  | {
      type: 'tool:progress'
      call_id: string
      tool_name: string
      status: 'started' | 'executing' | 'finalizing'
      progress: number
      message: string
    }
  | ToolDefinitionsMessage
