import { THEME_PRESETS, resolveTheme as resolveSharedTheme } from '@shared/theme'
import type { ThemeId } from '@shared/theme'
import pinkBackground from '../assets/images/app_background.png'
import blueBackground from '../assets/images/background/未来校园天台的宁静少.png'
import pinkMascot from '../assets/images/助手Q版.png'
import blueMascot from '../assets/images/安娜Q版.png'

export type ThemePreset = (typeof THEME_PRESETS)[number] & {
  /** 整幅主题背景图（铺满窗口，居中裁切） */
  background: string
  /** 助手 Q 版头像，随主题切换 */
  mascot: string
}

/** 主题到背景图的映射：切换主题色时背景随之切换 */
const THEME_BACKGROUNDS: Record<ThemeId, string> = {
  pink: pinkBackground,
  blue: blueBackground
}

/** 主题到助手 Q 版头像的映射 */
const THEME_MASCOTS: Record<ThemeId, string> = {
  pink: pinkMascot,
  blue: blueMascot
}

export const themePresets: readonly ThemePreset[] = THEME_PRESETS.map((preset) => ({
  ...preset,
  background: THEME_BACKGROUNDS[preset.id],
  mascot: THEME_MASCOTS[preset.id]
}))

const presetById = Object.fromEntries(themePresets.map((preset) => [preset.id, preset])) as Record<
  ThemeId,
  ThemePreset
>

/** 按配置中的主题色解析当前主题（含背景图），未知值回退默认主题 */
export function resolveTheme(color?: string | null): ThemePreset {
  return presetById[resolveSharedTheme(color).id]
}

/** 将当前主题写入文档的 CSS 变量（主题色 + 助手 Q 版头像） */
export function applyThemeToDocument(theme: ThemePreset): void {
  const root = document.documentElement
  root.style.setProperty('--theme-color', theme.color)
  root.style.setProperty('--theme-mascot', `url("${theme.mascot}")`)
}
