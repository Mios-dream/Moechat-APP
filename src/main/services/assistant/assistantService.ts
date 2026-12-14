import fs from 'fs'
import path from 'path'
import { globalShortcut, screen } from 'electron'
import { getConfig, setConfig } from '@main/config/configManager'
import log from '@main/utils/logger'
import { stringify } from 'yaml'
import { readAssistantProfile } from './assistantProfile'
import { AssistantAssets, AssistantBaseInfo, AssistantInfo } from '@shared/types/assistantTypes'
import { createWindow, chatBoxWindowConfig, windowRegistry } from '@main/windows'
import { resolveAssistantDataDir } from '@/utils/pathResolve'
import { CHANNELS } from '@shared/ipc/channels'
import { AssistantAssetService } from './assistantAssetService'
import { AssistantImportService } from './assistantImportService'
import type { SwitchResult } from './assistantAssetService'

class AssistantService {
  private static instance: AssistantService
  private assistants: AssistantInfo[] = []
  private currentAssistant: AssistantInfo | null = null
  private readonly assets: AssistantAssetService
  private readonly importer: AssistantImportService

  private constructor() {
    // 注入核心能力，避免资源/导入服务与核心形成循环依赖
    this.assets = new AssistantAssetService({
      getAssistantsRootDir: () => this.getAssistantsRootDir(),
      resolveAssistantDir: (name, ensureExists) => this.resolveAssistantDir(name, ensureExists)
    })
    this.importer = new AssistantImportService({
      resolveAssistantDir: (name) => this.resolveAssistantDir(name, false),
      getAssistantInfo: (name) => this.getAssistantInfo(name),
      onImported: async (assistant) => {
        this.assistants.push(assistant)
        if (this.currentAssistant) this.broadcastDataUpdated()
        else await this.setCurrentAssistant(assistant.name)
      }
    })
  }

  /**
   * 获取 AssistantService 的单例实例。
   *
   * 使用懒加载模式，首次调用时创建实例，后续调用返回同一实例。
   * 确保整个应用中只有一个助手服务实例在运行。
   *
   * @returns AssistantService 单例实例
   */
  public static getInstance(): AssistantService {
    if (!AssistantService.instance) {
      AssistantService.instance = new AssistantService()
    }
    return AssistantService.instance
  }

  /**
   * 获取助手数据的根目录路径。
   *
   * 该目录位于应用数据目录下的 `assistants/` 子目录中，
   * 每个助手对应一个以助手名称命名的子目录。
   * 如果目录不存在会自动创建。
   *
   * @returns 助手根目录的绝对路径
   */
  private getAssistantsRootDir(): string {
    const assistantsRoot = resolveAssistantDataDir()
    if (!fs.existsSync(assistantsRoot)) {
      fs.mkdirSync(assistantsRoot, { recursive: true })
    }
    return assistantsRoot
  }

  /**
   * 获取助手目录路径，可选确保目录存在。
   *
   * @param assistantName - 助手名称，将经过安全校验
   * @param ensureExists - 是否确保目录存在（默认 true），设为 false 时仅返回路径不创建目录
   * @returns 校验后的助手目录绝对路径
   * @throws 当名称非法或路径越界时抛出 Error
   */
  private resolveAssistantDir(assistantName: string, ensureExists = true): string {
    const assistantsRoot = this.getAssistantsRootDir()
    if (
      !assistantName ||
      assistantName === '.' ||
      assistantName === '..' ||
      /[\\/:]/.test(assistantName)
    ) {
      throw new Error('助手名称无效')
    }
    const assistantDir = path.join(assistantsRoot, assistantName)
    if (ensureExists && !fs.existsSync(assistantDir)) {
      fs.mkdirSync(assistantDir, { recursive: true })
    }
    return assistantDir
  }

