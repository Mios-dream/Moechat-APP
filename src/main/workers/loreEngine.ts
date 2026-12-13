import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { readRuntimeConfig } from '../config/runtimeConfig'
import type { LlmConfig } from '../services/chat/llmClient'
import { extractLore, writeWiki, type LoreFact } from './loreWiki'
import { embeddingDimension, type TextEmbedding } from './textEmbedding'
import { cosine } from './memoryEngine'

type Chunk = { file: string; content: string; vector: Uint8Array }
type Settings = { enable_llm_extract?: boolean; health_check_interval_sec?: number }
export type LoreAction = 'status' | 'rebuild'

const maxFileSize = 4 * 1024 * 1024
const vectorSize = embeddingDimension * Float32Array.BYTES_PER_ELEMENT

export class LoreEngine {
  private readonly directory: string
  private readonly source: string
  private nextRefresh = 0
  private refreshing?: Promise<void>
  private refreshPending = false

  constructor(
    private readonly root: string,
    private readonly embedding: TextEmbedding
  ) {
    this.directory = path.join(root, 'data', 'worldbook')
    this.source = path.join(this.directory, 'raw')
  }

  async search(query: string, depth: number, threshold: number): Promise<string> {
    if (!query.trim() || depth <= 0) return ''
    const db = await this.open()
    try {
      const changed = await this.sync(db)
      const config = readRuntimeConfig(this.root)
      const settings = (config.KnowledgeBase ?? {}) as Settings
      const interval = settings.health_check_interval_sec ?? 3600
      if (changed || (interval > 0 && Date.now() >= this.nextRefresh)) {
        this.nextRefresh = Date.now() + interval * 1_000
        void this.refresh().catch((error) => console.warn('[Worldbook]', (error as Error).message))
      }
      if (!db.prepare('SELECT 1 FROM chunks LIMIT 1').get()) return ''
      const [vector] = await this.embedding.encode([query])
      const ranked: (Omit<Chunk, 'vector'> & { score: number })[] = []
      for (const row of db.prepare('SELECT file, content, vector FROM chunks').iterate()) {
        const { file, content, vector: encoded } = row as Chunk
        const score = cosine(vector, encoded)
        if (score >= threshold) ranked.push({ score, content, file })
      }
      const lookup = db.prepare('SELECT entry FROM lore_entries WHERE file = ?')
      const seen = new Set<string>()
      return ranked
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.min(20, depth))
        .map(({ file, content }) => {
          const entry =
            seen.has(file) || !settings.enable_llm_extract ? undefined : lookup.get(file)?.entry
          seen.add(file)
          if (!entry) return '[' + file + ']\n' + content
          const { summary, relations } = JSON.parse(String(entry)) as {
            summary: string
            relations: LoreFact[]
          }
          const facts = relations
            .slice(0, 5)
            .map(({ subject, predicate, object }) => [subject, predicate, object].join(' · '))
          return '[' + file + ']\n' + [content, summary, ...facts].filter(Boolean).join('\n')
        })
        .join('\n\n')
    } finally {
      db.close()
    }
  }

  async inspect(action: LoreAction) {
    const db = await this.open()
    try {
      if (action !== 'status') {
        await this.sync(db)
        await this.refresh()
      }
      const result = db.prepare('PRAGMA quick_check').get()
      return {
        sources: Number(db.prepare('SELECT COUNT(*) AS n FROM sources').get()?.n),
        chunks: Number(db.prepare('SELECT COUNT(*) AS n FROM chunks').get()?.n),
        indexInSync:
          result?.quick_check === 'ok' &&
          !db.prepare('SELECT 1 FROM chunks WHERE length(vector) <> ? LIMIT 1').get(vectorSize) &&
          !db.prepare('PRAGMA foreign_key_check').get(),
        ...(await writeWiki(this.directory, db, false))
      }
    } finally {
      db.close()
    }
  }

  private async open(): Promise<DatabaseSync> {
    await mkdir(this.source, { recursive: true })
    const db = new DatabaseSync(path.join(this.directory, 'worldbook.db'))
    try {
      db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
      db.exec('CREATE TABLE IF NOT EXISTS sources (file TEXT PRIMARY KEY, hash TEXT NOT NULL)')
      db.exec(
        'CREATE TABLE IF NOT EXISTS chunks (' +
          'file TEXT NOT NULL REFERENCES sources(file) ON DELETE CASCADE, ' +
          'idx INTEGER NOT NULL, content TEXT NOT NULL, vector BLOB NOT NULL, PRIMARY KEY(file, idx))'
      )
      db.exec(
        'CREATE TABLE IF NOT EXISTS lore_entries (' +
          'file TEXT PRIMARY KEY REFERENCES sources(file) ON DELETE CASCADE, entry TEXT NOT NULL)'
      )
      return db
    } catch (error) {
      db.close()
      throw error
    }
  }

  private async sync(db: DatabaseSync): Promise<boolean> {
    const known = new Map(
      db
        .prepare('SELECT file, hash FROM sources')
        .all()
        .map((row) => [String(row.file), String(row.hash)])
    )
    const corrupt = new Set(
      db
        .prepare('SELECT DISTINCT file FROM chunks WHERE length(vector) <> ?')
        .all(vectorSize)
        .map((row) => String(row.file))
    )
    const remove = db.prepare('DELETE FROM sources WHERE file = ?')
    const save = db.prepare('INSERT INTO sources VALUES (?, ?)')
    const saveChunk = db.prepare('INSERT INTO chunks VALUES (?, ?, ?, ?)')
    let changed = false
    for (const entry of await readdir(this.source, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(md|txt|markdown)$/iu.test(entry.name)) continue
      const file = path.join(entry.parentPath, entry.name)
      const key = path.relative(this.source, file).split(path.sep).join('/')
      let data: Buffer
      try {
        if ((await stat(file)).size > maxFileSize) continue
        data = await readFile(file)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
        throw error
      }
      if (data.length > maxFileSize) continue
      const hash = createHash('sha256').update(data).digest('hex')
      const previous = known.get(key)
      known.delete(key)
      if (hash === previous && !corrupt.has(key)) continue

      const parts = data
        .toString('utf8')
        .split(/\n\s*\n/u)
        .flatMap((paragraph) =>
          (paragraph.trim().match(/[\s\S]{1,160}/gu) ?? [])
            .map((part) => part.trim())
            .filter(Boolean)
        )
      if (parts.length === 0) {
        if (previous) remove.run(key)
        changed ||= Boolean(previous)
        continue
      }
      const vectors = await this.embedding.encode(parts.map((part) => key + '\n' + part))
      db.exec('BEGIN')
      try {
        remove.run(key)
        save.run(key, hash)
        for (const [index, content] of parts.entries())
          saveChunk.run(key, index, content, vectors[index])
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      changed = true
    }
    for (const file of known.keys()) remove.run(file)
    return changed || known.size > 0
  }

  private refresh(): Promise<void> {
    this.refreshPending = true
    return (this.refreshing ??= this.refreshEntries().finally(() => {
      this.refreshing = undefined
    }))
  }

  private async refreshEntries(): Promise<void> {
    while (this.refreshPending) {
      this.refreshPending = false
      await this.enrich()
    }
  }

  private async enrich(): Promise<void> {
    const config = readRuntimeConfig(this.root)
    const settings = (config.KnowledgeBase ?? {}) as Settings
    const llm = config.LLM as LlmConfig | undefined
    const db = await this.open()
    try {
      if (settings.enable_llm_extract && llm?.api && llm.model) {
        const pending = db
          .prepare(
            'SELECT s.file, s.hash FROM sources s LEFT JOIN lore_entries e ON e.file = s.file ' +
              'WHERE e.file IS NULL ORDER BY s.file'
          )
          .all()
        const save = db.prepare(
          'INSERT OR IGNORE INTO lore_entries SELECT file, ? FROM sources WHERE file = ? AND hash = ?'
        )
        const deadline = AbortSignal.timeout(20_000)
        for (const row of pending) {
          if (deadline.aborted) break
          const file = String(row.file)
          try {
            const source = path.join(this.source, file)
            if ((await stat(source)).size > maxFileSize) continue
            const data = await readFile(source)
            if (createHash('sha256').update(data).digest('hex') !== row.hash) continue
            const signal = AbortSignal.any([deadline, AbortSignal.timeout(8_000)])
            const entry = await extractLore(llm, file, data.toString('utf8'), signal)
            save.run(JSON.stringify(entry), file, row.hash)
          } catch (error) {
            console.warn('[Worldbook] 抽取资料失败', file, (error as Error).message)
          }
        }
      }
      await writeWiki(this.directory, db, true)
    } finally {
      db.close()
    }
  }
}
