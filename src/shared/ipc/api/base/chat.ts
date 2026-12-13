/**
 * @file chat.ts
 * @description 聊天服务相关的 IPC 接口定义
 */

import type { ChatMessage } from '@shared/types/chat'
import type { ChatCommand, ChatEvent } from '@shared/types/chatProtocol'
/** 聊天调用请求（IPC invoke，携带原始附件路径，非 base64） */
export interface ChatInvokeRequest {
  text: string
  attachments?: { name: string; path: string }[]
}

/** 主进程转发给助理窗口的调用请求 */
export interface InvokeRequestData {
  requestId: string
  text: string
  attachments?: { name: string; path: string }[]
}

/** 助理窗口返回给主进程的调用结果 */
export interface InvokeResultData {
  requestId: string
  success: boolean
  error?: string
}

/** ChatBox 窗口得到的调用结果 */
export interface ChatInvokeResult {
  success: boolean
}

export interface ChatApi {
  sendCommand: (command: ChatCommand) => Promise<void>
  onEvent: (callback: (event: ChatEvent) => void) => () => void
  // ─── 命令（renderer → main，单向 fire-and-forget） ───

  /** 取消当前聊天 */
  cancelMessage: (data?: { text: string }) => void
  /** 助理窗口返回聊天调用结果给主进程 */
  sendInvokeResult: (data: InvokeResultData) => void

  // ─── 请求-响应（renderer → main，双向 invoke） ───

  /** 发送聊天消息（ChatBox → Main → Assistant → 结果返回） */
  invokeChat: (msg: ChatInvokeRequest) => Promise<ChatInvokeResult>
  /** 获取聊天历史 */
  getHistory: () => Promise<ChatMessage[]>
  /** 清空聊天历史 */
  clearHistory: () => Promise<void>

  // ─── 事件监听（main → renderer，返回清理函数） ───

  /** 监听取消消息 */
  onCancelMessage: (callback: () => void) => () => void
  /** 监听清空历史 */
  onClearHistory: (callback: () => void) => () => void
  /** 监听聊天历史变更 */
  onHistoryChanged: (callback: () => void) => () => void
  /** 监听主进程转发到当前播放窗口的聊天调用请求 */
  onInvokeRequest: (callback: (data: InvokeRequestData) => void) => () => void
}
