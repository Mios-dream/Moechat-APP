import { app } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'

/**
 * 获取渲染进程页面地址（开发 / 生产 统一）
 */
function getAppUrl(): string {
  const devUrl = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
  return devUrl || path.join(app.getAppPath(), 'out', 'renderer', 'index.html')
}

/**
 * 获取 preload.js 路径（兼容开发 / 打包）
 */
function getPreloadPath(preloadName: string): string {
  // return path.join(app.getAppPath(), 'preload', preloadName)
  return fileURLToPath(new URL(`../preload/${preloadName}.mjs`, import.meta.url))
}

/**
 * 是否是开发环境
 */
function isDevelopment(): boolean {
  if ((process.env.NODE_ENV || '').trim() === 'development') {
    return true
  } else {
    return false
  }
}

/**
 * 解析应用数据目录。
 *
 *优先使用 exe 同级目录下的 appData/，
 *   不可写时回退到 userData。
 */
function resolveAppDataDir(): string {
  if (app.isPackaged && process.platform === 'darwin')
    return path.join(app.getPath('userData'), 'appData')
  const applicationDir = app.isPackaged ? path.dirname(app.getPath('exe')) : app.getAppPath()
  const appDataDir = path.join(applicationDir, 'appData')

  try {
    fs.mkdirSync(appDataDir, { recursive: true })
    fs.accessSync(appDataDir, fs.constants.W_OK)
    return appDataDir
  } catch {
    return path.join(app.getPath('userData'), 'appData')
  }
}

/**
 * 解析日志目录。
 * 优先使用 exe 同级目录下的 log/，不可写时回退到 userData 下的 logs/
 */
function resolveLogDir(): string {
  const preferredLogDir = path.join(resolveAppDataDir(), 'logs')
  fs.mkdirSync(preferredLogDir, { recursive: true })
  return preferredLogDir
}

export function resolveRuntimeDir(): string {
  return path.join(resolveAppDataDir(), 'kernel', 'runtime')
}

export function resolveBundledRuntimeDir(): string {
  const resources = app.isPackaged
    ? process.resourcesPath
    : path.join(app.getAppPath(), 'resources')
  return path.join(resources, 'runtime')
}

export function resolveAssistantDataDir(): string {
  return path.join(resolveRuntimeDir(), 'data', 'agents')
}

export function resolveAppResourcePath(relativePath: string): string {
  const normalized = relativePath.replace(/^[/\\]+/, '').replaceAll('\\', '/')
  const assistant = normalized.startsWith('assistants/')
  const root = assistant ? resolveAssistantDataDir() : app.getPath('userData')
  const file = assistant ? normalized.slice('assistants/'.length) : normalized
  const target = path.resolve(root, file)
  if (!target.startsWith(root + path.sep)) throw new Error('应用资源路径无效')
  return target
}

export { getAppUrl, getPreloadPath, isDevelopment, resolveAppDataDir, resolveLogDir }
