import { KernelApi } from '@shared/ipc/api/base/kernel'
import { CHANNELS } from '@shared/ipc/channels'
import type { KernelUpdateState } from '@shared/types/kernel'
import { ipcRenderer } from 'electron'
import { ipc } from './ipc'

export const kernelApi: KernelApi = {
  getState: () => ipcRenderer.invoke(CHANNELS.KERNEL_GET_STATE),
  onStateUpdate: (callback: (state: KernelUpdateState) => void) =>
    ipc.on(CHANNELS.KERNEL_STATE_UPDATE_EVENT, callback),
  checkEnvironment: () => ipcRenderer.invoke(CHANNELS.KERNEL_CHECK_ENVIRONMENT),
  bootstrapKernel: () => ipcRenderer.invoke(CHANNELS.KERNEL_BOOTSTRAP),
  openLogDir: () => ipcRenderer.invoke(CHANNELS.KERNEL_OPEN_LOG_DIR)
}
