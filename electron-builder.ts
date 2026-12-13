/**
 * electron-builder 构建配置
 *
 * 直接将 resources/runtime 下的模型和助手资源加入安装目录。
 *
 * 平台支持：
 * - Windows：NSIS 安装器和配套的应用包。
 * - Linux  ：AppImage / deb 安装包。
 * - macOS  ：Apple Silicon DMG。
 *
 * 一键构建：
 *   scripts/build-all.ps1        # Windows 安装版
 *   scripts/build-all-linux.ps1  # Linux 安装版
 *
 * 配套 npm scripts：
 *   npm run build:win                # Windows：NSIS 安装包
 *   npm run build:linux              # Linux：AppImage / deb
 *
 * 说明：本文件为函数式配置，electron-builder 自动探测 electron-builder.ts
 * 并通过 jiti 运行时加载；electron-builder.yml 已废弃，避免双配置源造成维护漂移。
 *
 * 注意：Configuration 类型须从 app-builder-lib 导入，而不能从 electron-builder 导入——
 * tsconfig.node.json 设置了 baseUrl，会导致 'electron-builder' 被解析成本文件
 * （electron-builder.ts）从而遮蔽 node_modules 中的真实包；app-builder-lib 无此冲突。
 */

import { statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Configuration } from 'app-builder-lib'
import { requiredRuntimeAssets } from './src/shared/runtimeAssets'

/** 当前配置文件所在目录（即项目根目录） */
const projectRoot = dirname(fileURLToPath(import.meta.url))
const runtimeResources = join(projectRoot, 'resources', 'runtime')

/**
 * electron-builder 配置工厂（函数式导出，electron-builder 自动探测并调用）。
 * @returns 完整构建配置
 */
export default function electronBuilderConfig(): Configuration {
  // 当前构建所在平台：决定产物格式（win/linux 产物目标不同）。
  // 原生模块按平台安装，打包在目标平台执行。
  // 此处以构建机平台为准即可覆盖主流程（Windows 在 win 上构建、Linux 在 linux 上构建）。
  const isLinuxBuild = process.platform === 'linux'

  for (const [, , file] of requiredRuntimeAssets) {
    if (!statSync(join(runtimeResources, file), { throwIfNoEntry: false })?.isFile()) {
      throw new Error('缺少打包资源 resources/runtime/' + file)
    }
  }

  /** 公共配置 */
  const base: Configuration = {
    appId: 'com.moechat.app',
    productName: 'moechat',
    directories: {
      buildResources: 'build',
      output: 'dist'
    },
    files: [
      'out/**/*',
      'resources/icon/*.{ico,png}',
      '!**/node_modules/onnxruntime-node/bin/napi-v6/!(' + process.platform + ')/**',
      '!**/node_modules/onnxruntime-node/bin/**/{DirectML,dxcompiler,dxil}.dll',
      '!**/node_modules/@tesseract.js-data/*/4.0.0/**',
      '!**/node_modules/tesseract.js-core/tesseract-core{,-simd,-relaxedsimd}.{js,wasm,wasm.js}'
    ],
    asarUnpack: [
      'resources/**',
      '**/node_modules/sherpa-onnx-*/**',
      '**/node_modules/onnxruntime-node/bin/**',
      '**/node_modules/tesseract.js*/**'
    ],
    extraResources: [
      {
        from: runtimeResources,
        to: 'runtime',
        filter: ['data/models/**', 'data/resources/**', 'data/agents/**', 'data/motion.db']
      }
    ],
    win: {
      icon: 'build/icon/app.ico',
      executableName: 'moechat',
      publish: [
        // an object provider for github with additional options
        { provider: 'github', protocol: 'https' }
      ]
    },
    mac: {
      target: [{ target: 'dmg', arch: ['arm64'] }],
      entitlementsInherit: 'build/entitlements.mac.plist',
      extendInfo: [
        { NSCameraUsageDescription: "Application requests access to the device's camera." },
        { NSMicrophoneUsageDescription: "Application requests access to the device's microphone." },
        {
          NSDocumentsFolderUsageDescription:
            "Application requests access to the user's Documents folder."
        },
        {
          NSDownloadsFolderUsageDescription:
            "Application requests access to the user's Downloads folder."
        }
      ],
      notarize: false
    },
    dmg: {
      artifactName: '${name}-${version}.${ext}'
    },
    linux: {
      // 图标：linux 需要 png（build/icon/app.png），不能复用 win 的 ico
      icon: 'build/icon/app.png',
      target: ['AppImage', 'deb'],
      maintainer: 'electronjs.org',
      category: 'Utility',
      executableName: 'moechat',
      // Linux 产物名显式带 linux 标识，避免与 Windows 同名产物混淆
      artifactName: '${name}-${version}-linux.${ext}'
    },
    deb: { compression: 'gz' },
    npmRebuild: false,
    publish: {
      provider: 'generic',
      url: 'https://example.com/auto-updates'
    },
    electronDownload: {
      mirror: 'https://npmmirror.com/mirrors/electron/'
    }
  }

  return isLinuxBuild
    ? {
        // Linux：AppImage + deb 安装包
        ...base,
        linux: {
          ...base.linux,
          target: ['AppImage', 'deb']
        }
      }
    : {
        // Windows：NSIS 安装包
        ...base,
        win: { ...base.win, target: ['nsis-web'] },
        nsisWeb: {
          oneClick: false,
          allowToChangeInstallationDirectory: true,
          artifactName: '${name}-${version}-setup.${ext}',
          shortcutName: '${productName}',
          uninstallDisplayName: '${productName}',
          createDesktopShortcut: 'always',
          createStartMenuShortcut: true,
          installerIcon: 'build/icon/app.ico'
        }
      }
}