  /**
   * 注册聊天框快捷键。
   *
   * 注册全局快捷键用于打开/关闭聊天框窗口。如果已有快捷键注册，会先注销旧的再注册新的。
   * 注册成功后会将快捷键配置持久化到应用配置中。
   *
   * @param shortcut - 快捷键字符串，遵循 Electron accelerator 格式（如 "CommandOrControl+Shift+K"）
   * @returns 注册是否成功。失败通常是因为快捷键已被其他应用占用
   */
  public registerChatShortcut(shortcut: string): boolean {
    const currentShortcut = getConfig('chatShortcut')
    if (currentShortcut === shortcut && globalShortcut.isRegistered(shortcut)) return true
    // 新快捷键注册成功后才注销原快捷键。
    const success = globalShortcut.register(shortcut, () => {
      const primaryDisplay = screen.getPrimaryDisplay()
      const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize

      // 计算窗口尺寸和位置
      const windowWidth = Math.min(560, Math.floor(screenWidth / 2))
      const windowHeight = Math.min(420, Math.floor(screenHeight * 0.56))
      const x = Math.floor((screenWidth - windowWidth) / 2)
      // 距离底部抬升
      const targetY = screenHeight - windowHeight - 16

      createWindow(chatBoxWindowConfig, {
        overrides: {
          x: x,
          y: targetY,
          width: windowWidth,
          height: windowHeight
        },
        showImmediately: true
      })
    })
    if (success && currentShortcut !== shortcut) {
      if (currentShortcut) globalShortcut.unregister(currentShortcut)
      setConfig('chatShortcut', shortcut)
    }
    return success
  }

