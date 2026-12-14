import { screen, app, BrowserWindow, systemPreferences } from 'electron'
import { setRoomActive } from '../services/roomPresence'
import { randomUUID } from 'crypto'
import { CHANNELS } from '@shared/ipc/channels'
import { registerHandle, registerOn } from '../utils/registerIpcHandler'
import {
  windowRegistry,
  createWindow,
  assistantWindowConfig,
  mainWindowConfig,
  chatBoxWindowConfig
} from '../windows'
import { TipsService } from '../services/tipsService'
import type { TipsMessagePayload } from '../services/tipsService'
import { chatHistoryStore } from '../services/chatHistoryStore'
import { chatSession } from '../services/chat/session'
import type { ChatCommand } from '@shared/types/chatProtocol'
import type { ChatInvokeResult } from '@shared/ipc/api/base/chat'

/** 待处理的聊天调用请求，requestId → 回调 */
const pendingChatInvokes = new Map<
  string,
  { resolve: (value: ChatInvokeResult) => void; reject: (reason: unknown) => void }
>()
import { checkAssistantWindowVisibility } from '../utils/windowVisibility'
import { startWindowDrag, stopWindowDrag } from '../utils/windowDrag'
import { uIOhook } from 'uiohook-napi'
import log from '@main/utils/logger'

/** 广播聊天历史变更通知到所有可接收 IPC 的窗口 */
function broadcastHistoryChanged(): void {
  windowRegistry.broadcast(CHANNELS.CHAT_HISTORY_CHANGED_EVENT)
}

let mouseTrackingInterval: NodeJS.Timeout | null = null
let isMousePressed = false // 追踪鼠标按下状态
let isUiohookStarted = false // 追踪 uiohook 是否已启动
// 用于追踪鼠标位置和活动状态
let lastMouseX: number | null = null
let lastMouseY: number | null = null
// 最后一次鼠标移动的时间戳
let lastMouseMoveAt = Date.now()
// 最后一次发送鼠标活动事件的时间戳，用于节流
let lastMouseActivityEmitAt = 0

// 清理鼠标追踪的辅助函数
function cleanupMouseTracking(): void {
  if (mouseTrackingInterval) {
    clearInterval(mouseTrackingInterval)
    mouseTrackingInterval = null
  }
}

// 初始化 uiohook 监听器
function initUiohook(): void {
  if (isUiohookStarted) return
  if (process.platform === 'darwin' && !systemPreferences.isTrustedAccessibilityClient(false))
    return

  try {
    uIOhook.start()
  } catch (error) {
    log.warn('[Assistant] 无法监听全局鼠标按键', error)
    return
  }

  // 监听鼠标按下事件
  uIOhook.on('mousedown', () => {
    isMousePressed = true
  })

  // 监听鼠标释放事件
  uIOhook.on('mouseup', () => {
    isMousePressed = false
  })
  isUiohookStarted = true

  app.on('will-quit', () => {
    if (isUiohookStarted) {
      uIOhook.stop()
      uIOhook.removeAllListeners()
      isUiohookStarted = false
      isMousePressed = false
    }
  })
}

