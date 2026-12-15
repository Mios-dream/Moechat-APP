/**
 * 应用主题预设。
 *
 * 主题色同时是主题的唯一标识：主进程用它校验并迁移持久化配置，
 * 渲染进程用它解析当前主题并映射对应的背景图。
 * 新增主题只需在这里补充预设（并在渲染进程登记背景图）。
 */
export const THEME_PRESETS = [
  { id: 'pink', label: '樱粉', color: '#fb7299' },
  { id: 'blue', label: '晴空蓝', color: '#599beb' }
] as const

export type ThemeId = (typeof THEME_PRESETS)[number]['id']
export type ThemePreset = (typeof THEME_PRESETS)[number]

/** 未配置或配置值失效时回退的主题 */
export const DEFAULT_THEME: ThemePreset = THEME_PRESETS[0]

/** 按主题色解析主题预设，未知颜色回退到默认主题 */
export function resolveTheme(color: string | null | undefined): ThemePreset {
  const normalized = color?.trim().toLowerCase()
  return THEME_PRESETS.find((preset) => preset.color === normalized) ?? DEFAULT_THEME
}

/** 将任意持久化值规范为合法主题色 */
export function normalizeThemeColor(value: unknown): string {
  return typeof value === 'string' ? resolveTheme(value).color : DEFAULT_THEME.color
}
