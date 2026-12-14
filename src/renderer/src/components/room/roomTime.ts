export type Phase = 'day' | 'dusk' | 'night'
export type Lighting = 'auto' | Phase

export function roomPhase(date: Date, mode: Lighting): Phase {
  if (mode !== 'auto') return mode
  const hour = date.getHours()
  if (hour < 6 || hour >= 19) return 'night'
  return hour < 17 ? 'day' : 'dusk'
}

// 日记与内核都按本机自然日分组，不能使用 UTC 的 ISO 日期。
export function dayKey(date: Date): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-')
}

export function readLighting(): Lighting {
  const mode = localStorage.getItem('room.lighting')
  return mode === 'day' || mode === 'dusk' || mode === 'night' ? mode : 'auto'
}
