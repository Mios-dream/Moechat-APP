import path from 'node:path'
import { parentPort, workerData } from 'node:worker_threads'
import { MotionEngine } from './motionEngine'
import { MemoryEngine } from './memoryEngine'
import { LoreEngine } from './loreEngine'
import type { LocalRequest } from './localInferenceTypes'
import { TextEmbedding } from './textEmbedding'

const root: string = workerData.root
const data = path.join(root, 'data')
const bundledData = path.join(workerData.bundled, 'data')
const embedding = new TextEmbedding(path.join(bundledData, 'models', 'bge-small-zh-v1.5-int8'))
const motion = new MotionEngine(path.join(bundledData, 'motion.db'), embedding)
const memory = new MemoryEngine(path.join(data, 'agents'), embedding)
const lore = new LoreEngine(root, embedding)
let queue = Promise.resolve()

async function execute(request: LocalRequest): Promise<unknown> {
  switch (request.type) {
    case 'motion':
      return motion.render(request.input)
    case 'memory':
      return memory.execute(request.assistant, request.action)
    case 'lore':
      return lore.search(request.query, request.depth, request.threshold)
    case 'lore-maintenance':
      return lore.inspect(request.action)
  }
}

parentPort!.on('message', (message: { id: number; input: LocalRequest }) => {
  queue = queue.then(async () => {
    try {
      parentPort!.postMessage({ id: message.id, value: await execute(message.input) })
    } catch (error) {
      parentPort!.postMessage({ id: message.id, error: (error as Error).message })
    }
  })
})
