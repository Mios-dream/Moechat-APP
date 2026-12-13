import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import type { DiaryPage, DiaryQuery } from '@shared/types/desktopRuntime'

export function readAssistantDiary(
  root: string,
  assistant: string,
  query: DiaryQuery = {}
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
    const table = database
      .prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'diary_days'")
      .get()
    if (!table) return { ...result, count: 0, total: 0, data: [] }
    const filter = 'WHERE (? IS NULL OR day >= ?) AND (? IS NULL OR day <= ?)'
    const bounds = [startDay, startDay, endDay, endDay]
    const total = Number(
      database.prepare(`SELECT COUNT(*) AS total FROM diary_days ${filter}`).get(...bounds)?.total
    )
    const data = database
      .prepare(
        `SELECT day, event_summary, content, created_at FROM diary_days ${filter} ORDER BY day DESC LIMIT ? OFFSET ?`
      )
      .all(...bounds, limit, offset)
      .map((row) => {
        const timestamp = String(row.created_at ?? '')
        const time = Date.parse(timestamp)
        return {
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
