import { Worker } from 'node:worker_threads'
import workerPath from '../../workers/genieWorker?modulePath'
import type { GenieInference } from './genieSpeech'
import type { GenieSettings } from '../../workers/genieEngine'

type Reply = { id: number; pcm: Uint8Array } | { id: number; error: string }

let worker: Worker | undefined
let idle: NodeJS.Timeout | undefined
let sequence = 0
const pending = new Map<number, { receive(reply: Reply): void; fail(error: Error): void }>()

function speechWorker(root: string): Worker {
  if (worker) return worker
  const current = new Worker(workerPath, { workerData: { root } })
  worker = current
  current.on('message', (message: Reply) => pending.get(message.id)?.receive(message))
  const fail = (error: Error): void => {
    if (worker !== current) return
    worker = undefined
    clearTimeout(idle)
    for (const request of pending.values()) request.fail(error)
  }
  current.once('error', fail)
  current.once('exit', (code) => fail(new Error('Genie-TTS 推理线程退出（' + code + '）')))
  current.unref()
  return current
}

export function synthesizeNative(
  root: string,
  input: GenieInference,
  signal: AbortSignal
): Promise<Uint8Array> {
  signal.throwIfAborted()
  clearTimeout(idle)
  const current = speechWorker(root)
  const { low_memory_mode, unload_after_inference } = input.settings as GenieSettings
  const id = ++sequence
  const abort = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)
  return new Promise((resolve, reject) => {
    const finish = (): void => {
      pending.delete(id)
      signal.removeEventListener('abort', cancel)
      if (worker !== current || pending.size) return
      current.unref()
      if (low_memory_mode || unload_after_inference) {
        idle = setTimeout(() => {
          worker = undefined
          void current.terminate()
        }, 45_000)
        idle.unref()
      }
    }
    const cancel = (): void => {
      Atomics.store(new Int32Array(abort), 0, 1)
      finish()
      reject(signal.reason)
    }
    const fail = (error: Error): void => {
      finish()
      reject(error)
    }
    pending.set(id, {
      receive(message) {
        finish()
        if ('error' in message) reject(new Error(message.error))
        else resolve(message.pcm)
      },
      fail
    })
    signal.addEventListener('abort', cancel, { once: true })
    current.ref()
    try {
      current.postMessage({ id, input, abort })
    } catch (error) {
      fail(error as Error)
    }
  })
}
