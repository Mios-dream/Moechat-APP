import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parse, stringify } from 'yaml'
import type { AssistantInfo, UserStateInfo } from '@shared/types/assistantTypes'
import type { ChatMessage } from '@shared/types/chat'
import { completeText, type LlmConfig } from './llmClient'

const feelings = new Map([
  ['joy', '开心'],
  ['sadness', '难过'],
  ['anger', '生气'],
  ['fear', '害怕'],
  ['gratitude', '感激'],
  ['hurt', '委屈']
])
type Emotion = { label: string; reason: string; intensity: number; expiresAt: number }
type Relationship = UserStateInfo & { trust?: number; bond?: number; emotions?: Emotion[] }

const stages = [
  [80, '挚爱', '你很珍惜与{user}共度的每一刻'],
  [50, '亲密', '你愿意在{user}面前展现真实的自己'],
  [25, '亲近', '你和{user}相处时越来越轻松自在'],
  [0, '认识', '你和{user}逐渐熟悉，开始期待与你的交流'],
  [-30, '陌生', '你和{user}仍在熟悉彼此，相处时有些拘谨'],
  [-50, '疏远', '你对{user}还很陌生，心里保持着明显的距离感']
] as const

function clamp(number: unknown, min: number, max: number): number {
  return typeof number === 'number' && Number.isFinite(number)
    ? Math.max(min, Math.min(max, number))
    : 0
}

export class EmotionService {
  private readonly sessions = new Map<string, Relationship>()

  constructor(private readonly directory: string) {}

  private filename(name: string): string {
    return path.join(this.directory, name, 'user_state.yaml')
  }

  private async read(assistant: AssistantInfo): Promise<Relationship> {
    if (!assistant.settings.enableEmotionPersist) {
      return this.sessions.get(assistant.name) ?? assistant.userState
    }
    this.sessions.delete(assistant.name)
    try {
      const saved = parse(await readFile(this.filename(assistant.name), 'utf8'))
      return { ...assistant.userState, ...saved }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      return assistant.userState
    }
  }

  private format(assistant: AssistantInfo, state: Relationship): string {
    const [, name, description] = stages.find(([minimum]) => state.love >= minimum) ?? stages[5]
    const trust = state.trust ?? 50
    const trustPrompt =
      trust >= 30
        ? '你发自内心地信任对方，在对方面前你感到安全。'
        : trust >= 0
          ? '你还在观察对方，信任正在建立。'
          : '你曾对对方感到不安，相处时仍有所防备。'
    const days = Math.max(1, Math.floor((Date.now() / 1000 - state.firstMeetTime) / 86400))
    const feelings = (state.emotions ?? [])
      .filter((event) => event.expiresAt > Date.now())
      .sort((a, b) => b.intensity - a.intensity)
      .slice(0, 3)
      .map((event) => event.label + '——' + event.reason)
    return [
      `<关系状态>你和${assistant.user}目前的关系是「${name}」。`,
      description.replace('{user}', assistant.user) + '。',
      trustPrompt,
      `你们已相识 ${days} 天，共有 ${state.bond ?? 0} 次有意义的互动。</关系状态>`,
      feelings.length ? '你此刻的心情：\n' + feelings.join('\n') : ''
    ]
      .filter(Boolean)
      .join('\n')
  }

  async prompt(assistant: AssistantInfo): Promise<string> {
    if (!assistant.settings.enableEmotionSystem) return ''
    return this.format(assistant, await this.read(assistant))
  }

  async update(
    assistant: AssistantInfo,
    config: LlmConfig,
    recent: readonly ChatMessage[]
  ): Promise<number | undefined> {
    if (!assistant.settings.enableEmotionSystem) return
    const state = await this.read(assistant)
    const reply = await completeText(
      config,
      [
        {
          role: 'system',
          content: `分析最近一轮对话对${assistant.name}与${assistant.user}之间关系的影响。
性格：${assistant.personality}
角色描述：${[assistant.description, assistant.extraDescription, assistant.customPrompt].filter(Boolean).join('\n')}
只返回 JSON。love_change 和 trust_change 为 -3 到 3 的整数，bond_increment 为 0 到 2 的整数。emotional_impact 含 emotion（joy、sadness、anger、fear、gratitude、hurt 或 neutral）、intensity（0 到 1）和 reason。只根据内容判断，无需根据互动频率奖惩。`
        },
        ...recent.slice(-10).map(({ kind, content }) => ({
          role: kind === 'user' ? 'user' : 'assistant',
          content:
            typeof content === 'string'
              ? content
              : (content ?? [])
                  .map((part) => (part.type === 'text' ? part.text : '[图片]'))
                  .join('\n')
        })),
        {
          role: 'user',
          content: `${this.format(assistant, state)}\n当前好感度 ${state.love}，信任度 ${state.trust ?? 50}。分析最后一轮对话。`
        }
      ],
      AbortSignal.timeout(30_000)
    )
    const object = reply?.match(/\{[\s\S]*\}/u)
    if (!object) return
    const result = JSON.parse(object[0])
    if (!result || typeof result !== 'object') return
    const now = Date.now()
    const impact = result.emotional_impact
    const emotions = (state.emotions ?? []).filter((event) => event.expiresAt > now).slice(-19)
    const label = feelings.get(impact?.emotion)
    const intensity = clamp(impact?.intensity, 0, 1)
    if (label && intensity > 0 && typeof impact.reason === 'string') {
      emotions.push({
        label,
        intensity,
        reason: impact.reason.slice(0, 300),
        expiresAt: now + intensity * 14_400_000
      })
    }
    const next: Relationship = {
      ...state,
      love: clamp(state.love + Math.round(clamp(result.love_change, -3, 3)), -50, 100),
      trust: clamp((state.trust ?? 50) + Math.round(clamp(result.trust_change, -3, 3)), -50, 100),
      bond: (state.bond ?? 0) + Math.round(clamp(result.bond_increment, 0, 2)),
      updatedAt: Math.floor(now / 1000),
      emotions
    }
    if (!assistant.settings.enableEmotionPersist) {
      this.sessions.set(assistant.name, next)
      return next.love
    }
    const file = this.filename(assistant.name)
    const temporary = file + '.' + randomUUID() + '.tmp'
    try {
      await writeFile(temporary, stringify(next))
      await rename(temporary, file)
      return next.love
    } finally {
      await rm(temporary, { force: true })
    }
  }
}
