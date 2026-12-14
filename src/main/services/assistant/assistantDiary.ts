import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import type { DiaryNote, DiaryPage, DiaryQuery, DiaryRecord } from '@shared/types/desktopRuntime'

// Automatic entries in diary_days are also used by memory search, with one vector per day.
// A separate table lets a note coexist with that day's entry without affecting its creation.
export function saveAssistantDiaryNote(
  root: string,
  assistant: string,
  note: DiaryNote
): { created: boolean } {
  if (note?.assistant !== assistant) throw new Error('助手已切换，请回到原来的房间保存')
  const { day, content } = note
  if (
    typeof day !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  ) {
    throw new RangeError('便签日期无效')
  }
  if (typeof content !== 'string' || !content.trim() || content.includes('\0')) {
    throw new TypeError('便签内容无效')
  }
  const database = new DatabaseSync(path.join(root, assistant, 'assistant_memory.db'))
  try {
    database.exec(`
      PRAGMA busy_timeout = 100;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS diary_notes (
        day TEXT PRIMARY KEY, content TEXT NOT NULL, created_at TEXT NOT NULL
      );
    `)
    const result = database
      .prepare('INSERT INTO diary_notes VALUES (?, ?, ?) ON CONFLICT(day) DO NOTHING')
      .run(day, content, new Date().toISOString())
    return { created: result.changes === 1 }
  } finally {
    database.close()
  }
}

export function readAssistantDiary(
  root: string,
  assistant: string,
  query: DiaryQuery = {},
  includeAutomatic = true
): DiaryPage {
  const { limit = 20, offset = 0 } = query
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    throw new RangeError('日记分页参数无效')
  }

  const startDay = typeof query.startDay === 'string' ? query.startDay.trim() || null : null
  const endDay = typeof query.endDay === 'string' ? query.endDay.trim() || null : null
  const result = { assistant, limit, offset, startDay, endDay }
  let database: DatabaseSync
  try {
    database = new DatabaseSync(path.join(root, assistant, 'assistant_memory.db'), {
      readOnly: true
    })
  } catch (error) {
    if ((error as { errcode?: number }).errcode !== 14) throw error
    return { ...result, count: 0, total: 0, data: [] }
  }

  try {
    // A single read transaction keeps the page and total consistent with concurrent writes.
    database.exec('BEGIN')
    const tables = database
      .prepare(
        "SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('diary_days', 'diary_notes')"
      )
      .all()
      .map((row) => row.name)
    const sources: string[] = []
    if (includeAutomatic && query.kind !== 'note' && tables.includes('diary_days')) {
      sources.push(
        "SELECT 'diary' AS kind, day, event_summary, content, created_at FROM diary_days"
      )
    }
    if (query.kind !== 'diary' && tables.includes('diary_notes')) {
      sources.push(
        "SELECT 'note' AS kind, day, '' AS event_summary, content, created_at FROM diary_notes"
      )
    }
    if (!sources.length) return { ...result, count: 0, total: 0, data: [] }
    const entries = `(${sources.join(' UNION ALL ')})`
    const filter = 'WHERE (? IS NULL OR day >= ?) AND (? IS NULL OR day <= ?)'
    const bounds = [startDay, startDay, endDay, endDay]
    const total = Number(
      database.prepare(`SELECT COUNT(*) AS total FROM ${entries} ${filter}`).get(...bounds)?.total
    )
    const data = database
      .prepare(`SELECT * FROM ${entries} ${filter} ORDER BY day DESC, kind DESC LIMIT ? OFFSET ?`)
      .all(...bounds, limit, offset)
      .map((row): DiaryRecord => {
        const timestamp = String(row.created_at ?? '')
        const time = Date.parse(timestamp)
        return {
          kind: row.kind === 'note' ? 'note' : 'diary',
          day: String(row.day),
          summary: String(row.content ?? ''),
          facts: String(row.event_summary ?? ''),
          dayLastTimestamp: timestamp,
          dayLastTimestampSec: Number.isFinite(time) ? Math.floor(time / 1000) : 0
        }
      })
    return { ...result, count: data.length, total, data }
  } finally {
    database.close()
  }
}
