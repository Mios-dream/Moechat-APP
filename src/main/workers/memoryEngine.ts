import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import { TextEmbedding, embeddingDimension } from './textEmbedding'

const categories = new Map([
  ['about_user', '关于用户'],
  ['about_us', '关于彼此'],
  ['about_world', '关于世界'],
  ['about_self', '关于自身']
])
const dayMs = 86_400_000
const localDay = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})

export type MemoryAction =
  | {
      operation: 'search'
      query: string
      top: number
      threshold: number
      core: boolean
      enhance: boolean
    }
  | { operation: 'tool'; name: string; args: Record<string, unknown>; core: boolean }
  | { operation: 'record'; user: string; assistant: string; date: number }
  | { operation: 'diary'; day: string; facts: string; diary: string }

export type DiarySource = { day: string; lines: string[] }
type MemoryRow = {
  id: number
  content: string
  category: string
  importance: number
  core: number
  created_at: number
  access_count: number
  vector: Uint8Array
}
type DiaryRow = { day: string; content: string; vector: Uint8Array | null }
export type MemoryMatch = {
  id?: number
  type: string
  content: string
  score: number
  date?: string
}

export function cosine(query: Float32Array, value: Uint8Array): number {
  if (value.byteLength !== embeddingDimension * 4) return 0
  const vector = new DataView(value.buffer, value.byteOffset, value.byteLength)
  let dot = 0
  for (let i = 0; i < embeddingDimension; i++) dot += query[i] * vector.getFloat32(i * 4, true)
  return dot
}

function importance(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback
}

