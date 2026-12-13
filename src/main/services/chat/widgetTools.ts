import type { ToolDefinitionsMessage, ToolSensitivity } from '@shared/types/chatProtocol'
import type { ChatTool } from './chatTurn'

const sensitivity: ReadonlyMap<string, ToolSensitivity> = new Map([
  ['get_weather', 'safe'],
  ['set_weather_location', 'normal'],
  ['get_todos', 'safe'],
  ['add_todo', 'normal'],
  ['toggle_todo', 'normal'],
  ['delete_todo', 'sensitive'],
  ['clear_completed_todos', 'sensitive'],
  ['get_note', 'safe'],
  ['set_note', 'normal'],
  ['clear_note', 'sensitive'],
  ['set_clock_format', 'normal'],
  ['get_quote', 'safe'],
  ['refresh_quote', 'normal']
])

export function widgetTools(definitions?: ToolDefinitionsMessage): ChatTool[] {
  const tools = new Map<string, ChatTool>()
  for (const component of definitions?.components ?? []) {
    for (const tool of component.tools) {
      const policy = sensitivity.get(tool.name)
      if (!policy || tools.has(tool.name)) continue
      tools.set(tool.name, {
        type: 'function',
        function: tool,
        domain: 'client',
        mode: 'sync',
        timeout: 10,
        sensitivity: policy
      })
    }
  }
  return [...tools.values()]
}

const category = ['about_user', 'about_us', 'about_world', 'about_self']
const content = { type: 'string', description: '以自己的视角描述记忆内容' }
const importance = { type: 'number', minimum: 0, maximum: 1 }

export const memoryTools: ChatTool[] = [
  {
    name: 'remember',
    description: '记录一条重要信息',
    parameters: {
      type: 'object',
      required: ['content', 'category'],
      properties: {
        content,
        importance,
        category: { type: 'string', enum: category },
        memory_type: { type: 'string', enum: ['normal', 'core'] }
      }
    }
  },
  {
    name: 'recall',
    description: '回忆信息或确认过去的对话细节，结果包含记忆 ID',
    parameters: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string' },
        top_k: { type: 'integer', minimum: 1, maximum: 20 }
      }
    }
  },
  {
    name: 'update_memory',
    description: '根据 recall 返回的 memory_id 更新一条已有记忆',
    parameters: {
      type: 'object',
      required: ['memory_id', 'content'],
      properties: {
        memory_id: { type: 'integer', minimum: 1 },
        content,
        importance
      }
    }
  }
].map((definition) => ({
  type: 'function',
  function: definition,
  domain: 'server',
  sensitivity: 'normal',
  mode: 'sync',
  timeout: 30
}))
