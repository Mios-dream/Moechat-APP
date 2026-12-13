import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { MotionExtraData } from '@shared/types/chatProtocol'
import { embeddingDimension, TextEmbedding } from './textEmbedding'

const actions = {
  close_eyes: { duration: 0.4, targets: { ParamEyeLOpen: 0, ParamEyeROpen: 0 } },
  wink_left: { duration: 0.15, targets: { ParamEyeLOpen: 0 }, reopen: true },
  wink_right: { duration: 0.15, targets: { ParamEyeROpen: 0 }, reopen: true },
  blush: { targets: { ParamCheek: 0.8, ParamEyeLSmile: 0.3, ParamEyeRSmile: 0.3 } },
  surprise: {
    duration: 0.6,
    targets: { ParamEyeLOpen: 1, ParamEyeROpen: 1, ParamBrowLY: 0.5, ParamBrowRY: 0.5 }
  },
  pout: { targets: { ParamMouthForm: -0.4, ParamMouthOpenY: 0.2 } }
} satisfies Record<string, { duration?: number; targets: Record<string, number>; reopen?: boolean }>

export type MotionRequest = {
  text: string
  turnId: string
  motions?: unknown[]
  expression?: string
}

type Entry = { text: string; motion_id: number; duration: number }
type MotionRow = { fps: number; frame_count: number; param_count: number; curves_blob: Uint8Array }

function estimateDuration(text: string): number {
  let duration = 0
  for (const char of text) {
    duration += /[\u3000-\u303f\u4e00-\u9fff]/u.test(char) ? 0.35 : 0.15
    if ('。！？'.includes(char)) duration += 0.5
    if (char === '，') duration += 0.25
    if (char === '、') duration += 0.2
    if (char === '…') duration += 1
  }
  return Math.max(1.5, Math.min(30, duration + (text.match(/\.\.\./g)?.length ?? 0)))
}

function ease(value: number): number {
  return value * value * (3 - 2 * value)
}

function defaultParameter(id: string): number {
  return id === 'ParamEyeLOpen' || id === 'ParamEyeROpen' ? 1 : 0
}

export class MotionEngine {
  private database?: DatabaseSync
  private entries: Entry[] = []
  private params: string[] = []
  private index?: Float32Array
  private indexing?: Promise<void>
  private retryIndexAfter = 0
  private turnId?: string
  private expression?: string
  private sustained = new Map<string, number>()

  constructor(
    private readonly file: string,
    private readonly embedding: TextEmbedding
  ) {}

  private readDatabase(): void {
    if (this.database || !existsSync(this.file)) return
    const database = new DatabaseSync(this.file, { readOnly: true })
    try {
      this.params = database
        .prepare('SELECT param_id FROM param_order ORDER BY idx')
        .all()
        .map((row) => String(row.param_id))
      this.entries = database
        .prepare(
          'SELECT entries.text, entries.motion_id, motions.duration FROM entries JOIN motions ON motions.id = entries.motion_id ORDER BY entries.id'
        )
        .all() as Entry[]
      this.database = database
    } catch (error) {
      database.close()
      throw error
    }
  }