function setupChatBoxIPC(): void {
  registerHandle(CHANNELS.CHAT_COMMAND, ({ sender }, command: ChatCommand) => {
    const type = windowRegistry.getWindowTypeByWebContentsId(sender.id)
    if (type !== 'main' && type !== 'assistant') throw new Error('窗口无权发起对话')
    chatSession.dispatch(command, sender)
  })
  // 切换聊天框窗口置顶状态
  registerHandle(CHANNELS.CHATBOX_TOGGLE_PIN, () => {
    const chatBoxWin = windowRegistry.getWindowByType('chatBox')
    if (chatBoxWin && !chatBoxWin.isDestroyed()) {
      const pinned = !chatBoxWin.isAlwaysOnTop()
      chatBoxWin.setAlwaysOnTop(pinned, 'screen-saver')
      return { success: true, pinned }
    }
    return { success: false }
  })

  // 获取聊天框窗口当前置顶状态
  registerHandle(CHANNELS.CHATBOX_GET_PIN_STATUS, () => {
    const chatBoxWin = windowRegistry.getWindowByType('chatBox')
    if (chatBoxWin && !chatBoxWin.isDestroyed()) {
      return { success: true, pinned: chatBoxWin.isAlwaysOnTop() }
    }
    return { success: false }
  })

  registerOn(CHANNELS.CHATBOX_CREATE, () => {
    createWindow(chatBoxWindowConfig, { showImmediately: true })
  })

  registerOn(CHANNELS.CHATBOX_CLOSE, () => {
    const chatBoxWin = windowRegistry.getWindowByType('chatBox')
    if (chatBoxWin) chatBoxWin.close()
  })

  registerOn(CHANNELS.CHATBOX_HIDE, () => {
    const chatBoxWin = windowRegistry.getWindowByType('chatBox')
    if (chatBoxWin) chatBoxWin.hide()
  })

  registerOn(CHANNELS.CHATBOX_SHOW, () => {
    const chatBoxWin = windowRegistry.getWindowByType('chatBox')
    if (chatBoxWin) chatBoxWin.show()
  })

  // ─── 聊天调用：ChatBoxView → Main(handle) → AssistantWindow/MainWindow → Main → 返回结果 ───
  registerHandle(
    CHANNELS.CHAT_INVOKE,
    async (_event, data: { text: string; attachments?: { name: string; path: string }[] }) => {
      // 优先转发到桌宠助手窗口
      const assistantWin = windowRegistry.getWindowByType('assistant')
      // 桌宠未开启时，降级到主窗口（助手空间）
      const targetWin = assistantWin ?? windowRegistry.getWindowByType('main')
      if (!targetWin) throw new Error('No available window to handle chat')

      const requestId = randomUUID()

      return new Promise<ChatInvokeResult>((resolve, reject) => {
        pendingChatInvokes.set(requestId, { resolve, reject })

        targetWin.webContents.send(CHANNELS.CHAT_INVOKE_REQUEST_EVENT, {
          requestId,
          text: data.text,
          attachments: data.attachments
        })

        setTimeout(() => {
          if (pendingChatInvokes.has(requestId)) {
            pendingChatInvokes.delete(requestId)
            reject(new Error('Chat invoke timeout'))
          }
        }, 120000)
      })
    }
  )

  // 接收助理窗口的聊天调用结果
  registerOn(CHANNELS.CHAT_INVOKE_RESULT, (_event, data) => {
    const pending = pendingChatInvokes.get(data.requestId)
    if (pending) {
      pendingChatInvokes.delete(data.requestId)
      if (data.error) {
        pending.reject(new Error(data.error))
      } else {
        pending.resolve({ success: data.success })
      }
    }
  })

  registerOn(CHANNELS.CANCEL_MESSAGE, () => {
    windowRegistry.broadcast(CHANNELS.CHATBOX_CANCEL_MESSAGE_EVENT)
  })

  // 获取聊天历史：直接从主进程存储返回
  registerHandle(CHANNELS.GET_HISTORY, async () => {
    const result = await chatHistoryStore.get()
    if (!result.success) throw new Error(result.error)
    return result.data
  })

  // 清空当前助手历史并停止回复
  registerHandle(CHANNELS.CLEAR_HISTORY, async () => {
    chatSession.cancelTurn()
    // 同步清空本地存储
    const result = await chatHistoryStore.clear()
    if (!result.success) throw new Error(result.error)
    broadcastHistoryChanged()
    windowRegistry.broadcast(CHANNELS.CHAT_HISTORY_CLEARED_EVENT)
    return []
  })
}

