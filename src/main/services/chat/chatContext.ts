import type { AssistantInfo } from '@shared/types/assistantTypes'
import type { ToolCall } from '@shared/types/chat'
import type { DiarySource, MemoryAction, MemoryMatch } from '../../workers/memoryEngine'
import { localInference } from './localInference'
import { completeText, type LlmConfig } from './llmClient'
import log from '../../utils/logger'

type SystemMessage = { role: 'system'; content: string }

function memory<T extends MemoryMatch[] | DiarySource[] | string | void>(
  root: string,
  assistant: AssistantInfo,
  action: MemoryAction,
  signal: AbortSignal
): Promise<T> {
  return localInference<T>(root, { type: 'memory', assistant: assistant.name, action }, signal)
}

export async function chatContext(
  root: string,
  assistant: AssistantInfo,
  text: string,
  signal: AbortSignal
): Promise<SystemMessage[]> {
  const settings = assistant.settings
  const jobs = [
    settings.enableLongMemory
      ? memory<MemoryMatch[]>(
          root,
          assistant,
          {
            operation: 'search',
            query: text,
            top: 5,
            threshold: settings.longMemoryThreshold,
            core: settings.enableCoreMemory,
            enhance: settings.enableLongMemorySearchEnhance
          },
          signal
        ).then((items) =>
          items.length
            ? '以下是相关记忆，请在话题合适时自然参考。\n' +
              items
                .map(
                  (item) => `【${item.type}${item.date ? ' · ' + item.date : ''}】${item.content}`
                )
                .join('\n')
            : ''
        )
      : '',
    settings.enableLoreBooks
      ? localInference<string>(
          root,
          {
            type: 'lore',
            query: text,
            depth: settings.loreBooksDepth,
            threshold: settings.loreBooksThreshold
          },
          signal
        ).then((lore) => (lore ? '以下是与当前话题相关的知识，请结合角色设定回答。\n' + lore : ''))
      : ''
  ]
  const results = await Promise.allSettled(jobs)
  signal.throwIfAborted()
  return results.flatMap((result) => {
    if (result.status === 'rejected') {
      log.warn('[Chat] 检索上下文失败', result.reason)
      return []
    }
    return result.value ? [{ role: 'system', content: result.value }] : []
  })
}

export function executeMemoryTool(
  root: string,
  assistant: AssistantInfo,
  call: ToolCall,
  signal: AbortSignal
): Promise<string> {
  const args: unknown = JSON.parse(call.function.arguments || '{}')
  if (!args || typeof args !== 'object' || Array.isArray(args))
    throw new Error('工具参数必须是对象')
  return memory<string>(
    root,
    assistant,
    {
      operation: 'tool',
      name: call.function.name,
      args: args as Record<string, unknown>,
      core: assistant.settings.enableCoreMemory
    },
    AbortSignal.any([signal, AbortSignal.timeout(30_000)])
  )
}

export async function archiveChat(
  root: string,
  assistant: AssistantInfo,
  config: LlmConfig,
  user: string,
  reply: string,
  date: number
): Promise<void> {
  const days = await memory<DiarySource[]>(
    root,
    assistant,
    {
      operation: 'record',
      user,
      assistant: reply,
      date
    },
    AbortSignal.timeout(30_000)
  )
  for (const { day, lines } of days) {
    const facts = await completeText(
      config,
      [
        {
          role: 'system',
          content:
            '从对话中提取主要事件、感受和值得记住的细节。请直接列出要点，如果没有值得记录的内容，只回复「无」。'
        },
        { role: 'user', content: lines.join('\n').slice(-24_000) }
      ],
      AbortSignal.timeout(45_000)
    )
    const summary = facts?.trim()
    if (!summary) continue
    const diary =
      summary === '无'
        ? ''
        : (
            await completeText(
              config,
              [
                {
                  role: 'system',
                  content: `你是${assistant.name}，请基于摘要用第一人称写一篇日记（100 到 500 字）。保持角色的语气和表达方式，记录真实的感受，不编造对话。直接输出正文。
角色设定：${assistant.description}
角色性格：${assistant.personality}`
                },
                { role: 'user', content: `日期 ${day}\n${summary}` }
              ],
              AbortSignal.timeout(45_000)
            )
          )?.trim()
    if (diary === undefined) continue
    await memory<void>(
      root,
      assistant,
      { operation: 'diary', day, facts: summary, diary },
      AbortSignal.timeout(30_000)
    )
  }
}
