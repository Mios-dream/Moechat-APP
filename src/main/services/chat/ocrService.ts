import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Worker } from 'tesseract.js'

const require = createRequire(import.meta.url)
const idleMs = 2 * 60_000
let worker: Worker | undefined
let idle: ReturnType<typeof setTimeout> | undefined
let queue = Promise.resolve()

async function loadWorker(): Promise<Worker> {
  const { createWorker, OEM } = await import('tesseract.js')
  const languages = ['chi_sim', 'eng']
  const models = await mkdtemp(path.join(tmpdir(), 'moechat-ocr-'))
  try {
    await Promise.all(
      languages.map(async (code) => {
        const name = code + '.traineddata.gz'
        const directory = path.dirname(
          require.resolve('@tesseract.js-data/' + code + '/package.json')
        )
        await copyFile(path.join(directory, '4.0.0_best_int', name), path.join(models, name))
      })
    )
    return await createWorker(languages.join('+'), OEM.LSTM_ONLY, {
      langPath: models,
      cacheMethod: 'none',
      errorHandler: () => {}
    })
  } finally {
    await rm(models, { recursive: true, force: true })
  }
}

export function recognizeImage(image: string, signal: AbortSignal): Promise<string> {
  const task = queue.then(async () => {
    signal.throwIfAborted()
    clearTimeout(idle)
    try {
      worker ??= await loadWorker()
      signal.throwIfAborted()
      const { data } = await worker.recognize(Buffer.from(image.split(',').at(-1) ?? '', 'base64'))
      signal.throwIfAborted()
      return data.text.trim().replace(/(?<=\p{Script=Han})[ \t]+(?=\p{Script=Han})/gu, '')
    } finally {
      idle = setTimeout(() => {
        const current = worker
        worker = undefined
        void current?.terminate()
      }, idleMs)
      idle.unref()
    }
  })
  queue = task.then(
    () => undefined,
    () => undefined
  )
  return task
}