function setupAssistantIPC(): void {
  registerOn(CHANNELS.ASSISTANT_OPEN_MODEL_SETTINGS, () => {
    const win = windowRegistry.getWindowByType('main')
    if (!win) {
      void createWindow(
        { ...mainWindowConfig, route: '/tabs?tab=setting&section=model' },
        { showImmediately: true }
      )
      return
    }
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
    win.webContents.send(CHANNELS.ASSISTANT_MODEL_SETTINGS_EVENT)
  })
  registerOn(CHANNELS.ASSISTANT_ROOM, ({ sender }, active: boolean) =>
    setRoomActive(sender, active)
  )
  registerOn(CHANNELS.ASSISTANT_CREATE, () => {
    createWindow(assistantWindowConfig, { showImmediately: true })
  })

  registerOn(CHANNELS.ASSISTANT_CLOSE, () => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    if (assistantWin) assistantWin.close()
  })

  registerOn(CHANNELS.ASSISTANT_HIDE, () => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    if (assistantWin) assistantWin.hide()
  })

  registerOn(CHANNELS.ASSISTANT_SHOW, () => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    if (assistantWin) assistantWin.show()
  })

  registerHandle(CHANNELS.ASSISTANT_GET_SCREEN_SIZE, async () => {
    const primaryDisplay = screen.getPrimaryDisplay()
    return {
      width: primaryDisplay.workAreaSize.width,
      height: primaryDisplay.workAreaSize.height
    }
  })

  // 获取助手当前状态
  registerHandle(CHANNELS.ASSISTANT_GET_STATUS, async () => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    return !!assistantWin
  })

  registerOn(CHANNELS.ASSISTANT_START_DRAG, (event) => {
    try {
      // 通过事件发送者定位发起拖拽的窗口（兼容桌宠助手窗口与小组件窗口）
      const targetWin = BrowserWindow.fromWebContents(event.sender)
      if (!targetWin || targetWin.isDestroyed()) return
      startWindowDrag(targetWin)
    } catch (error) {
      log.error(error)
    }
  })

  // 结束手动拖拽（Linux 渲染进程在 mouseup 时通知主进程停止轮询）
  registerOn(CHANNELS.ASSISTANT_DRAG_END, () => {
    stopWindowDrag()
  })

  // 获取鼠标全局屏幕坐标（DIP），供渲染进程在穿透自检等无窗口鼠标事件的场景使用
  registerHandle(CHANNELS.ASSISTANT_GET_CURSOR_SCREEN_POINT, () => {
    return screen.getCursorScreenPoint()
  })

  // 开始鼠标轨迹监控 - 使用 uiohook 检测鼠标按下状态
  registerOn(CHANNELS.ASSISTANT_START_MOUSE_TRACKING, () => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    if (!assistantWin) return

    // 停止现有的监控(如果有的话)
    if (mouseTrackingInterval) {
      cleanupMouseTracking()
    }

    initUiohook()
    const initialPosition = screen.getCursorScreenPoint()
    lastMouseX = initialPosition.x
    lastMouseY = initialPosition.y
    lastMouseMoveAt = Date.now()
    lastMouseActivityEmitAt = 0

    // 每100ms检查鼠标状态
    mouseTrackingInterval = setInterval(() => {
      if (assistantWin.isDestroyed()) {
        cleanupMouseTracking()
      } else {
        const mousePos = screen.getCursorScreenPoint()
        const now = Date.now()
        const idleThresholdMs = 5 * 60 * 1000
        const moved = mousePos.x !== lastMouseX || mousePos.y !== lastMouseY

        if (moved) {
          const idleDurationMs = now - lastMouseMoveAt
          if (idleDurationMs >= idleThresholdMs) {
            windowRegistry.broadcast(CHANNELS.ASSISTANT_EVENT_MOUSE_RESUMED, {
              idleDurationMs,
              timestamp: now
            })
          }

          lastMouseMoveAt = now
          lastMouseX = mousePos.x
          lastMouseY = mousePos.y
        }

        if (now - lastMouseActivityEmitAt >= 1000) {
          const idleDurationMs = now - lastMouseMoveAt
          const payload = {
            idleDurationMs,
            isIdle: idleDurationMs >= idleThresholdMs,
            timestamp: now
          }

          windowRegistry.broadcast(CHANNELS.ASSISTANT_EVENT_MOUSE_ACTIVITY, payload)

          lastMouseActivityEmitAt = now
        }

        const windowBounds = assistantWin.getBounds()

        assistantWin.webContents.send(CHANNELS.ASSISTANT_MOUSE_POSITION_EVENT, {
          screenX: mousePos.x,
          screenY: mousePos.y,
          windowX: windowBounds.x,
          windowY: windowBounds.y,
          windowWidth: windowBounds.width,
          windowHeight: windowBounds.height,
          isMouseDown: isMousePressed // 使用 uiohook 追踪的状态
        })
      }
    }, 200)
  })

  // 停止鼠标轨迹监控
  registerOn(CHANNELS.ASSISTANT_STOP_MOUSE_TRACKING, () => {
    if (mouseTrackingInterval) {
      cleanupMouseTracking()
    }
  })

  registerOn(CHANNELS.ASSISTANT_SET_IGNORE_MOUSE, (_event, ignore) => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    assistantWin?.setIgnoreMouseEvents(ignore, { forward: true })
  })

  // Tips窗口相关IPC：窗口生命周期逻辑统一由 TipsService 管理
  const tipsService = TipsService.getInstance()

  registerOn(CHANNELS.TIPS_SHOW, (_event, data: TipsMessagePayload) => {
    tipsService.show(data)
  })

  registerOn(CHANNELS.TIPS_UPDATE, (_event, data: TipsMessagePayload) => {
    tipsService.update(data)
  })

  registerOn(CHANNELS.TIPS_HIDE, () => {
    tipsService.hide()
  })

  registerHandle(CHANNELS.ASSISTANT_CHECK_VISIBLE, async () => {
    const assistantWin = windowRegistry.getWindowByType('assistant')
    const result = await checkAssistantWindowVisibility(assistantWin)
    console.log('检查助手窗口可见性:', result)
    return result.visible
  })
}

function setupAssistantTogetherIPC(): void {
  setupAssistantIPC()
  setupChatBoxIPC()
}

export { setupAssistantTogetherIPC }
