import fs from 'fs'
import path from 'path'
import os from 'os'
import StreamZip from 'node-stream-zip'
import log from '@/utils/logger'
import type { AssistantAssets } from '@shared/types/assistantTypes'
import { detectZipNameEncoding, extractZipEntries } from '@/utils/zipUtils'

export type SwitchResult =
  | { success: true; data: import('@shared/types/assistantTypes').AssistantInfo }
  | { success: false; error: string }

export interface AssistantAssetContext {
  getAssistantsRootDir(): string
  resolveAssistantDir(name: string, ensureExists?: boolean): string
}

export class AssistantAssetService {
  private readonly assistantAssetsMap = new Map<string, AssistantAssets>()

  constructor(private readonly ctx: AssistantAssetContext) {}

  public async saveAssistantResourceFile(
    fileData: Buffer | ArrayBuffer,
    assistantName: string,
    subDir: 'images' | 'audio' | 'live2d' | 'models' | 'other',
    fileName: string,
    oldRelativePath?: string
  ): Promise<{ success: true; path: string } | { success: false; error: string }> {
    try {
      const assistantDir = this.ctx.resolveAssistantDir(assistantName)
      const targetDir = path.join(assistantDir, 'assets', subDir)
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true })
      }

      const targetPath = path.join(targetDir, fileName)
      const bufferData = Buffer.isBuffer(fileData) ? fileData : Buffer.from(fileData)
      fs.writeFileSync(targetPath, bufferData)

      const relativePath = path.posix.join(
        'assistants',
        assistantName,
        'assets',
        ...subDir.split('/').filter(Boolean),
        fileName
      )

      const oldPathClean = oldRelativePath
        ?.replace(/^app-resource:\/\//, '')
        .split('?')[0]
        .replace(/\\/g, '/')

      if (oldPathClean && oldPathClean !== relativePath) {
        const assistantAssetsPrefix = `assistants/${assistantName}/assets/`
        if (oldPathClean.startsWith(assistantAssetsPrefix) && !oldPathClean.includes('..')) {
          const oldAbsolutePath = path.join(
            this.ctx.getAssistantsRootDir(),
            oldPathClean.replace(/^assistants\//, '')
          )
          if (fs.existsSync(oldAbsolutePath) && fs.statSync(oldAbsolutePath).isFile()) {
            fs.unlinkSync(oldAbsolutePath)
          }
        }
      }

      return { success: true, path: relativePath }
    } catch (error) {
      log.error('保存助手资源文件失败:', error)
      return { success: false, error: (error as Error).message }
    }
  }

  /**
   * 从本地磁盘加载助手的资产配置文件。
   *
   * 读取 `{助手目录}/assets/assets.json` 文件并解析为 AssistantAssets 对象。
   * 加载成功后会自动缓存到内存中，后续可通过 getAssistantAssets 直接获取。
   *
   * @param assistantName - 要加载资产配置的助手名称
   * @returns 成功返回 `{ success: true, data: AssistantAssets }`，
   *          失败返回 `{ success: false, error: string }`（文件不存在或解析失败）
   */
  public async loadAssistantAssets(
    assistantName: string
  ): Promise<{ success: true; data: AssistantAssets } | { success: false; error: string }> {
    try {
      const assistantDir = this.ctx.resolveAssistantDir(assistantName)
      const assetsFilePath = path.join(assistantDir, 'assets', 'assets.json')

      if (fs.existsSync(assetsFilePath)) {
        const assetsData = fs.readFileSync(assetsFilePath, 'utf8')
        const assets = JSON.parse(assetsData)
        // 缓存到内存中
        this.assistantAssetsMap.set(assistantName, assets)
        return { success: true, data: assets }
      } else {
        return { success: false, error: '资产配置文件不存在' }
      }
    } catch (error) {
      log.error('获取助手资产配置失败:', (error as Error).stack)
      return { success: false, error: (error as Error).message }
    }
  }

  /**
   * 保存助手资产配置到本地磁盘。
   *
   * 将 AssistantAssets 对象序列化为 JSON 并保存到 `{助手目录}/assets/assets.json`。
   * 保存成功后会同步更新内存中的缓存。
   *
   * @param assets - 要保存的资产配置对象（必须包含 assistantName 字段）
   * @returns 成功返回 `{ success: true }`，失败返回 `{ success: false, error: string }`
   */
  public async saveAssistantAssets(
    assets: AssistantAssets
  ): Promise<{ success: true } | { success: false; error: string }> {
    try {
      const assistantDir = this.ctx.resolveAssistantDir(assets.assistantName)
      const assetsDir = path.join(assistantDir, 'assets')
      if (!fs.existsSync(assetsDir)) {
        fs.mkdirSync(assetsDir, { recursive: true })
      }
      const assetsFilePath = path.join(assetsDir, 'assets.json')
      fs.writeFileSync(assetsFilePath, JSON.stringify(assets, null, 2))

      // 更新内存缓存
      this.assistantAssetsMap.set(assets.assistantName, assets)

      return { success: true }
    } catch (error) {
      log.error('保存助手资产配置失败:', error)
      return { success: false, error: (error as Error).message }
    }
  }

  /**
   * 从内存缓存中获取助手的资产配置。
   *
   * 该方法仅查询内存缓存，不涉及磁盘 IO。
   * 如果缓存中不存在，需要先调用 loadAssistantAssets 从磁盘加载。
   *
   * @param assistantName - 要获取资产配置的助手名称
   * @returns 资产配置对象，缓存中不存在时返回 null
   */
  public getAssistantAssets(assistantName: string): AssistantAssets | null {
    return this.assistantAssetsMap.get(assistantName) || null
  }

  /**
   * 移除助手在资产配置缓存中的记录。
   *
   * 在删除助手时调用，避免内存缓存残留已删除助手的数据。
   *
   * @param assistantName - 要移除的助手名称
   */
  public removeAssetCache(assistantName: string): void {
    this.assistantAssetsMap.delete(assistantName)
  }

  /**
   * 保存并解压 Live2D 模型文件到助手目录。
   *
   * 处理流程：
   * 1. 清空旧的 live2d 目录（如果存在）
   * 2. 将 zip 数据写入临时文件
   * 3. 自动探测编码并解压到 `{助手目录}/assets/live2d/`
   * 4. 递归查找主模型文件（*.model3.json 或 *.model.json）
   * 5. 清理临时文件
   *
   * 如果未找到主模型文件，会自动删除空的 live2d 目录。
   *
   * @param fileData - Live2D 模型的 zip 数据（Buffer 或 ArrayBuffer）
   * @param assistantName - 目标助手名称
   * @returns 成功返回 `{ success: true, path: string, mainJsonPath: string }`，
   *   - path: live2d 目录的应用内相对路径
   *   - mainJsonPath: 主模型文件的应用内相对路径
   *          失败返回 `{ success: false, error: string }`
   */
  public async saveAndExtractLive2D(
    fileData: Buffer | ArrayBuffer,
    assistantName: string
  ): Promise<{ success: boolean; path?: string; mainJsonPath?: string; error?: string }> {
    try {
      const assistantDir = this.ctx.resolveAssistantDir(assistantName)
      const live2dDir = path.join(assistantDir, 'assets', 'live2d')

      // 确保目标目录存在
      if (!fs.existsSync(live2dDir)) {
        fs.mkdirSync(live2dDir, { recursive: true })
      }

      // 如果传入的是 ArrayBuffer，则转换为 Buffer
      const bufferData = Buffer.isBuffer(fileData) ? fileData : Buffer.from(fileData)

      // 如果目录已存在，先删除
      if (fs.existsSync(live2dDir)) {
        fs.rmSync(live2dDir, { recursive: true, force: true })
      }

      fs.mkdirSync(live2dDir, { recursive: true })

      // 将 Buffer 写入临时文件，使用 node-stream-zip 解压以正确处理中文文件名
      const tempZipPath = path.join(os.tmpdir(), `live2d_upload_${Date.now()}.zip`)
      try {
        fs.writeFileSync(tempZipPath, bufferData)

        // 先按 UTF-8 探测条目名，若出现替换字符则降级为 GBK：
        // Bandizip / Win11 新版自带压缩使用 UTF-8（但后者不置位 bit 11），旧版工具使用 GBK
        const nameEncoding = await detectZipNameEncoding(tempZipPath)
        const zip = new StreamZip.async({ file: tempZipPath, nameEncoding })
        try {
          await extractZipEntries(zip, Object.values(await zip.entries()), '', live2dDir)
        } finally {
          await zip.close()
        }
      } finally {
        // 清理临时文件
        if (fs.existsSync(tempZipPath)) {
          fs.unlinkSync(tempZipPath)
        }
      }

      // 查找主JSON文件
      let mainJsonPath = ''
      const files = fs.readdirSync(live2dDir, { recursive: true })
      for (const file of files) {
        const fileName = file.toString()
        if (fileName.endsWith('.model3.json') || fileName.endsWith('.model.json')) {
          mainJsonPath = path.join('assistants', assistantName, 'assets', 'live2d', fileName)
          break
        }
      }

      if (!mainJsonPath) {
        // 删除空目录
        fs.rmSync(live2dDir, { recursive: true, force: true })
        return { success: false, error: '未找到主JSON文件' }
      }

      return {
        success: true,
        path: `assistants/${assistantName}/assets/live2d`,
        mainJsonPath: mainJsonPath
      }
    } catch (error) {
      log.error('上传并解压Live2D模型失败:', error)
      return { success: false, error: (error as Error).message }
    }
  }
}
