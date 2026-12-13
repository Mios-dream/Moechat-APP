import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pinyin } from 'pinyin-pro'
import sherpa from 'sherpa-onnx-node'

const sampleRate = 16_000
const wakePreRoll = 3.5 * sampleRate
const wakePostRoll = 0.5 * sampleRate
const maxWakePostRoll = 1.5 * sampleRate
const wakeSilence = 0.25 * sampleRate
const minSpeechEnergy = 0.015 ** 2
const asrDirectory = 'sherpa-onnx-streaming-zipformer-ctc-zh-int8-2025-06-30'
const kwsDirectory = 'sherpa-onnx-kws-zipformer-zh-en-3M'
const modelsDir = process.argv[2]
const port = process.parentPort
const casual = {
  好无聊: 0.5,
  无聊: 0.3,
  没意思: 0.3,
  好累: 0.5,
  累了: 0.3,
  好烦: 0.4,
  烦死: 0.4,
  好开心: 0.5,
  开心: 0.2,
  难过: 0.4,
  哭了: 0.2,
  饿了: 0.5,
  困了: 0.4
}

type Stream = ReturnType<sherpa.KeywordSpotter['createStream']>
type Control =
  | { mode: 'background'; names: string[]; score: number; threshold: number }
  | { mode: 'conversation' }
let recognizer: sherpa.OnlineRecognizer | undefined
let recognizerTimer: NodeJS.Timeout | undefined
let vad: sherpa.Vad | undefined
let spotter: sherpa.KeywordSpotter | undefined
let stream: Stream | undefined
const recent = new Float32Array(wakePreRoll + maxWakePostRoll)
let recentEnd = 0
let recentSize = 0
let wake: { category: 'wake' | 'casual'; elapsed: number; silence: number } | undefined
let probabilities = new Map<string, number>()

function model(...names: string[]): string {
  const file = path.join(modelsDir, ...names)
  if (!existsSync(file)) throw new Error('缺少语音模型文件 ' + file)
  return path.toNamespacedPath(file)
}

function hasEnergy(samples: Float32Array): boolean {
  return (
    samples.reduce((sum, sample) => sum + sample * sample, 0) >= minSpeechEnergy * samples.length
  )
}

function recognize(samples: Float32Array): string {
  if (samples.length < 4800 || !hasEnergy(samples)) return ''
  recognizer ??= new sherpa.OnlineRecognizer({
    featConfig: { sampleRate, featureDim: 80 },
    modelConfig: {
      zipformer2Ctc: { model: model(asrDirectory, 'model.int8.onnx') },
      tokens: model(asrDirectory, 'tokens.txt'),
      provider: 'cpu',
      numThreads: 4
    }
  })
  clearTimeout(recognizerTimer)
  recognizerTimer = setTimeout(() => {
    recognizer = undefined
  }, 180_000)
  const asrStream = recognizer.createStream()
  asrStream.acceptWaveform({ samples, sampleRate })
  asrStream.acceptWaveform({ samples: new Float32Array(10560), sampleRate })
  asrStream.inputFinished()
  while (recognizer.isReady(asrStream)) recognizer.decode(asrStream)
  return recognizer.getResult(asrStream).text.trim()
}

