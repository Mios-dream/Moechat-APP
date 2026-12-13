import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { InferenceSession, Tensor } from 'onnxruntime-node'

const cacheIndex = 'genie_kv_index'
const decodeLimit = 500
const graphs = ['encoder', 'first_decoder', 'decoder', 'vits'] as const

export type VoiceGraphs = Record<(typeof graphs)[number], string> & { prompt?: string }
export type TextFeatures = { sequence: Tensor; bert: Tensor }
export type VoiceReference = TextFeatures & {
  ssl: Tensor
  conditioning: InferenceSession.FeedsType
}

export async function readVoiceGraphs(directory: string): Promise<VoiceGraphs> {
  const entries = new Set(await readdir(directory))
  if (!entries.has('voice.onnx.json')) {
    const voice = {
      encoder: 't2s_encoder_fp32.onnx',
      first_decoder: entries.has('t2s_first_stage_decoder_int8.onnx')
        ? 't2s_first_stage_decoder_int8.onnx'
        : 't2s_first_stage_decoder_fp32.onnx',
      decoder: entries.has('t2s_stage_decoder_int8.onnx')
        ? 't2s_stage_decoder_int8.onnx'
        : 't2s_stage_decoder_fp32.onnx',
      vits: 'vits_fp32.onnx'
    }
    return {
      encoder: path.join(directory, voice.encoder),
      first_decoder: path.join(directory, voice.first_decoder),
      decoder: path.join(directory, voice.decoder),
      vits: path.join(directory, voice.vits),
      prompt: entries.has('prompt_encoder_fp32.onnx')
        ? path.join(directory, 'prompt_encoder_fp32.onnx')
        : undefined
    }
  }
  const manifest: Record<string, unknown> = JSON.parse(
    await readFile(path.join(directory, 'voice.onnx.json'), 'utf8')
  )
  function file(key: string): string {
    const value = manifest[key]
    if (typeof value !== 'string' || !/^[^/\\:]+\.onnx$/i.test(value)) {
      throw new Error('无效的 Genie-TTS 模型文件名 ' + key)
    }
    return path.join(directory, value)
  }
  return {
    encoder: file('encoder'),
    first_decoder: file('first_decoder'),
    decoder: file('decoder'),
    vits: file('vits'),
    prompt: manifest.prompt == null ? undefined : file('prompt')
  }
}

export function openGenieGraph(file: string, threads: number): Promise<InferenceSession> {
  return InferenceSession.create(path.toNamespacedPath(file), {
    executionProviders: ['cpu'],
    graphOptimizationLevel: 'disabled',
    intraOpNumThreads: threads,
    enableCpuMemArena: false,
    enableMemPattern: false,
    extra: { session: { intra_op: { allow_spinning: '0' } } }
  })
}

function inputs(names: readonly string[], values: readonly Tensor[]): Record<string, Tensor> {
  if (names.length !== values.length) throw new Error('Genie-TTS 模型输入数量与导出定义不匹配')
  return Object.fromEntries(names.map((name, index) => [name, values[index]]))
}

function outputs(session: InferenceSession, values: InferenceSession.ReturnType): Tensor[] {
  return session.outputNames.map((name) => values[name])
}

class AppendCache {
  private readonly rows: number
  private readonly stride: number
  private readonly index = new BigInt64Array(1)
  private capacity: number
  private buffers: Float32Array[]

  constructor(private readonly initial: Tensor[]) {
    this.rows = initial[0].dims[0]
    this.stride = initial[0].dims.slice(1).reduce((size, dimension) => size * dimension, 1)
    this.capacity = this.rows + 64
    this.buffers = initial.map((tensor) => {
      if (tensor.type !== 'float32' || tensor.data.length !== this.rows * this.stride) {
        throw new Error('Genie-TTS KV 缓存张量格式无效')
      }
      const buffer = new Float32Array(this.capacity * this.stride)
      buffer.set(tensor.data as Float32Array)
      return buffer
    })
  }

