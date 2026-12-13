import { Worker } from 'node:worker_threads'
import aiWorker from '../../workers/aiWorker?modulePath'
import type { LocalRequest, LocalResult } from '../../workers/localInferenceTypes'
import { resolveBundledRuntimeDir } from '../../utils/pathResolve'

let worker: Worker | undefined
let sequence = 0
const pending = new Map<number, { resolve(value: LocalResult): void; reject(error: Error): void }>()

function getWorker(root: string): Worker {
  if (worker) return worker
  const current = new Worker(aiWorker, {
    workerData: { root, bundled: resolveBundledRuntimeDir() }
  })
  worker = current
  current.on('message', ({ id, value, error }) => {
    const request = pending.get(id)
    if (typeof error === 'string') request?.reject(new Error(error))
    else request?.resolve(value)
  })
  const close = (error: Error): void => {
    if (worker !== current) return
    worker = undefined
    for (const request of pending.values()) request.reject(error)
  }
  current.on('error', close)
  current.once('exit', (code) => close(new Error('本地推理线程已退出（' + code + '）')))
  current.unref()
  return current
}

export function localInference<T extends LocalResult>(
  root: string,
  input: LocalRequest,
  signal: AbortSignal
): Promise<T> {
  signal.throwIfAborted()
  const current = getWorker(root)
  const id = ++sequence
  return new Promise((resolve, reject) => {
    const cleanup = (): void => {
      signal.removeEventListener('abort', abort)
      pending.delete(id)
      if (!pending.size) current.unref()
    }
    const abort = (): void => {
      cleanup()
      reject(signal.reason)
    }
    pending.set(id, {
      resolve: (value) => {
        cleanup()
        resolve(value as T)
      },
      reject: (error) => {
        cleanup()
        reject(error)
      }
    })
    current.ref()
    signal.addEventListener('abort', abort, { once: true })
    try {
      current.postMessage({ id, input })
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}
