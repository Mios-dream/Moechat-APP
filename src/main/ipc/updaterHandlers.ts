import { app, dialog, BrowserWindow } from 'electron'
import { CHANNELS } from '@shared/ipc/channels'
import { registerHandle } from '../utils/registerIpcHandler'
import { getAutoUpdater } from '../utils/appUpdater'
import { windowRegistry } from '../windows'
import log from '../utils/logger'

const autoUpdater = getAutoUpdater()

/**
 * 获取可安全接收 IPC 的焦点窗口。
 *
 * BrowserWindow.getFocusedWindow 可能返回无 preload 的小组件子窗口，
 * 直接向其中 webContents.send 会触发 Electron「ipcNative object was missing」报错。
 * 因此仅返回可广播的焦点窗口；焦点窗口不可用时回退到主窗口，仍不可用则返回 null。
 *
 * @returns 可安全发送更新状态的窗口，不存在时返回 null
 */
function getBroadcastableFocusedWindow(): BrowserWindow | null {
  const focused = BrowserWindow.getFocusedWindow()
  if (focused && windowRegistry.isWindowBroadcastable(focused)) {
    return focused
  }
  return windowRegistry.getWindowByType('main')
}

/**
 * 设置更新器IPC
 */
function setupUpdaterIPC(): void {
  // 获取当前版本
  registerHandle(CHANNELS.UPDATER_GET_CURRENT_VERSION, () => {
    return app.getVersion()
  })

  // 检测更新
  registerHandle(CHANNELS.UPDATER_CHECK_FOR_UPDATE, async () => {
    const win = getBroadcastableFocusedWindow()

    if (!win) return

    win.webContents.send(CHANNELS.UPDATER_UPDATE_STATUS_EVENT, '正在检查更新...')

    try {
      const result = await autoUpdater.checkForUpdates()

      if (!result) {
        win.webContents.send(CHANNELS.UPDATER_UPDATE_STATUS_EVENT, '更新程序不可用。')
        return { updateAvailable: false }
      }

      if (!result.updateInfo || !result.updateInfo.version) {
        win.webContents.send(CHANNELS.UPDATER_UPDATE_STATUS_EVENT, '当前已是最新版本。')
        return { updateAvailable: false }
      }

      const currentVersion = app.getVersion()
      const latestVersion = result.updateInfo.version

      if (latestVersion === currentVersion) {
        win.webContents.send(CHANNELS.UPDATER_UPDATE_STATUS_EVENT, '已是最新版本。')
        return { updateAvailable: false }
      }

      // 有新版本，显示提示
      win.webContents.send(
        CHANNELS.UPDATER_UPDATE_STATUS_EVENT,
        `发现新版本 v${latestVersion}，是否更新？`
      )
      return {
        updateAvailable: true,
        version: latestVersion,
        releaseNotes: result.updateInfo.releaseNotes
      }
    } catch (error) {
      const errorObj = error as Error
      win.webContents.send(
        CHANNELS.UPDATER_UPDATE_STATUS_EVENT,
        `检查更新失败,请到项目仓库查看更新或者使用代理重试。${errorObj.message}`
      )
      log.error(error)
      return { error: errorObj.message }
    }
  })

  // 确认更新
  registerHandle(CHANNELS.UPDATER_CONFIRM_UPDATE, async () => {
    const win = getBroadcastableFocusedWindow()

    if (!win) return

    win.webContents.send(CHANNELS.UPDATER_UPDATE_STATUS_EVENT, '正在下载更新...')

    autoUpdater.on('download-progress', (progress) => {
      win.webContents.send(CHANNELS.UPDATER_UPDATE_PROGRESS_EVENT, Math.round(progress.percent))
    })

    autoUpdater.on('update-downloaded', () => {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'question',
        buttons: ['立即安装', '稍后'],
        title: '更新完成',
        message: '新版本已下载完成，是否立即安装？'
      })

      if (choice === 0) {
        autoUpdater.quitAndInstall()
      } else {
        win.webContents.send(CHANNELS.UPDATER_UPDATE_STATUS_EVENT, '更新已下载，可稍后安装。')
      }
    })

    await autoUpdater.downloadUpdate()
  })
}

export default setupUpdaterIPC