  async step(
    session: InferenceSession,
    y: Tensor,
    embedding: Tensor,
    step: number
  ): Promise<Tensor[]> {
    const length = this.rows + step
    if (length === this.capacity) {
      this.capacity = Math.min(this.rows + decodeLimit, this.capacity * 2)
      this.buffers = this.buffers.map((previous) => {
        const buffer = new Float32Array(this.capacity * this.stride)
        buffer.set(previous)
        return buffer
      })
    }
    this.index[0] = BigInt(length)
    const cache = this.buffers.map(
      (buffer, index) =>
        new Tensor('float32', buffer.subarray(0, (length + 1) * this.stride), [
          length + 1,
          ...this.initial[index].dims.slice(1)
        ])
    )
    const feeds = inputs(
      session.inputNames.filter((name) => name !== cacheIndex),
      [y, embedding, ...cache]
    )
    feeds[cacheIndex] = new Tensor('int64', this.index, [1, 1])
    const fetches = Object.fromEntries(
      session.outputNames.map((name, i) => [name, cache[i - 3] ?? null])
    )
    const result = await session.run(feeds, fetches)
    return session.outputNames.slice(0, 3).map((name) => result[name])
  }
}

export class GenieGraphs {
  private constructor(private readonly sessions: InferenceSession[]) {}

  static async load(voice: VoiceGraphs, threads: number): Promise<GenieGraphs> {
    const model = new GenieGraphs([])
    try {
      for (const graph of graphs) model.sessions.push(await openGenieGraph(voice[graph], threads))
      return model
    } catch (error) {
      await model.release()
      throw error
    }
  }

  async release(): Promise<void> {
    await Promise.all(this.sessions.splice(0).map((session) => session.release()))
  }

  async synthesize(
    reference: VoiceReference,
    text: TextFeatures,
    checkCancelled: () => void
  ): Promise<Int16Array> {
    const [encoder, first, decoder, vits] = this.sessions
    checkCancelled()
    const encoded = await encoder.run({
      ref_seq: reference.sequence,
      ref_bert: reference.bert,
      text_seq: text.sequence,
      text_bert: text.bert,
      ssl_content: reference.ssl
    })
    let [y, embedding, ...past] = outputs(
      first,
      await first.run(inputs(first.inputNames, outputs(encoder, encoded)))
    )
    const append = decoder.inputNames.includes(cacheIndex) ? new AppendCache(past) : undefined
    if (append) past = []
    let step = 0
    for (; step < decodeLimit; step++) {
      checkCancelled()
      const next = append
        ? await append.step(decoder, y, embedding, step)
        : outputs(decoder, await decoder.run(inputs(decoder.inputNames, [y, embedding, ...past])))
      y = next[0]
      embedding = next[1]
      past = next.slice(3)
      if (next[2].data[0]) break
    }
    checkCancelled()
    if (y.type !== 'int64' || y.dims[0] !== 1 || !y.data.length) {
      throw new Error('Genie-TTS 解码返回了无效的语义序列')
    }
    const tokens = (y.data as BigInt64Array).slice(step === 0 ? 0 : -step)
    tokens[tokens.length - 1] = 0n
    const eos = tokens.findIndex((token) => token >= 1024n)
    const semantic = eos < 0 ? tokens : tokens.subarray(0, eos)
    if (!semantic.length) return new Int16Array()
    const output = await vits.run({
      text_seq: text.sequence,
      pred_semantic: new Tensor('int64', semantic, [1, 1, semantic.length]),
      ...reference.conditioning
    })
    const audio = output[vits.outputNames[0]]
    if (audio.type !== 'float32') throw new Error('Genie-TTS 声码器返回了无效的音频数据')
    const samples = audio.data as Float32Array
    let peak = 1
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
    return Int16Array.from(samples, (sample) => (sample / peak) * 32767)
  }
}
