import { reactive } from 'vue'

export interface RoomDraft {
  text: string
  attachments: { name: string; path: string }[]
  note?: { day: string; prompt: string; lines: string[] }
}

// 只在本次主窗口生命周期内保留，切到设置修复模型后可以继续，不写入磁盘。
const drafts = new Map<string, RoomDraft>()
export function roomDraft(assistant: string): RoomDraft {
  let draft = drafts.get(assistant)
  if (!draft) {
    draft = reactive({ text: '', attachments: [] })
    drafts.set(assistant, draft)
  }
  return draft
}

export function nightPrompt(day: string): string {
  const prompts = [
    '今天有没有一个瞬间，让你想把时间按下暂停？',
    '如果能把今天的一件小事装进玻璃瓶，你想留下什么？',
    '今天辛苦啦。有什么心事，想放在这里再去睡吗？',
    '如果给明天的自己写一句话，你想写什么？',
    '今天有没有谁，给了你一点意外的温柔？',
    '睡前分我一个小愿望吧。明天，你最期待什么？',
    '把今天比作一种天气，你的心里是晴天，还是落了一场雨？'
  ]
  return prompts[new Date(day + 'T12:00:00').getDay()]
}
