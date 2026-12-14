import { app, type WebContents } from 'electron'
import { getConfig } from '../config/configManager'
import { assistantWindowConfig, createWindow, windowRegistry } from '../windows'
import log from '../utils/logger'

let currentRoom: WebContents | null = null
let quitting = false
app.on('before-quit', () => {
  quitting = true
})

export function restoreDesktopPet(): void {
  if (
    quitting ||
    currentRoom ||
    !getConfig('assistantEnabled') ||
    windowRegistry.getWindowByType('assistant')
  )
    return
  void createWindow(assistantWindowConfig, { showImmediately: true }).catch((error) =>
    log.error('恢复桌宠失败', error)
  )
}

// 房间接管渲染和语音期间暂时让出桌面，不改用户的桌宠开关。
// 关闭到托盘时 Vue 没有机会 unmount，必须由窗口的销毁事件归还。
export function setRoomActive(sender: WebContents, active: boolean): void {
  if (sender !== windowRegistry.getWindowByType('main')?.webContents) return
  if (active) {
    if (currentRoom === sender) return
    currentRoom = sender
    sender.once('destroyed', leaveRoom)
    windowRegistry.getWindowByType('assistant')?.close()
  } else if (currentRoom === sender) {
    leaveRoom()
  }
}

function leaveRoom(): void {
  currentRoom?.removeListener('destroyed', leaveRoom)
  currentRoom = null
  restoreDesktopPet()
}
