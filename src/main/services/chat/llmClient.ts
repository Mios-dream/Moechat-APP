import { StringDecoder } from 'node:string_decoder'
import type { ToolCall } from '@shared/types/chat'

export interface LlmConfig {
  api: string
  key: string
  model: string
  enable_multimodal?: boolean
  extra_config?: Record<string, unknown>
}

export interface LlmTool {
  type: 'function'
  function: { name: string; description?: string; parameters: Record<string, unknown> }
}

export type LlmChunk = { text: string } | { toolCalls: ToolCall[] }

interface LlmResponse {
  error?: unknown
  choices?: Array<{
    message?: { content?: string | null }
    delta?: {
      content?: string | null
      tool_calls?: Array<{
        index: number
        id?: string
        function?: { name?: string; arguments?: string }
      }>
    }
  }>
}

async function requestCompletion(
  config: LlmConfig,
  messages: readonly unknown[],
  stream: boolean,
  signal: AbortSignal,
  tools: readonly LlmTool[] = []
): Promise<Response> {
  const response = await fetch(config.api.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + config.key,
      'content-type': 'application/json',
      accept: stream ? 'text/event-stream' : 'application/json'
    },
    body: JSON.stringify({
      ...config.extra_config,
      model: config.model,
      messages,
      stream,
      ...(tools.length ? { tools, tool_choice: 'auto' } : {})
    }),
    signal
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`大模型请求失败（HTTP ${response.status}）`)
  }
  return response
}

export async function completeText(
  config: LlmConfig,
  messages: readonly unknown[],
  signal: AbortSignal
): Promise<string | null> {
  const response = await requestCompletion(config, messages, false, signal)
  const result: LlmResponse = await response.json()
  return result.choices?.[0]?.message?.content ?? null
}

async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new StringDecoder('utf8')
  let buffer = ''
  let fields: string[] = []
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += done ? decoder.end() + '\n\n' : decoder.write(value)
      let end = buffer.indexOf('\n')
      while (end !== -1) {
        const line = buffer.slice(0, end).replace(/\r$/, '')
        buffer = buffer.slice(end + 1)
        if (line.startsWith('data:')) fields.push(line.slice(5).replace(/^ /, ''))
        if (!line && fields.length) {
          const event = fields.join('\n')
          fields = []
          yield event
        }
        end = buffer.indexOf('\n')
      }
      if (done) return
      if (buffer.length > 4 * 1024 * 1024 || fields.length > 1024) {
        throw new Error('大模型返回的事件过长')
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

export async function* streamCompletion(
  config: LlmConfig,
  messages: readonly unknown[],
  signal: AbortSignal,
  tools: readonly LlmTool[] = []
): AsyncGenerator<LlmChunk> {
  const response = await requestCompletion(config, messages, true, signal, tools)
  if (!response.body) throw new Error('大模型未返回响应流')
  const calls = new Map<number, ToolCall>()

  for await (const event of readEvents(response.body)) {
    if (event.trim() === '[DONE]') break
    const result: LlmResponse = JSON.parse(event)
    if (result.error) throw new Error('大模型返回流式请求错误')
    const delta = result.choices?.[0]?.delta
    if (typeof delta?.content === 'string' && delta.content) yield { text: delta.content }
    if (!tools.length) continue

    for (const chunk of delta?.tool_calls ?? []) {
      if (!Number.isSafeInteger(chunk.index) || chunk.index < 0) {
        throw new Error('大模型返回的工具调用序号无效')
      }
      const call = calls.get(chunk.index) ?? {
        id: '',
        type: 'function',
        function: { name: '', arguments: '' }
      }
      if (chunk.id) call.id = chunk.id
      if (chunk.function?.name) call.function.name += chunk.function.name
      if (chunk.function?.arguments) call.function.arguments += chunk.function.arguments
      calls.set(chunk.index, call)
    }
  }

  if (calls.size) {
    const toolCalls = [...calls].sort(([a], [b]) => a - b).map(([, call]) => call)
    if (toolCalls.some((call) => !call.id || !call.function.name)) {
      throw new Error('大模型返回了不完整的工具调用')
    }
    yield { toolCalls }
  }
}
