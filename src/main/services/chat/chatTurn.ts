import type { AssistantInfo } from '@shared/types/assistantTypes'
import type { ChatMessage, ContentPart, ToolCall } from '@shared/types/chat'
import type {
  ChatResultExtras,
  ChatSendMessage,
  FileAttachment,
  InteractionSendMessage,
  ChatEvent,
  ToolDefinitionsMessage,
  ToolSensitivity,
  ToolExecMode
} from '@shared/types/chatProtocol'
import { characterPrompt, replyPrompt, sleepPrompt } from './chatPrompts'
import { memoryTools, widgetTools } from './widgetTools'
import { performance } from 'node:perf_hooks'
import { streamCompletion, type LlmConfig, type LlmTool } from './llmClient'

export type TurnInput = ChatSendMessage | InteractionSendMessage
export type ChatTool = LlmTool & {
  domain: 'client' | 'server'
  timeout: number
  sensitivity: ToolSensitivity
  mode: ToolExecMode
}
export type Reply = {
  text: string
  tts_text?: string
  actions?: { motions?: unknown[]; expression?: string }
}

export interface TurnDependencies {
  context(text: string, signal: AbortSignal): Promise<unknown[]>
  emotion(): Promise<string>
  ocr(image: string, signal: AbortSignal): Promise<string>
  tool(call: ToolCall, spec: ChatTool, signal: AbortSignal): Promise<string>
  extras(reply: Reply, signal: AbortSignal): Promise<ChatResultExtras>
  emit(event: ChatEvent): void
  save(item: ChatMessage): Promise<void>
}

async function attachmentContent(
  file: FileAttachment,
  multimodal: boolean,
  deps: TurnDependencies,
  signal: AbortSignal
): Promise<ContentPart | null> {
  const name = file.name ?? '未命名'
  if (file.type === 'image') {
    if (multimodal) return { type: 'image_url', image_url: { url: file.data } }
    const text = await deps.ocr(file.data, signal)
    return text ? { type: 'text', text: `[图片: ${name}] ${text}` } : null
  }
  const data = Buffer.from(file.data.split(',').at(-1) ?? '', 'base64')
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    try {
      text = new TextDecoder('gbk', { fatal: true }).decode(data)
    } catch {
      text = '[txt 编码不支持]'
    }
  }
  return { type: 'text', text: `[文件: ${name}]\n${text.trim()}` }
}

function modelHistory(items: readonly ChatMessage[]): unknown[] {
  const result: unknown[] = []
  for (let index = 0; index < items.length; index++) {
    const item = items[index]
    if (item.kind === 'tool_result') continue
    if (item.kind === 'tool_call') {
      const toolCalls = item.tool_calls ?? []
      const results = new Map<string, string>()
      while (items[index + 1]?.kind === 'tool_result') {
        const next = items[++index]
        if (next.tool_call_id) results.set(next.tool_call_id, String(next.content ?? ''))
      }
      const complete = toolCalls.filter((call) => results.has(call.id))
      if (complete.length) {
        result.push({ role: 'assistant', tool_calls: complete })
        for (const call of complete)
          result.push({ role: 'tool', tool_call_id: call.id, content: results.get(call.id) })
      }
    } else if (item.kind === 'user') {
      result.push({ role: 'user', content: item.content })
    } else {
      if (item.kind === 'interaction' && item.interactionPrompt) {
        result.push({ role: 'user', content: item.interactionPrompt })
      }
      result.push({
        role: 'assistant',
        content: item.modelContent ?? JSON.stringify({ text: item.content })
      })
    }
  }
  return result
}

function parseReply(line: string): Reply | undefined {
  line = line.trim()
  if (!line.startsWith('{')) return
  try {
    const parsed = JSON.parse(line)
    if (typeof parsed?.text === 'string') return parsed
  } catch {
    // Individual malformed lines do not invalidate a reply already being played.
  }
  return undefined
}

const internalTools = new Set(['remember', 'recall', 'update_memory'])

