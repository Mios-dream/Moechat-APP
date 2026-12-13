import { shell } from 'electron'
import { CHANNELS } from '@shared/ipc/channels'
import { registerHandle } from '../utils/registerIpcHandler'
import { KernelManager } from '../services/kernelManager'
import { resolveLogDir } from '../utils/pathResolve'

export default function setupKernelIPC(): void {
  const assets = KernelManager.getInstance()
  registerHandle(CHANNELS.KERNEL_GET_STATE, () => assets.getState())
  registerHandle(CHANNELS.KERNEL_BOOTSTRAP, () => assets.bootstrapKernel())
  registerHandle(CHANNELS.KERNEL_CHECK_ENVIRONMENT, async () => ({
    success: true,
    data: await assets.checkEnvironment()
  }))
  registerHandle(CHANNELS.KERNEL_OPEN_LOG_DIR, async () => {
    const error = await shell.openPath(resolveLogDir())
    return error ? { success: false, error } : { success: true }
  })
}
