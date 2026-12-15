import { computed, type ComputedRef } from 'vue'
import { storeToRefs } from 'pinia'
import { useConfigStore } from '../stores/useConfigStore'
import { resolveTheme } from '../theme/themes'
import type { ThemePreset } from '../theme/themes'

/** 读取当前主题（颜色、背景、助手 Q 版头像），随配置变化自动更新 */
export function useTheme(): { theme: ComputedRef<ThemePreset> } {
  const { config } = storeToRefs(useConfigStore())
  const theme = computed(() => resolveTheme(config.value.themeColor))
  return { theme }
}