export async function runChatTurn(
  input: TurnInput,
  assistant: AssistantInfo,
  config: LlmConfig,
  history: readonly ChatMessage[],
  definitions: ToolDefinitionsMessage | undefined,
  expressions: readonly string[],
  maxToolRounds: number,
  summary: string | undefined,
  deps: TurnDependencies,
  signal: AbortSignal
): Promise<void> {
  const started = performance.now()
  const event = input.type === 'interaction:send' ? input : undefined
  const prompt = event
    ? `【事件类型】${event.event_type}\n【场景】${event.scene}\n【当前时间】${new Date().toLocaleString('zh-CN')}`
    : ''
  const text = input.type === 'chat:send' ? input.text : prompt
  const sleeping =
    input.type === 'chat:send' ? input.is_sleep_mode : event?.context.isSleepMode === true
  const [dynamic, emotion] = await Promise.all([
    event ? [] : deps.context(text, signal),
    deps.emotion()
  ])
  const tools = maxToolRounds
    ? [...(assistant.settings.enableLongMemory ? memoryTools : []), ...widgetTools(definitions)]
    : []
  const system = [
    characterPrompt(assistant, !!event),
    sleeping && sleepPrompt(assistant.name),
    replyPrompt(assistant.gsvSetting.textLang, expressions, tools.length > 0),
    ...assistant.startWith
  ]
  if (tools.some((tool) => tool.function.name === 'remember')) {
    system.push(
      `对话中遇到关于${assistant.user}的偏好、你们的共同经历、新知识或自身感受变化时，用 remember 从自己的视角记录。核心记忆仅用于影响性格或关系的重要信息。需要确认细节时用 recall；纠正已有记忆时用 update_memory。`
    )
  }
  let content: string | ContentPart[] = text
  if (input.type === 'chat:send' && input.files.length) {
    const attachments = await Promise.all(
      input.files.map((file) => attachmentContent(file, !!config.enable_multimodal, deps, signal))
    )
    content = [{ type: 'text', text }, ...attachments.filter((item) => item !== null)]
  }
  signal.throwIfAborted()
  if (!event) await deps.save({ kind: 'user', content })

  const limit = Math.max(1, assistant.settings.contextLength)
  const requestedLimit = event?.history_limit
  const historyLimit =
    typeof requestedLimit === 'number' && Number.isFinite(requestedLimit)
      ? Math.max(0, Math.min(limit, Math.trunc(requestedLimit)))
      : limit
  const messages: unknown[] = [
    ...system.filter(Boolean).map((content) => ({ role: 'system', content })),
    ...(event?.include_history !== false && summary
      ? [{ role: 'system', content: '此前对话摘要：\n' + summary }]
      : []),
    ...(event?.include_history !== false && historyLimit
      ? modelHistory(history.slice(-historyLimit))
      : []),
    ...dynamic,
    ...(emotion ? [{ role: 'system', content: emotion }] : []),
    { role: 'system', content: `当前时间：${new Date().toLocaleString('zh-CN')}` },
    { role: 'user', content }
  ]
  const offered = tools.map(({ type, function: fn }) => ({ type, function: fn }))

  const response: string[] = []
  let toolCount = 0
  const publish = async (line: string): Promise<void> => {
    const reply = parseReply(line)
    if (!reply?.text.trim()) return
    const extras = await deps.extras(reply, signal)
    signal.throwIfAborted()
    await deps.save({
      kind: event ? 'interaction' : 'chat',
      content: reply.text,
      modelContent: JSON.stringify(reply),
      interactionPrompt: event && !response.length ? prompt : undefined
    })
    response.push(reply.text)
    deps.emit({ type: 'chat:result', role: 'assistant', content: reply.text, extras })
  }

  for (let round = 0; round <= maxToolRounds; round++) {
    let buffer = ''
    let roundText = ''
    let calls: ToolCall[] = []
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(300_000)])
    for await (const chunk of streamCompletion(
      config,
      messages,
      requestSignal,
      round === maxToolRounds ? [] : offered
    )) {
      if ('toolCalls' in chunk) {
        calls = chunk.toolCalls
      } else {
        roundText += chunk.text
        buffer += chunk.text
        let newline = buffer.indexOf('\n')
        while (newline !== -1) {
          await publish(buffer.slice(0, newline))
          buffer = buffer.slice(newline + 1)
          newline = buffer.indexOf('\n')
        }
      }
    }
    await publish(buffer)
    if (!calls.length) break
    toolCount += calls.length
    messages.push({ role: 'assistant', content: roundText || null, tool_calls: calls })
    const visible = calls.filter((call) => !internalTools.has(call.function.name))
    if (visible.length) {
      await deps.save({ kind: 'tool_call', tool_calls: visible })
      deps.emit({ type: 'chat:result', role: 'assistant', content: null, tool_calls: visible })
    }
    const results = await Promise.all(
      calls.map(async (call) => {
        const spec = tools.find((tool) => tool.function.name === call.function.name)
        if (!spec) return '未知工具'
        try {
          return await deps.tool(call, spec, signal)
        } catch (error) {
          signal.throwIfAborted()
          return `工具执行失败：${(error as Error).message}`
        }
      })
    )
    signal.throwIfAborted()
    for (const [index, call] of calls.entries()) {
      const content = results[index]
      messages.push({ role: 'tool', tool_call_id: call.id, content })
      if (!internalTools.has(call.function.name)) {
        await deps.save({ kind: 'tool_result', tool_call_id: call.id, content })
        deps.emit({ type: 'chat:result', role: 'tool', tool_call_id: call.id, content })
      }
    }
  }
  signal.throwIfAborted()
  const fullText = response.join('')
  if (!fullText) throw new Error('大模型没有返回可用回复')
  deps.emit({
    type: 'chat:done',
    full_text: fullText,
    elapsed_ms: Math.round(performance.now() - started),
    tool_calls_count: toolCount
  })
}
