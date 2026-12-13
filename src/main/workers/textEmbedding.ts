import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Tokenizer } from '@huggingface/tokenizers'
import { InferenceSession, Tensor } from 'onnxruntime-node'

export const embeddingDimension = 512
const maxTokens = 100
const batchSize = 16

export class TextEmbedding {
  private model?: Promise<{ tokenizer: Tokenizer; session: InferenceSession }>
  private idle?: NodeJS.Timeout
  private active = 0

  constructor(private readonly directory: string) {}

  private async load() {
    const tokenizer = new Tokenizer(
      JSON.parse(await readFile(path.join(this.directory, 'tokenizer.json'), 'utf8')),
      {}
    )
    const session = await InferenceSession.create(
      path.toNamespacedPath(path.join(this.directory, 'onnx', 'model_quantized.onnx')),
      {
        executionProviders: ['cpu'],
        intraOpNumThreads: 4,
        enableCpuMemArena: false,
        extra: { session: { intra_op: { allow_spinning: '0' } } }
      }
    )
    return { tokenizer, session }
  }

  async encode(texts: readonly string[]): Promise<Float32Array<ArrayBuffer>[]> {
    if (!texts.length) return []
    clearTimeout(this.idle)
    this.active++
    try {
      return await this.encodeBatch(texts)
    } finally {
      this.active--
      if (this.active === 0 && this.model) {
        this.idle = setTimeout(() => {
          const model = this.model
          this.model = undefined
          void model
            ?.then(({ session }) => session.release())
            .catch((error) => {
              console.warn('[BGE] 释放推理会话失败:', error)
            })
        }, 60_000)
        this.idle.unref()
      }
    }
  }

  private async encodeBatch(texts: readonly string[]): Promise<Float32Array<ArrayBuffer>[]> {
    this.model ??= this.load().catch((error) => {
      this.model = undefined
      throw error
    })
    const { session, tokenizer } = await this.model
    const vectors: Float32Array<ArrayBuffer>[] = []
    const cls = tokenizer.token_to_id('[CLS]')!
    const sep = tokenizer.token_to_id('[SEP]')!
    for (let start = 0; start < texts.length; start += batchSize) {
      const batch = texts
        .slice(start, start + batchSize)
        .map((text) => [
          cls,
          ...tokenizer.encode(text, { add_special_tokens: false }).ids.slice(0, maxTokens - 2),
          sep
        ])
      const width = Math.max(...batch.map((tokens) => tokens.length))
      const dims = [batch.length, width]
      const input = new BigInt64Array(batch.length * width)
      const mask = new BigInt64Array(input.length)
      for (const [row, tokens] of batch.entries()) {
        for (const [column, token] of tokens.entries()) {
          input[row * width + column] = BigInt(token)
          mask[row * width + column] = 1n
        }
      }
      const { last_hidden_state: output } = await session.run(
        {
          input_ids: new Tensor('int64', input, dims),
          attention_mask: new Tensor('int64', mask, dims),
          token_type_ids: new Tensor('int64', new BigInt64Array(input.length), dims)
        },
        ['last_hidden_state']
      )
      if (output.type !== 'float32' || output.dims[2] !== embeddingDimension)
        throw new Error('BGE 模型向量尺寸无效')
      const hidden = output.data as Float32Array
      for (let row = 0; row < batch.length; row++) {
        const offset = row * width * embeddingDimension
        const vector = hidden.slice(offset, offset + embeddingDimension)
        let sum = 0
        for (const value of vector) sum += value * value
        const norm = Math.max(Math.sqrt(sum), 1e-12)
        for (let i = 0; i < vector.length; i++) vector[i] /= norm
        vectors.push(vector)
      }
    }
    return vectors
  }
}