  public async loadAssistants(
    onProgress?: (assistantName: string, progress: number) => void
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const root = this.getAssistantsRootDir()
      const profiles: AssistantInfo[] = []
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.import-')) continue
        try {
          const profile = readAssistantProfile(path.join(root, entry.name), entry.name)
          if (profile) profiles.push(profile)
        } catch (error) {
          log.warn('无法读取助手 ' + entry.name, error)
        }
      }
      this.assistants = profiles
      this.currentAssistant =
        this.getAssistantInfo(getConfig('currentAssistant')) ??
        this.getAssistantInfo('澪') ??
        profiles[0] ??
        null
      setConfig('currentAssistant', this.currentAssistant?.name ?? '')
      this.broadcastDataUpdated()
      onProgress?.(this.currentAssistant?.name ?? '', 100)
      return { success: true }
    } catch (error) {
      return { success: false, error: (error as Error).message }
    }
  }

  public refreshAssistants(
    onProgress?: (assistantName: string, progress: number) => void
  ): Promise<{ success: boolean; error?: string }> {
    return this.loadAssistants(onProgress)
  }

  /**
   * 向所有窗口广播助手数据更新事件。
   *
   * 携带完整的助手列表与当前助手信息，渲染进程通过
   * 'assistant:data-updated' 事件同步最新数据。
   */
  private broadcastDataUpdated(): void {
    windowRegistry.broadcast(CHANNELS.ASSISTANT_DATA_UPDATED_EVENT, {
      assistants: [...this.assistants],
      currentAssistant: this.currentAssistant
    })
  }

  /**
   * 获取当前选中的助手信息（纯内存读取，永不触发网络）。
   *
   * 当前助手数据在加载与后台同步时更新，此处仅返回内存缓存。
   *
   * @returns 当前助手信息，未选中时返回 null
   */
  public getCurrentAssistant(): AssistantInfo | null {
    return this.currentAssistant
  }

  /** 在后台情感分析结束后同步日记权限，不用等下次重新读取配置。 */
  public updateLove(assistant: AssistantInfo, love: number): void {
    if (this.getAssistantInfo(assistant.name) !== assistant || assistant.userState.love === love) {
      return
    }
    assistant.userState.love = love
    this.broadcastDataUpdated()
  }

  /**
   * 获取所有助手信息（纯内存读取，永不触发网络）。
   *
   * 助手列表在加载与后台同步时更新，此处仅返回内存缓存。
   * 返回列表的副本，防止外部直接修改内部状态。
   *
   * @returns 助手信息数组
   */
  public getAssistants(): AssistantInfo[] {
    return [...this.assistants]
  }

  /**
   * 根据名称从内存缓存中查找助手信息。
   *
   * 该方法为内部使用的查找方法，仅在内存中的助手列表里搜索，
   * 不涉及磁盘或网络 IO。
   *
   * @param name - 要查找的助手名称（精确匹配）
   * @returns 匹配的助手信息，未找到时返回 null
   */
  private getAssistantInfo(name: string): AssistantInfo | null {
    return this.assistants.find((assistant) => assistant.name === name) || null
  }

  public async setCurrentAssistant(name: string): Promise<SwitchResult> {
    const assistant = this.getAssistantInfo(name)
    if (!assistant) return { success: false, error: '助手不存在' }

    setConfig('currentAssistant', name)
    this.currentAssistant = assistant
    await this.assets.loadAssistantAssets(name)
    if (this.currentAssistant?.name === name) {
      windowRegistry.broadcast(CHANNELS.ASSISTANT_SWITCHED_EVENT, this.currentAssistant)
      this.broadcastDataUpdated()
    }
    return { success: true, data: assistant }
  }

  public async updateAssistant(
    assistant: AssistantInfo,
    assetsChanged = true,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const directory = this.resolveAssistantDir(assistant.name, false)
      const existing = readAssistantProfile(directory, assistant.name)
      if (!existing) return { success: false, error: '助手不存在' }
      const profile: Partial<AssistantInfo> = { ...assistant }
      delete profile.userState
      const target = path.join(directory, 'info.yaml')
      const temporary = target + '.tmp'
      try {
        fs.writeFileSync(temporary, stringify(profile))
        fs.renameSync(temporary, target)
      } finally {
        fs.rmSync(temporary, { force: true })
      }
      const saved = readAssistantProfile(directory, assistant.name)!
      if (assetsChanged) this.assets.removeAssetCache(saved.name)
      const index = this.assistants.findIndex((item) => item.name === saved.name)
      if (index >= 0) this.assistants[index] = saved
      if (this.currentAssistant?.name === saved.name) this.currentAssistant = saved
      onProgress?.(100)
      this.broadcastDataUpdated()
      return { success: true }
    } catch (error) {
      return { success: false, error: (error as Error).message }
    }
  }

  public async addAssistant(
    assistant: AssistantInfo,
    onProgress?: (progress: number) => void
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const directory = this.resolveAssistantDir(assistant.name)
      const target = path.join(directory, 'info.yaml')
      if (fs.existsSync(target)) return { success: false, error: '助手已存在' }
      const profile: Partial<AssistantInfo> = { ...assistant }
      delete profile.userState
      fs.writeFileSync(target, stringify(profile), { flag: 'wx' })
      this.assistants.push(readAssistantProfile(directory, assistant.name)!)
      if (!this.currentAssistant) await this.setCurrentAssistant(assistant.name)
      onProgress?.(100)
      this.broadcastDataUpdated()
      return { success: true }
    } catch (error) {
      return { success: false, error: (error as Error).message }
    }
  }

  public async deleteAssistant(name: string): Promise<{ success: boolean; error?: string }> {
    try {
      if (name === '澪') return { success: false, error: '默认助手不可删除' }
      const directory = this.resolveAssistantDir(name, false)
      if (!fs.existsSync(path.join(directory, 'info.yaml'))) {
        return { success: false, error: '助手不存在' }
      }
      fs.rmSync(directory, { recursive: true })
      this.assistants = this.assistants.filter((assistant) => assistant.name !== name)
      this.assets.removeAssetCache(name)
      if (this.currentAssistant?.name === name) {
        const next =
          this.assistants.find((assistant) => assistant.name === '澪') ?? this.assistants[0]
        if (next) await this.setCurrentAssistant(next.name)
        else {
          this.currentAssistant = null
          setConfig('currentAssistant', '')
          windowRegistry.broadcast(CHANNELS.ASSISTANT_SWITCHED_EVENT, null)
        }
      }
      this.broadcastDataUpdated()
      return { success: true }
    } catch (error) {
      return { success: false, error: (error as Error).message }
    }
  }

  // ─── 资源管理委托（实现委托给 AssistantAssetService） ─────────────────────────

  /**
   * 从内存缓存中获取助手的资产配置（委托给资源服务）。
   *
   * @param assistantName - 要获取资产配置的助手名称
   * @returns 资产配置对象，缓存中不存在时返回 null
   */
  public getAssistantAssets(assistantName: string): AssistantAssets | null {
    return this.assets.getAssistantAssets(assistantName)
  }

  /**
   * 从本地磁盘加载助手的资产配置文件（委托给资源服务）。
   *
   * @param assistantName - 要加载资产配置的助手名称
   * @returns 成功返回 `{ success: true, data: AssistantAssets }`，失败返回错误信息
   */
  public loadAssistantAssets(
    assistantName: string
  ): Promise<{ success: true; data: AssistantAssets } | { success: false; error: string }> {
    return this.assets.loadAssistantAssets(assistantName)
  }

  /**
   * 保存助手资产配置到本地磁盘（委托给资源服务）。
   *
   * @param assets - 要保存的资产配置对象（必须包含 assistantName 字段）
   * @returns 成功返回 `{ success: true }`，失败返回错误信息
   */
  public saveAssistantAssets(
    assets: AssistantAssets
  ): Promise<{ success: true } | { success: false; error: string }> {
    return this.assets.saveAssistantAssets(assets)
  }

  /**
   * 保存助手通用资源文件到指定资产子目录（委托给资源服务）。
   *
   * @param fileData - 文件数据（Buffer 或 ArrayBuffer）
   * @param assistantName - 目标助手名称
   * @param subDir - assets 下的子目录路径（如 "voices"、"models"）
   * @param fileName - 文件名（含扩展名）
   * @param oldRelativePath - 旧文件的相对路径（用于替换时删除旧文件），可选
   * @returns 成功返回 `{ success: true, path: string }`，失败返回错误信息
   */
  public saveAssistantResourceFile(
    fileData: Buffer | ArrayBuffer,
    assistantName: string,
    subDir: 'images' | 'audio' | 'live2d' | 'models' | 'other',
    fileName: string,
    oldRelativePath?: string
  ): Promise<{ success: true; path: string } | { success: false; error: string }> {
    return this.assets.saveAssistantResourceFile(
      fileData,
      assistantName,
      subDir,
      fileName,
      oldRelativePath
    )
  }

  /**
   * 保存并解压 Live2D 模型文件到助手目录（委托给资源服务）。
   *
   * @param fileData - Live2D 模型的 zip 数据（Buffer 或 ArrayBuffer）
   * @param assistantName - 目标助手名称
   * @returns 成功返回 `{ success: true, path: string, mainJsonPath: string }`，失败返回错误信息
   */
  public saveAndExtractLive2D(
    fileData: Buffer | ArrayBuffer,
    assistantName: string
  ): Promise<{ success: boolean; path?: string; mainJsonPath?: string; error?: string }> {
    return this.assets.saveAndExtractLive2D(fileData, assistantName)
  }

  // ─── 导入委托（实现委托给 AssistantImportService） ───────────────────────────

  /**
   * 从 zip 角色压缩包导入助手（委托给导入服务）。
   *
   * @param zipPath - zip 压缩包的绝对路径
   * @returns 成功返回 `{ success: true, data: AssistantInfo }`，失败返回错误信息
   */
  public importAssistantFromZip(
    zipPath: string
  ): Promise<{ success: true; data: AssistantInfo } | { success: false; error: string }> {
    return this.importer.importAssistantFromZip(zipPath)
  }

  /**
   * 从图片文件中提取并解码隐藏的助手信息（角色卡导入，委托给导入服务）。
   *
   * @param imageData - 角色卡图片的原始数据
   * @returns 解码后的助手基础信息
   */
  public extractHiddenInfo(imageData: Buffer): AssistantBaseInfo {
    return this.importer.extractHiddenInfo(imageData)
  }
}

export { AssistantService }