function transaction<T>(db: DatabaseSync, write: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = write()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export class MemoryEngine {
  constructor(
    private readonly root: string,
    private readonly embedding: TextEmbedding
  ) {}

  async execute(
    assistant: string,
    action: MemoryAction
  ): Promise<MemoryMatch[] | DiarySource[] | string | void> {
    const db = new DatabaseSync(path.join(this.root, assistant, 'assistant_memory.db'))
    try {
      db.exec(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS memories (
          id INTEGER PRIMARY KEY, content TEXT NOT NULL, category TEXT NOT NULL, importance REAL NOT NULL,
          core INTEGER NOT NULL, created_at INTEGER NOT NULL, access_count INTEGER NOT NULL DEFAULT 0,
          vector BLOB NOT NULL
        );
        CREATE TABLE IF NOT EXISTS memory_links (
          first_id INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
          second_id INTEGER NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
          PRIMARY KEY(first_id, second_id)
        );
        CREATE INDEX IF NOT EXISTS memory_links_second ON memory_links(second_id);
        CREATE TABLE IF NOT EXISTS chat_turns (
          id INTEGER PRIMARY KEY, day TEXT NOT NULL, role TEXT NOT NULL, content TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS chat_turns_day ON chat_turns(day);
        CREATE TABLE IF NOT EXISTS diary_days (
          day TEXT PRIMARY KEY, event_summary TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL, vector BLOB
        );
      `)
      switch (action.operation) {
        case 'search':
          return await this.search(
            db,
            action.query,
            action.top,
            action.threshold,
            action.core,
            action.enhance
          )
        case 'tool':
          return await this.tool(db, action.name, action.args, action.core)
        case 'record':
          return this.record(db, action)
        case 'diary': {
          const [vector] = action.diary ? await this.embedding.encode([action.diary]) : [null]
          transaction(db, () => {
            if (action.diary) {
              db.prepare('INSERT OR IGNORE INTO diary_days VALUES (?, ?, ?, ?, ?)').run(
                action.day,
                action.facts,
                action.diary,
                new Date().toISOString(),
                vector
              )
            }
            db.prepare('DELETE FROM chat_turns WHERE day = ?').run(action.day)
          })
        }
      }
    } finally {
      db.close()
    }
  }

  private record(
    db: DatabaseSync,
    action: Extract<MemoryAction, { operation: 'record' }>
  ): DiarySource[] {
    const today = localDay.format(action.date)
    transaction(db, () => {
      const insert = db.prepare('INSERT INTO chat_turns (day, role, content) VALUES (?, ?, ?)')
      insert.run(today, '用户', action.user)
      insert.run(today, '助手', action.assistant)
      db.prepare(
        `DELETE FROM chat_turns WHERE day IN (
        SELECT day FROM chat_turns WHERE day < ? GROUP BY day HAVING COUNT(*) < 6
      )`
      ).run(today)
    })
    return db
      .prepare('SELECT DISTINCT day FROM chat_turns WHERE day < ? ORDER BY day LIMIT 7')
      .all(today)
      .map(({ day }) => ({
        day: String(day),
        lines: db
          .prepare('SELECT role, content FROM chat_turns WHERE day = ? ORDER BY id DESC LIMIT 150')
          .all(day)
          .reverse()
          .map(({ role, content }) => `${role}：${content}`)
      }))
  }

  private async search(
    db: DatabaseSync,
    text: string,
    top: number,
    threshold: number,
    core: boolean,
    enhance: boolean
  ): Promise<MemoryMatch[]> {
    if (!text.trim()) return []
    const memories = db
      .prepare('SELECT * FROM memories WHERE core = 0 OR ? = 1')
      .all(Number(core)) as MemoryRow[]
    const diaries = db
      .prepare('SELECT day, content, vector FROM diary_days WHERE vector IS NOT NULL')
      .all() as DiaryRow[]
    if (!memories.length && !diaries.length) return []
    const [query] = await this.embedding.encode([text])
    const now = Date.now()
    const scored = memories.flatMap((item) => {
      const semantic = cosine(query, item.vector)
      const age = Math.max(0, (now - item.created_at) / dayMs)
      const effective = item.core
        ? item.importance
        : item.importance * Math.exp((-0.001 * age) / (1 + Math.log1p(item.access_count)))
      if (semantic < threshold || (!item.core && effective < 0.1)) return []
      return [
        {
          id: item.id,
          content: item.content,
          type: (item.core ? '核心记忆' : '记忆') + '[' + categories.get(item.category) + ']',
          score: enhance ? 0.8 * semantic + 0.2 * effective : semantic
        }
      ]
    })
    if (enhance && scored.length > top) {
      const ranked = scored.sort((a, b) => b.score - a.score)
      const anchors = new Set(ranked.slice(0, top).map(({ id }) => id))
      const rest = new Map(ranked.slice(top).map((item) => [item.id, item]))
      const neighbors = db.prepare(
        'SELECT second_id AS id FROM memory_links WHERE first_id = ? UNION SELECT first_id AS id FROM memory_links WHERE second_id = ?'
      )
      for (const id of anchors) {
        for (const row of neighbors.iterate(id, id)) {
          const item = rest.get(Number(row.id))
          if (item) item.score *= 1.15
        }
      }
    }
    const entries: MemoryMatch[] = [...scored]
    for (const diary of diaries) {
      const semantic = cosine(query, diary.vector!)
      if (semantic < threshold) continue
      const age = Math.max(0, (now - Date.parse(diary.day)) / dayMs)
      entries.push({
        type: '日记',
        date: diary.day,
        content: diary.content,
        score: enhance ? semantic * (0.7 + 0.3 / (1 + age / 30)) : semantic
      })
    }
    const matches = entries.sort((a, b) => b.score - a.score).slice(0, top)
    const access = db.prepare('UPDATE memories SET access_count = access_count + 1 WHERE id = ?')
    transaction(db, () => {
      for (const item of matches) if (item.id) access.run(item.id)
    })
    return matches
  }

  private async tool(
    db: DatabaseSync,
    name: string,
    args: Record<string, unknown>,
    core: boolean
  ): Promise<string> {
    if (name === 'recall') {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      if (!query) return JSON.stringify({ status: 'error', message: '请输入回忆内容' })
      const top =
        typeof args.top_k === 'number' && Number.isFinite(args.top_k)
          ? Math.max(1, Math.min(20, Math.trunc(args.top_k)))
          : 3
      const results = await this.search(db, query, top, 0.4, core, true)
      return JSON.stringify({
        status: results.length ? 'ok' : 'empty',
        results: results.map(({ id, ...rest }) => ({ ...rest, memory_id: id }))
      })
    }
    if (name !== 'remember' && name !== 'update_memory') throw new Error('未知记忆工具')
    const content = typeof args.content === 'string' ? args.content.trim().slice(0, 2000) : ''
    if (!content) return JSON.stringify({ status: 'error', message: '记忆内容不能为空' })
    const [vector] = await this.embedding.encode([content])
    if (name === 'update_memory') {
      const id = args.memory_id
      if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) {
        return JSON.stringify({ status: 'error', message: '无效的记忆 ID' })
      }
      const updated = transaction(db, () => {
        const result = db
          .prepare(
            'UPDATE memories SET content = ?, vector = ?, importance = COALESCE(?, importance) WHERE id = ? AND (core = 0 OR ? = 1)'
          )
          .run(
            content,
            vector,
            typeof args.importance === 'number' ? importance(args.importance, 0.5) : null,
            id,
            Number(core)
          )
        if (result.changes) this.relink(db, id, vector)
        return result
      })
      return JSON.stringify({ status: updated.changes ? 'ok' : 'missing', memory_id: id })
    }
    const category =
      typeof args.category === 'string' && categories.has(args.category)
        ? args.category
        : 'about_user'
    return transaction(db, () => {
      const known = db.prepare('SELECT * FROM memories').all() as MemoryRow[]
      const duplicate = known.find(
        (row) => row.content === content || cosine(vector, row.vector) >= 0.92
      )
      if (duplicate) return JSON.stringify({ status: 'exists', memory_id: duplicate.id })
      const created = db
        .prepare(
          'INSERT INTO memories (content, category, importance, core, created_at, vector) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(
          content,
          category,
          importance(args.importance, 0.5),
          Number(core && args.memory_type === 'core'),
          Date.now(),
          vector
        )
      const id = Number(created.lastInsertRowid)
      this.relink(db, id, vector)
      return JSON.stringify({ status: 'ok', memory_id: id })
    })
  }

  private relink(db: DatabaseSync, id: number, vector: Float32Array): void {
    db.prepare('DELETE FROM memory_links WHERE first_id = ? OR second_id = ?').run(id, id)
    const insert = db.prepare('INSERT OR IGNORE INTO memory_links VALUES (?, ?)')
    const candidates: Array<{ id: number; score: number }> = []
    for (const row of db.prepare('SELECT id, vector FROM memories WHERE id <> ?').iterate(id)) {
      const score = cosine(vector, row.vector as Uint8Array)
      if (score >= 0.4 && score < 0.75) candidates.push({ id: Number(row.id), score })
    }
    for (const other of candidates.sort((a, b) => b.score - a.score).slice(0, 5)) {
      insert.run(Math.min(id, other.id), Math.max(id, other.id))
    }
  }
}
