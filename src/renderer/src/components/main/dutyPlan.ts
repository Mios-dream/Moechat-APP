export interface DutySlot {
  start: number
  name: string
}
export const midnight = 24 * 60
export const planKey = 'moechat.duty.preview.v1'

export function formatMinute(minute: number): string {
  return [Math.floor(minute / 60), minute % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

export function readPlan(current: string): DutySlot[] {
  try {
    const saved: DutySlot[] = JSON.parse(localStorage.getItem(planKey) || '[]')
    if (
      Array.isArray(saved) &&
      saved.length &&
      saved.every(
        (item, i) =>
          typeof item?.name === 'string' &&
          Number.isInteger(item.start) &&
          item.start < midnight &&
          (i === 0 ? item.start === 0 : item.start > saved[i - 1].start)
      )
    )
      return saved
  } catch {
    // 无可用草稿时展示可编辑的示例。
  }
  return [
    { start: 0, name: '' },
    { start: 420, name: current },
    { start: 720, name: current },
    { start: 1080, name: current },
    { start: 1320, name: '' }
  ]
}
