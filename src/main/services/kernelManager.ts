import { app } from 'electron'
import { statSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { requiredRuntimeAssets } from '@shared/runtimeAssets'
import type { EnvironmentCheckResult, KernelUpdateState } from '@shared/types/kernel'
import { CHANNELS } from '@shared/ipc/channels'
import {
  resolveAssistantDataDir,
  resolveBundledRuntimeDir,
  resolveRuntimeDir
} from '../utils/pathResolve'
import { windowRegistry } from '../windows'

function isFile(file: string): boolean {
  return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false
}

class KernelManager {
  private static instance: KernelManager
  private preparingAssets?: Promise<{ success: boolean; error?: string }>

  private state: KernelUpdateState = {
    currentVersion: null,
    operationStatus: 'idle',
    progress: 0,
    statusText: '',
    error: null
  }

  static getInstance(): KernelManager {
    return (KernelManager.instance ??= new KernelManager())
  }

  private updateState(changes: Partial<KernelUpdateState>): void {
    this.state = { ...this.state, ...changes }
    windowRegistry.broadcast(CHANNELS.KERNEL_STATE_UPDATE_EVENT, this.state)
  }

  getState(): KernelUpdateState {
    return this.state
  }

  checkEnvironment(): EnvironmentCheckResult {
    const root = resolveBundledRuntimeDir()
    const items = requiredRuntimeAssets.map(([key, name, file]) => {
      const passed = isFile(path.join(root, file))
      return { key, name, passed, message: passed ? '就绪' : '缺少 ' + file }
    })
    return { items, allPassed: items.every((item) => item.passed) }
  }

  bootstrapKernel(): Promise<{ success: boolean; error?: string }> {
    return (this.preparingAssets ??= this.prepareAssets().finally(() => {
      this.preparingAssets = undefined
    }))
  }

  private async prepareAssets(): Promise<{ success: boolean; error?: string }> {
    try {
      const { allPassed } = this.checkEnvironment()
      if (!allPassed && app.isPackaged) throw new Error('安装目录中的本地模型文件不完整')

      await this.initializeAssistants()
      this.updateState({
        currentVersion: allPassed ? app.getVersion() : null,
        operationStatus: allPassed ? 'done' : 'idle',
        progress: allPassed ? 100 : 0,
        statusText: allPassed
          ? '应用资源已就绪'
          : '请在 resources/runtime/data/models 中准备模型文件',
        error: null
      })
      return { success: true }
    } catch (error) {
      const message = (error as Error).message
      this.updateState({
        operationStatus: 'error',
        statusText: '本地资源初始化失败',
        error: message
      })
      return { success: false, error: message }
    }
  }

  private async initializeAssistants(): Promise<void> {
    const source = path.join(resolveBundledRuntimeDir(), 'data', 'agents')
    const marker = path.join(resolveRuntimeDir(), '.bundled-assistants-initialized')
    if (isFile(marker)) return

    const entries = await readdir(source, { withFileTypes: true }).catch((error) => {
      if (error.code === 'ENOENT') return []
      throw error
    })
    const assistants = entries.filter(
      (entry) => entry.isDirectory() && isFile(path.join(source, entry.name, 'info.yaml'))
    )
    if (!assistants.length) return

    const target = resolveAssistantDataDir()
    await mkdir(target, { recursive: true })
    for (const { name } of assistants) {
      const destination = path.join(target, name)
      if (statSync(destination, { throwIfNoEntry: false })) continue
      const staging = await mkdtemp(path.join(target, '.import-bundled-'))
      try {
        await cp(path.join(source, name), staging, { recursive: true })
        await rename(staging, destination)
      } finally {
        await rm(staging, { recursive: true, force: true })
      }
    }
    await writeFile(marker, '')
  }
}

export { KernelManager }