  private async loadIndex(): Promise<void> {
    const texts = this.entries.map(({ text }) => text)
    const hash = createHash('sha256').update(JSON.stringify(texts)).digest('hex').slice(0, 16)
    const cache = path.join(
      path.dirname(this.file),
      'motion.bge-small-zh-v1.5-int8-cls-v1.' + hash + '.f32'
    )
    try {
      const bytes = await readFile(cache)
      if (
        bytes.byteLength === texts.length * embeddingDimension * 4 &&
        bytes.byteOffset % 4 === 0
      ) {
        this.index = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4)
        return
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    const index = new Float32Array(texts.length * embeddingDimension)
    for (let start = 0; start < texts.length; start += 128) {
      const vectors = await this.embedding.encode(texts.slice(start, start + 128))
      for (const [row, vector] of vectors.entries())
        index.set(vector, (start + row) * embeddingDimension)
    }
    this.index = index
    const temporary = cache + '.' + randomUUID() + '.tmp'
    try {
      await writeFile(temporary, index)
      await rename(temporary, cache)
    } finally {
      await rm(temporary, { force: true })
    }
  }

  private async match(text: string, duration: number): Promise<Entry | undefined> {
    this.readDatabase()
    if (!this.entries.length) return
    if (!this.index) {
      if (!this.indexing && Date.now() >= this.retryIndexAfter) {
        this.indexing = this.loadIndex()
          .catch((error) => {
            this.retryIndexAfter = Date.now() + 60_000
            console.warn('[Live2D] 无法准备动作检索索引', error.message)
          })
          .finally(() => {
            this.indexing = undefined
          })
      }
      // 手工动作可以立即播放，完整动作库可在后台建立向量索引。
      return
    }
    const index = this.index
    const [query] = await this.embedding.encode([text])
    const top: Array<{ entry: Entry; score: number }> = []
    for (const [row, entry] of this.entries.entries()) {
      let score = 0
      const base = row * embeddingDimension
      for (let column = 0; column < embeddingDimension; column++)
        score += query[column] * index[base + column]
      if (top.length === 5 && score <= top[4].score) continue
      top.push({ entry, score })
      top.sort((a, b) => b.score - a.score)
      if (top.length > 5) top.pop()
    }
    return top.sort(
      (a, b) => Math.abs(a.entry.duration - duration) - Math.abs(b.entry.duration - duration)
    )[0]?.entry
  }

  async render(request: MotionRequest): Promise<MotionExtraData> {
    const { text, motions, turnId, expression } = request
    const estimated = estimateDuration(text)
    const match = await this.match(text, estimated)
    const row =
      match &&
      (this.database
        ?.prepare('SELECT fps, frame_count, param_count, curves_blob FROM motions WHERE id = ?')
        .get(match.motion_id) as MotionRow | undefined)
    const fps = row?.fps ?? 60
    const duration = Math.min(estimated, match?.duration ?? estimated)
    const frames = Math.floor(duration * fps) + 1
    const curves: Record<string, number[]> = Object.create(null)
    if (row && row.curves_blob.byteLength === row.param_count * row.frame_count * 4) {
      const view = new DataView(
        row.curves_blob.buffer,
        row.curves_blob.byteOffset,
        row.curves_blob.byteLength
      )
      for (let i = 0; i < Math.min(row.param_count, this.params.length); i++)
        curves[this.params[i]] = Array.from(
          { length: Math.min(frames, row.frame_count) },
          (_, frame) => view.getFloat32((i * row.frame_count + frame) * 4, true)
        )
    }

    if (this.turnId !== turnId) {
      this.turnId = turnId
      this.expression = undefined
      this.sustained.clear()
    }
    if (expression) this.expression = expression
    const release = Math.max(1, Math.floor(fps * 0.3))
    for (const [id, target] of this.sustained) {
      const curve = (curves[id] ??= Array<number>(frames).fill(defaultParameter(id)))
      for (let i = 0; i < Math.min(curve.length, release); i++)
        curve[i] = target + (curve[i] - target) * ease(i / release)
    }
    this.sustained.clear()

    const transition = Math.max(2, Math.floor(fps * 0.12))
    for (const value of motions?.slice(0, 8) ?? []) {
      const item = value as { name?: string; anchor?: string; intensity?: number } | null
      if (!item?.name || !Object.hasOwn(actions, item.name)) continue
      const action: { duration?: number; targets: Record<string, number>; reopen?: boolean } =
        actions[item.name as keyof typeof actions]
      const anchor = typeof item.anchor === 'string' ? text.indexOf(item.anchor) : 0
      const start = Math.floor((Math.max(0, anchor) / Math.max(1, text.length)) * frames)
      const length = Math.min(
        frames - start,
        action.duration ? Math.floor(action.duration * fps) + 1 : frames
      )
      const intensity =
        typeof item.intensity === 'number' && Number.isFinite(item.intensity)
          ? Math.max(0, Math.min(1, item.intensity))
          : 1
      for (const [id, target] of Object.entries(action.targets)) {
        const initial = defaultParameter(id)
        const curve = (curves[id] ??= Array<number>(frames).fill(initial))
        for (let i = 0; i < length && start + i < curve.length; i++) {
          const blend = ease(
            Math.min(1, i / transition, action.duration ? (length - i - 1) / transition : 1)
          )
          const point = action.reopen
            ? target + (initial - target) * (i / Math.max(1, length - 1))
            : target
          curve[start + i] += (point - curve[start + i]) * intensity * blend
        }
        if (!action.duration) this.sustained.set(id, curve.at(-1) ?? initial)
      }
    }
    return { curves, duration: Math.round(duration * 1000), fps, expression: this.expression }
  }
}
