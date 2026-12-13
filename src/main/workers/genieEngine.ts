import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { Tensor, type InferenceSession } from 'onnxruntime-node'
import sherpa from 'sherpa-onnx-node'
import type { GenieInference } from '../services/chat/genieSpeech'
import {
  GenieGraphs,
  openGenieGraph,
  readVoiceGraphs,
  type TextFeatures,
  type VoiceReference
} from './genieGraphs'
import { GenieText, nativeLanguage, splitGenieText, UnsupportedGenieInput } from './genieText'

export type GenieSettings = {
  data_dir: string
  ort_intra_op_threads: number
  roberta_variant: string
  require_bert: boolean
  split_sentence: boolean
  reference_audio_cache_size: number
  low_memory_mode: boolean
  unload_after_inference: boolean
  character_cache_size: number
}

const sampleRate = 32_000

async function readReference(file: string): Promise<Float32Array> {
  const extension = path.extname(file).toLowerCase()
  const codec = await (async () => {
    switch (extension) {
      case '.wav':
        return (await import('@audio/decode-wav/audio')).wav
      case '.flac':
        return (await import('@audio/decode-flac/audio')).flac
      case '.ogg':
        return (await import('@audio/decode-vorbis/audio')).vorbis
      case '.aif':
      case '.aiff':
        return (await import('@audio/decode-aiff/audio')).aiff
      default:
        throw new UnsupportedGenieInput('不支持的 Genie-TTS 参考音频格式 ' + extension)
    }
  })()
  const { sampleRate: rate, channelData } = await codec.decode(await readFile(file))
  if (!Number.isInteger(rate) || rate <= 0 || !channelData[0]?.length) {
    throw new Error('Genie-TTS 参考音频采样无效')
  }
  const mono = new Float32Array(channelData[0].length)
  for (const channel of channelData) {
    if (channel.length !== mono.length) throw new Error('Genie-TTS 参考音频通道长度不一致')
    for (let frame = 0; frame < mono.length; frame++)
      mono[frame] += channel[frame] / channelData.length
  }
  const samples =
    rate === sampleRate ? mono : new sherpa.LinearResampler(rate, sampleRate).flush(mono)
  const padded = new Float32Array(samples.length + sampleRate * 0.3)
  padded.set(samples)
  return padded
}

async function infer(
  file: string,
  feeds: InferenceSession.FeedsType,
  threads: number
): Promise<Tensor[]> {
  const session = await openGenieGraph(file, threads)
  try {
    const result = await session.run(feeds)
    return session.outputNames.map((name) => result[name])
  } finally {
    await session.release()
  }
}

export class GenieEngine {
  private readonly references = new Map<string, VoiceReference>()
  private readonly voices = new Map<string, GenieGraphs>()
  private readonly frontend: GenieText
  private readonly directory: string

  constructor(
    root: string,
    private readonly settings: GenieSettings
  ) {
    this.directory = path.resolve(root, settings.data_dir)
    this.frontend = new GenieText(
      this.directory,
      settings.ort_intra_op_threads,
      settings.roberta_variant,
      settings.require_bert
    )
  }

  async release(): Promise<void> {
    this.references.clear()
    const voices = [...this.voices.values()]
    this.voices.clear()
    await Promise.all(voices.map((voice) => voice.release()))
  }

  async generate(
    input: GenieInference,
    checkCancelled: () => void
  ): Promise<Uint8Array<ArrayBuffer>> {
    checkCancelled()
    if (!nativeLanguage(input.text_lang) || !nativeLanguage(input.prompt_lang)) {
      throw new UnsupportedGenieInput('尚未迁移此语音语言的发音转换')
    }
    const threads = this.settings.ort_intra_op_threads
    const texts = this.settings.split_sentence ? splitGenieText(input.text) : [input.text]
    if (!texts.length) return new Uint8Array()
    const voice = await readVoiceGraphs(input.model_dir)
    const modelKey = JSON.stringify(
      await Promise.all(
        Object.values(voice)
          .filter((file): file is string => Boolean(file))
          .map(async (file) => {
            const metadata = await stat(file)
            return [file, metadata.size, metadata.mtimeMs]
          })
      )
    )
    const chunks: Uint8Array[] = []
    let model = this.voices.get(modelKey)
    try {
      const reference = await this.prepareReference(input, voice.prompt, checkCancelled)
      const encoded: TextFeatures[] = []
      for (const text of texts) {
        checkCancelled()
        const features = await this.frontend.encode('。' + text, input.text_lang, checkCancelled)
        if (features.sequence.size) encoded.push(features)
      }
      if (!encoded.length) return new Uint8Array()
      if (!model) {
        while (this.voices.size >= Math.max(1, this.settings.character_cache_size)) {
          const [key, previous] = this.voices.entries().next().value!
          this.voices.delete(key)
          await previous.release()
        }
        checkCancelled()
        model = await GenieGraphs.load(voice, threads)
      }
      this.voices.delete(modelKey)
      this.voices.set(modelKey, model)
      for (const features of encoded) {
        const pcm = await model.synthesize(reference, features, checkCancelled)
        chunks.push(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength))
      }
      checkCancelled()
      const result = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0))
      let offset = 0
      for (const chunk of chunks) {
        result.set(chunk, offset)
        offset += chunk.byteLength
      }
      return result
    } finally {
      if (this.settings.low_memory_mode || this.settings.unload_after_inference) {
        this.voices.delete(modelKey)
        await model?.release()
      }
      if (this.settings.unload_after_inference) this.references.clear()
    }
  }

  private async prepareReference(
    input: GenieInference,
    prompt: string | undefined,
    checkCancelled: () => void
  ): Promise<VoiceReference> {
    const audioFile = await stat(input.ref_audio_path)
    const model = prompt ? await stat(prompt) : undefined
    const key = JSON.stringify([
      input.ref_audio_path,
      audioFile.size,
      audioFile.mtimeMs,
      input.prompt_lang,
      input.prompt_text,
      prompt,
      model?.mtimeMs
    ])
    const cached = this.references.get(key)
    if (cached) {
      this.references.delete(key)
      this.references.set(key, cached)
      return cached
    }
    const audio = await readReference(input.ref_audio_path)
    const features = await this.frontend.encode(
      input.prompt_text,
      input.prompt_lang,
      checkCancelled
    )
    if (!features.sequence.size) throw new Error('参考音频转写缺少有效语音内容')
    checkCancelled()
    const pcm32 = new Tensor('float32', audio, [1, audio.length])
    const samples16 = new sherpa.LinearResampler(sampleRate, 16_000).flush(audio)
    const pcm16 = new Tensor('float32', samples16, [1, samples16.length])
    const threads = this.settings.ort_intra_op_threads
    const hubert = path.join(this.directory, 'chinese-hubert-base', 'chinese-hubert-base.onnx')
    const [ssl] = await infer(hubert, { input_values: pcm16 }, threads)
    let conditioning: InferenceSession.FeedsType = { ref_audio: pcm32 }
    if (prompt) {
      checkCancelled()
      const [speaker] = await infer(
        path.join(this.directory, 'speaker_encoder.onnx'),
        { waveform: pcm16 },
        threads
      )
      const [ge, ge_advanced] = await infer(prompt, { ref_audio: pcm32, sv_emb: speaker }, threads)
      conditioning = { ge, ge_advanced }
    }
    const reference = { ...features, ssl, conditioning }
    this.references.set(key, reference)
    while (this.references.size > this.settings.reference_audio_cache_size) {
      this.references.delete(this.references.keys().next().value!)
    }
    return reference
  }
}
