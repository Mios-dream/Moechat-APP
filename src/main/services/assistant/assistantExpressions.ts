import fs from 'node:fs'
import path from 'node:path'
import { resolveAppResourcePath } from '../../utils/pathResolve'

type Expression = { parameters: { Id: string; Value: number; Blend: string }[] }

export function readAssistantExpressions(modelPath?: string): Map<string, Expression> {
  if (!modelPath) return new Map()
  const absoluteDir = resolveAppResourcePath(modelPath)
  if (!fs.existsSync(absoluteDir)) return new Map()

  const results = new Map<string, Expression>()

  const walkDir = (dir: string): void => {
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walkDir(full)
      } else if (entry.name.endsWith('.exp3.json')) {
        const name = entry.name.replace(/\.exp3\.json$/, '')
        try {
          const content = JSON.parse(fs.readFileSync(full, 'utf8'))
          if (Array.isArray(content?.Parameters) && content.Parameters.length > 0) {
            results.set(name, { parameters: content.Parameters })
          }
        } catch {
          // 读取失败不影响扫描结果
        }
      }
    }
  }

  walkDir(absoluteDir)
  return results
}