function createSpotter({
  names,
  score,
  threshold
}: Extract<Control, { mode: 'background' }>): sherpa.KeywordSpotter {
  const tokenFile = model(kwsDirectory, 'tokens.txt')
  const tokens = new Set(
    readFileSync(tokenFile, 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split(/\s+/)[0])
  )
  const lexicon = new Map(
    readFileSync(model(kwsDirectory, 'en.phone'), 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const [word, ...phones] = line.trim().split(/\s+/)
        return [word.toUpperCase(), phones]
      })
  )
  probabilities = new Map(Object.entries(casual))
  for (const name of names) probabilities.set(name, 1)

  const lines = [...probabilities.keys()].flatMap((word) => {
    const parts = word.match(/[\u4e00-\u9fff]+|[^\u4e00-\u9fff\s]+/g) ?? []
    const phones = parts.flatMap((part) => {
      if (!/^[\u4e00-\u9fff]+$/.test(part)) return lexicon.get(part.toUpperCase()) ?? ['<unk>']
      return pinyin(part, { type: 'array', toneSandhi: false }).flatMap((syllable) => {
        const initial = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcswy])/.exec(syllable)?.[0] ?? ''
        return initial ? [initial, syllable.slice(initial.length)] : [syllable]
      })
    })
    if (!phones.length || phones.some((phone) => phone === '<unk>' || !tokens.has(phone))) return []
    return [phones.join(' ') + ' @' + word.trim().replace(/\s+/g, '_')]
  })

  const temp = mkdtempSync(path.join(tmpdir(), 'moechat-kws-'))
  try {
    const keywordsFile = path.join(temp, 'keywords.txt')
    const builtin = readFileSync(model(kwsDirectory, 'keywords.txt'), 'utf8').trim()
    writeFileSync(keywordsFile, [builtin, ...lines].join('\n') + '\n')
    return new sherpa.KeywordSpotter({
      featConfig: { sampleRate, featureDim: 80 },
      keywordsFile,
      keywordsScore: score,
      keywordsThreshold: threshold,
      modelConfig: {
        tokens: tokenFile,
        provider: 'cpu',
        numThreads: 1,
        transducer: {
          encoder: model(kwsDirectory, 'encoder-epoch-13-avg-2-chunk-8-left-64.int8.onnx'),
          decoder: model(kwsDirectory, 'decoder-epoch-13-avg-2-chunk-8-left-64.onnx'),
          joiner: model(kwsDirectory, 'joiner-epoch-13-avg-2-chunk-8-left-64.int8.onnx')
        }
      }
    })
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

function stop(): void {
  recentEnd = 0
  recentSize = 0
  wake = undefined
  vad = undefined
  stream = undefined
  spotter = undefined
}

function start(control: Control): void {
  stop()
  if (control.mode === 'conversation') {
    vad = new sherpa.Vad(
      {
        sampleRate,
        numThreads: 1,
        sileroVad: {
          model: model('silero_vad.onnx'),
          threshold: 0.5,
          minSilenceDuration: 0.3,
          minSpeechDuration: 0.3,
          maxSpeechDuration: 30,
          windowSize: 512
        }
      },
      35
    )
  } else {
    spotter = createSpotter(control)
    stream = spotter.createStream()
  }
}

function appendRecent(samples: Float32Array): void {
  const tail = Math.min(samples.length, recent.length - recentEnd)
  recent.set(samples.subarray(0, tail), recentEnd)
  recent.set(samples.subarray(tail), 0)
  recentEnd = (recentEnd + samples.length) % recent.length
  recentSize = Math.min(recent.length, recentSize + samples.length)
}

function wakeAudio(elapsed: number): Float32Array {
  const size = Math.min(recentSize, wakePreRoll + elapsed)
  const start = (recentEnd + recent.length - size) % recent.length
  if (start + size <= recent.length) return recent.subarray(start, start + size)
  const samples = new Float32Array(size)
  samples.set(recent.subarray(start))
  samples.set(recent.subarray(0, recentEnd), recent.length - start)
  return samples
}

function processAudio(samples: Float32Array): void {
  if (vad) {
    vad.acceptWaveform(samples)
    while (!vad.isEmpty()) {
      const segment = vad.front(false)
      const text = recognize(segment.samples)
      vad.pop()
      if (text) port.postMessage({ type: 'asr_result', text })
    }
    return
  }
  if (!spotter || !stream) return

  appendRecent(samples)
  if (wake) {
    wake.elapsed += samples.length
    wake.silence = hasEnergy(samples) ? 0 : wake.silence + samples.length
    if (
      wake.elapsed >= maxWakePostRoll ||
      (wake.elapsed >= wakePostRoll && wake.silence >= wakeSilence)
    ) {
      const { category, elapsed } = wake
      wake = undefined
      const text = recognize(wakeAudio(elapsed))
      if (text) port.postMessage({ type: 'asr_result', text, category })
    }
    return
  }
  stream.acceptWaveform({ samples, sampleRate })
  while (spotter.isReady(stream)) {
    spotter.decode(stream)
    const keyword = spotter.getResult(stream).keyword?.replaceAll('_', ' ')
    if (!keyword) continue
    spotter.reset(stream)
    const probability = probabilities.get(keyword) ?? 0
    if (probability > 0 && Math.random() <= probability) {
      wake = { category: probability === 1 ? 'wake' : 'casual', elapsed: 0, silence: 0 }
    }
    break
  }
}

port.on('message', ({ data }: { data: Control | Uint8Array | null }) => {
  try {
    if (data instanceof Uint8Array) {
      const pcm = new DataView(data.buffer, data.byteOffset, data.byteLength)
      const samples = new Float32Array(data.byteLength / 2)
      for (let i = 0; i < samples.length; i++) samples[i] = pcm.getInt16(i * 2, true) / 32768
      processAudio(samples)
    } else if (data) {
      start(data)
    } else {
      stop()
    }
  } catch (error) {
    port.postMessage({ type: 'error', message: (error as Error).message })
  }
})

port.postMessage({ type: 'open' })
