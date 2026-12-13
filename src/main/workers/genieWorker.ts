import { parentPort, workerData } from 'node:worker_threads'
import type { GenieInference } from '../services/chat/genieSpeech'
import { GenieEngine, type GenieSettings } from './genieEngine'

const port = parentPort!
let engine: GenieEngine | undefined
let configuration = ''
let queue = Promise.resolve()

port.on(
  'message',
  ({ id, input, abort }: { id: number; input: GenieInference; abort: SharedArrayBuffer }) => {
    const cancellation = new Int32Array(abort)
    const checkCancelled = (): void => {
      if (Atomics.load(cancellation, 0)) throw new Error('语音合成已取消')
    }
    queue = queue.then(async () => {
      try {
        checkCancelled()
        const settings = input.settings as GenieSettings
        const key = JSON.stringify(settings)
        if (!engine || configuration !== key) {
          await engine?.release()
          engine = new GenieEngine(workerData.root, settings)
          configuration = key
        }
        const pcm = await engine.generate(input, checkCancelled)
        port.postMessage({ id, pcm }, [pcm.buffer])
      } catch (error) {
        port.postMessage({ id, error: (error as Error).message })
      }
    })
  }
)
