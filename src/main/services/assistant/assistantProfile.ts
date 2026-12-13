import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { parse } from 'yaml'
import type { AssistantInfo } from '../../../shared/types/assistantTypes'

function readYaml(file: string): Record<string, unknown> | undefined {
  try {
    const data: unknown = parse(readFileSync(file, 'utf8'))
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('助手配置必须是 YAML 对象')
    }
    return data as Record<string, unknown>
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return
  }
}

export function readAssistantProfile(directory: string, name: string): AssistantInfo | undefined {
  const file = path.join(directory, 'info.yaml')
  const raw = readYaml(file)
  if (!raw) return
  if (raw.name !== name) throw new Error('助手名称与目录不一致')
  const profile = raw as unknown as Partial<AssistantInfo>
  const stats = statSync(file)
  const timestamp = Math.floor(stats.mtimeMs / 1000)
  return {
    alias: '',
    user: '阁下',
    avatar: '',
    birthday: '',
    height: '',
    weight: '',
    personality: '',
    description: '',
    mask: '',
    extraDescription: '',
    messageExamples: [],
    startWith: [],
    customPrompt: '',
    ...profile,
    name,
    emotionSetting: profile.emotionSetting ?? {},
    settings: {
      enableLongMemory: true,
      enableLongMemorySearchEnhance: true,
      enableCoreMemory: true,
      longMemoryThreshold: 0.8,
      enableLoreBooks: true,
      loreBooksThreshold: 0.8,
      loreBooksDepth: 3,
      enableEmotionSystem: true,
      enableEmotionPersist: true,
      contextLength: 40,
      ...profile.settings
    },
    gsvSetting: {
      textLang: 'zh',
      genieModelDir: '',
      refAudioPath: '',
      promptText: '',
      promptLang: 'zh',
      seed: 0,
      topK: 0,
      batchSize: 1,
      extra: {},
      extraRefAudio: {},
      ...profile.gsvSetting
    },
    userState: {
      firstMeetTime: Math.floor(stats.birthtimeMs / 1000) || timestamp,
      love: 0,
      assetsLastModified: 0,
      updatedAt: timestamp,
      ...readYaml(path.join(directory, 'user_state.yaml'))
    }
  }
}
