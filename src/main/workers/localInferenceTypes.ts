import type { MotionExtraData } from '@shared/types/chatProtocol'
import type { MotionRequest } from './motionEngine'
import type { MemoryAction } from './memoryEngine'
import type { LoreAction } from './loreEngine'
import type { WorldbookStatus } from '@shared/types/worldbook'

export type LocalRequest =
  | { type: 'motion'; input: MotionRequest }
  | { type: 'memory'; assistant: string; action: MemoryAction }
  | { type: 'lore'; query: string; depth: number; threshold: number }
  | { type: 'lore-maintenance'; action: LoreAction }

export type LocalResult = MotionExtraData | WorldbookStatus | unknown[] | string | void
