import { access, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { Tokenizer } from '@huggingface/tokenizers'
import { Tensor } from 'onnxruntime-node'
import Nzh from 'nzh'
import { Converter } from 'opencc-js/t2cn'
import { pinyin } from 'pinyin-pro'
import type { Kanji2Koe } from 'kanji2koe-openjtalk'
import { GenieEnglish, normalizeGenieEnglish } from './genieEnglish'
import { japanesePhones } from './genieJapanese'
import { openGenieGraph, type TextFeatures } from './genieGraphs'
import { genieSymbols } from './genieSymbols'

const bertWidth = 1024
const symbols = new Map(genieSymbols.map((symbol, index) => [symbol, index]))
const interjections = new Map([
  ['嗯', 'en4'],
  ['呣', 'mu2']
])
const punctuation = new Map(
  Object.entries({
    '：': ',',
    '；': ',',
    '，': ',',
    '。': '.',
    '！': '!',
    '？': '?',
    '\n': '.',
    '·': ',',
    '、': ',',
    $: '.',
    '/': ',',
    '—': '-',
    '~': '…',
    '～': '…',
    ';': ',',
    ':': ','
  })
)
const voiceLanguages = new Map([
  ...['zh', 'chinese', 'zh-cn', 'zh-tw', 'zh-hans', 'zh-hant'].map((lang) => [lang, 'zh'] as const),
  ...['en', 'english', 'eng', 'en-us', 'en-gb'].map((lang) => [lang, 'en'] as const),
  ...['ja', 'ja-jp', 'jp', 'japanese', 'nihongo'].map((lang) => [lang, 'ja'] as const),
  ...['hybrid', 'hybrid-zh-en', 'hybrid-en-zh', 'hybrid-chinese-english'].map(
    (lang) => [lang, 'hybrid'] as const
  )
])

export function nativeLanguage(language: string): 'zh' | 'en' | 'ja' | 'hybrid' | undefined {
  return voiceLanguages.get(language.toLowerCase())
}

export class UnsupportedGenieInput extends Error {}

export function splitGenieText(text: string): string[] {
  const blocks = text.replaceAll('\n', '').split(/((?:——|[。！？…!?.，、；：,;:“”‘’"'])+)/u)
  const sentences: string[] = []
  let current = ''
  let width = 0
  for (const [index, block] of blocks.entries()) {
    current += block
    if (index % 2 === 0) {
      for (const char of block) width += char.charCodeAt(0) < 128 ? 1 : 2
    } else if (width >= (/[。！？…!?.]/u.test(block) ? 5 : 40)) {
      sentences.push(current.trim())
      current = ''
      width = 0
    }
  }
  const remainder = current.trim()
  if (width && remainder) sentences.push(remainder)
  else if (remainder && sentences.length) sentences[sentences.length - 1] += remainder
  return sentences
}

function sequence(ids: number[]): Tensor {
  return new Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length])
}

function features(ids: number[], bert = new Float32Array(ids.length * bertWidth)): TextFeatures {
  return { sequence: sequence(ids), bert: new Tensor('float32', bert, [ids.length, bertWidth]) }
}

type RobertaModel = { tokenizer: Tokenizer; parts: string[]; output?: string }

export class GenieText {
  private readonly simplify = Converter({ from: 't', to: 'cn' })
  private chineseMap?: Map<string, string>
  private englishMap?: Map<string, string[]>
  private englishModel?: GenieEnglish
  private japanese?: Kanji2Koe
  private roberta?: RobertaModel

  constructor(
    private readonly directory: string,
    private readonly threads: number,
    private readonly variant: string,
    private readonly requireBert: boolean
  ) {}

  async encode(text: string, locale: string, checkCancelled: () => void): Promise<TextFeatures> {
    const language = nativeLanguage(locale)
    if (!language) throw new UnsupportedGenieInput('此语音语言暂不支持 TypeScript 推理')
    if (language === 'en') return this.english(text)
    if (language === 'ja') {
      this.japanese ??= await (await import('kanji2koe-openjtalk')).load()
      const ids = japanesePhones(this.japanese, text).flatMap((phone) => {
        const id = symbols.get(phone)
        return id === undefined ? [] : [id]
      })
      return features(ids)
    }
    if (language === 'zh' && !/[a-z]/i.test(text)) return this.chinese(text, checkCancelled)
    const chunks = (text.match(/[a-z]+(?:['-][a-z]+)*|[^a-z]+/gi) ?? []).filter((chunk) =>
      chunk.trim()
    )
    const parts: TextFeatures[] = []
    for (const chunk of chunks) {
      checkCancelled()
      parts.push(
        await (/^[a-z]/i.test(chunk) ? this.english(chunk) : this.chinese(chunk, checkCancelled))
      )
    }
    const count = parts.reduce((length, part) => length + part.sequence.size, 0)
    const ids = new BigInt64Array(count)
    const embeddings = new Float32Array(count * bertWidth)
    let offset = 0
    for (const part of parts) {
      ids.set(part.sequence.data as BigInt64Array, offset)
      embeddings.set(part.bert.data as Float32Array, offset * bertWidth)
      offset += part.sequence.size
    }
    return {
      sequence: new Tensor('int64', ids, [1, count]),
      bert: new Tensor('float32', embeddings, [count, bertWidth])
    }
  }

  private async english(text: string): Promise<TextFeatures> {
    const directory = path.join(this.directory, 'G2P', 'EnglishG2P')
    if (!this.englishMap) {
      const files = await Promise.all(
        ['cmudict-fast.rep', 'engdict-hot.rep'].map((file) =>
          readFile(path.join(directory, file), 'utf8')
        )
      )
      this.englishMap = new Map()
      for (const file of files) {
        for (const line of file.split(/\r?\n/)) {
          const [word, ...phones] = line.trim().split(/\s+/)
          if (word && phones.length && !word.startsWith(';;;'))
            this.englishMap.set(word.toLowerCase(), phones)
        }
      }
    }
    const ids: number[] = []
    for (const word of normalizeGenieEnglish(text).match(/[a-z]+(?:['-][a-z]+)*|[^\w\s]/gi) ?? []) {
      const key = word.toLowerCase()
      let phones = /[a-z]/i.test(word) ? this.englishMap.get(key) : [punctuation.get(word) ?? word]
      if (!phones) {
        this.englishModel ??= await GenieEnglish.load(directory)
        phones = this.englishModel.predict(key)
      }
      for (const phone of phones) {
        const id = symbols.get(phone === "'" ? '-' : phone)
        if (id !== undefined) ids.push(id)
      }
    }
    return features(ids)
  }

  private async chinese(text: string, checkCancelled: () => void): Promise<TextFeatures> {
    if (!this.chineseMap) {
      const file = await readFile(
        path.join(this.directory, 'G2P', 'ChineseG2P', 'opencpop-strict.txt'),
        'utf8'
      )
      this.chineseMap = new Map(
        file
          .trim()
          .split(/\r?\n/)
          .map((line) => {
            const [key, phones] = line.trim().split('\t')
            return [key, phones]
          })
      )
    }
    const clean = this.simplify(text.normalize('NFKC').replaceAll('...', '…'))
      .replace(/\d+(?:\.\d+)?/g, (digits) => Nzh.cn.encodeS(digits))
      .replace(/./gsu, (char) => punctuation.get(char) ?? char)
      .replace(/[^\u4e00-\u9fa5!?…,.\-]/gu, '')
      .replace(/([!?…,.\-])\1+/gu, '$1')
    if (!clean) return features([])
    const readings = pinyin(clean, { type: 'array', toneType: 'num', v: true, toneSandhi: true })
    const ids: number[] = []
    const counts: number[] = []
    for (const [i, char] of [...clean].entries()) {
      if (/[!?…,.\-]/u.test(char)) {
        ids.push(symbols.get(char)!)
        counts.push(1)
        continue
      }
      const pronunciation = interjections.get(char) ?? readings[i]
      const match = /^([a-z]+)([0-5])?$/.exec(pronunciation ?? '')
      const phones = match && this.chineseMap.get(match[1])
      if (!phones || !match) throw new UnsupportedGenieInput('找不到汉字的 Genie‑TTS 音素 ' + char)
      const [initial, final] = phones.split(' ')
      const tone = Number(match[2]) || 5
      const pair = [symbols.get(initial), symbols.get(final + tone)]
      if (pair[0] === undefined || pair[1] === undefined) {
        throw new UnsupportedGenieInput('不支持的 Genie‑TTS 音素 ' + pronunciation)
      }
      ids.push(pair[0], pair[1])
      counts.push(2)
    }
    const bert = await this.encodeBert(clean, ids.length, counts, checkCancelled)
    return features(ids, bert)
  }

  private async loadRoberta(): Promise<RobertaModel | undefined> {
    const variants: Record<string, string[]> = {
      fp32: ['RoBERTa.onnx', 'model.onnx'],
      'fp32-external': ['model_fp32_external.onnx'],
      'fp32-split': ['model_fp32_split.json'],
      fp16: ['model_fp16.onnx'],
      int8: ['model_int8.onnx'],
      'int8-split': ['model_int8_split.json']
    }
    const layers = /^int8-layers-([0-9]+(?:[-_][0-9]+)*)$/.exec(this.variant)
    const candidates =
      this.variant === 'auto'
        ? ['int8-split', 'int8', 'fp16', 'fp32-split', 'fp32-external', 'fp32'].flatMap(
            (variant) => variants[variant]
          )
        : layers
          ? ['model_int8_layers_' + layers[1].replaceAll('-', '_') + '.onnx']
          : variants[this.variant]
    if (!candidates) throw new Error('Genie‑TTS RoBERTa 模型类型无效')
    const directories = await readdir(this.directory, { withFileTypes: true })
    const models: { directory: string; model: string; tokenizerFile: string }[] = []
    for (const entry of directories) {
      if (!entry.isDirectory() || !/roberta/i.test(entry.name)) continue
      const directory = path.join(this.directory, entry.name)
      const files = new Set(await readdir(directory))
      const model = candidates.find((file) => files.has(file))
      if (!model) continue
      const tokenizerPath = files.has('tokenizer.json')
        ? 'tokenizer.json'
        : 'roberta_tokenizer/tokenizer.json'
      const tokenizerFile = path.join(directory, tokenizerPath)
      if (
        !(await access(tokenizerFile).then(
          () => true,
          () => false
        ))
      )
        continue
      models.push({ directory, model, tokenizerFile })
    }
    models.sort((left, right) => candidates.indexOf(left.model) - candidates.indexOf(right.model))
    const selected = models[0]
    if (selected) {
      const { directory, model, tokenizerFile } = selected
      const tokenizer = new Tokenizer(JSON.parse(await readFile(tokenizerFile, 'utf8')), {})
      if (!model.endsWith('.json')) return { tokenizer, parts: [path.join(directory, model)] }
      const plan: { parts: string[]; outputs: string[] } = JSON.parse(
        await readFile(path.join(directory, model), 'utf8')
      )
      if (
        !plan.parts?.length ||
        !plan.outputs?.length ||
        plan.parts.some((part) => path.basename(part) !== part)
      ) {
        throw new Error('Genie‑TTS RoBERTa 分段清单无效')
      }
      return {
        tokenizer,
        parts: plan.parts.map((part) => path.join(directory, part)),
        output: plan.outputs[0]
      }
    }
    if (this.requireBert) throw new Error('缺少 Genie‑TTS RoBERTa 模型 ' + this.variant)
    return undefined
  }

  private async encodeBert(
    text: string,
    phones: number,
    counts: number[],
    checkCancelled: () => void
  ): Promise<Float32Array<ArrayBuffer>> {
    this.roberta ??= await this.loadRoberta()
    const model = this.roberta
    const expanded = new Float32Array(phones * bertWidth)
    if (!model) return expanded
    const { ids, attention_mask: mask } = model.tokenizer.encode(text)
    let values: Record<string, Tensor> = {
      input_ids: sequence(ids),
      attention_mask: sequence(mask),
      token_type_ids: sequence(new Array(ids.length).fill(0)),
      repeats: new Tensor('int64', BigInt64Array.from(counts, BigInt), [counts.length])
    }
    let output: Tensor | undefined
    for (const part of model.parts) {
      checkCancelled()
      const session = await openGenieGraph(part, this.threads)
      try {
        const feeds = Object.fromEntries(session.inputNames.map((name) => [name, values[name]]))
        const result = await session.run(feeds)
        values = { ...values, ...result }
        output = values[model.output ?? session.outputNames[0]]
      } finally {
        await session.release()
      }
    }
    if (output?.type !== 'float32' || output.size % bertWidth)
      throw new Error('Genie‑TTS RoBERTa 特征尺寸无效')
    const data = output.data as Float32Array
    const rows = output.size / bertWidth
    if (rows === phones) {
      expanded.set(data)
      return expanded
    }
    const start = rows === counts.length + 2 ? 1 : 0
    if (rows - start * 2 !== counts.length) throw new Error('Genie‑TTS RoBERTa 特征无法对齐音素')
    let offset = 0
    for (const [i, count] of counts.entries()) {
      const vector = data.subarray((start + i) * bertWidth, (start + i + 1) * bertWidth)
      for (let repeat = 0; repeat < count; repeat++, offset += bertWidth)
        expanded.set(vector, offset)
    }
    return expanded
  }
}
