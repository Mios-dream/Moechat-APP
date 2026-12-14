import type { WorldbookStatus } from './worldbook'

export interface TextCompletionMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type RuntimeConfig = Record<string, unknown>
export type UpdateRuntimeConfigResult =
  | { success: true; config: RuntimeConfig }
  | { success: false; error: string }

export interface VoicePreset {
  name: string
  type: string
  description: string
  files: { genieModelDir?: string; refAudio: string }
  config: { textLang: string; promptText: string; promptLang: string }
}

export const diaryLoveThreshold = 30
export type DiaryKind = 'diary' | 'note'

export interface DiaryNote {
  assistant: string
  /** The local calendar date on which the interaction began, even if saved after midnight. */
  day: string
  content: string
}

export interface DiaryQuery {
  kind?: DiaryKind
  limit?: number
  offset?: number
  startDay?: string
  endDay?: string
}

export interface DiaryRecord {
  kind: DiaryKind
  day: string
  summary: string
  facts: string
  dayLastTimestamp: string
  dayLastTimestampSec: number
}

export interface DiaryPage {
  assistant: string
  limit: number
  offset: number
  startDay: string | null
  endDay: string | null
  count: number
  total: number
  data: DiaryRecord[]
}

export type DesktopVoiceMode = 'background' | 'conversation' | 'stop'

export type DesktopVoiceEvent =
  | { type: 'open' | 'close' }
  | { type: 'asr_result'; text: string; category?: 'wake' | 'casual' }
  | { type: 'error'; message: string }

export interface DesktopRuntimeApi {
  readConfig(): Promise<RuntimeConfig>
  updateConfig(changes: RuntimeConfig): Promise<UpdateRuntimeConfigResult>
  completeText(messages: TextCompletionMessage[]): Promise<string>
  synthesize(text: string): Promise<ArrayBuffer | null>
  listVoicePresets(): Promise<VoicePreset[]>
  readDiary(query?: DiaryQuery): Promise<DiaryPage>
  saveDiaryNote(note: DiaryNote): Promise<{ created: boolean }>
  inspectWorldbook(action: 'status' | 'rebuild'): Promise<WorldbookStatus>
  openVoice(): Promise<void>
  closeVoice(): void
  sendVoice(data: DesktopVoiceMode | Uint8Array): void
  onVoice(listener: (event: DesktopVoiceEvent) => void): () => void
}

declare global {
  interface Window {
    moechatRuntime: DesktopRuntimeApi
  }
}
