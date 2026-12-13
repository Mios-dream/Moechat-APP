import { readFile } from 'node:fs/promises'
import path from 'node:path'
import AdmZip from 'adm-zip'

const letters = '<pad> <unk> </s> a b c d e f g h i j k l m n o p q r s t u v w x y z'.split(' ')
const phones =
  '<pad> <unk> <s> </s> AA0 AA1 AA2 AE0 AE1 AE2 AH0 AH1 AH2 AO0 AO1 AO2 AW0 AW1 AW2 AY0 AY1 AY2 B CH D DH EH0 EH1 EH2 ER0 ER1 ER2 EY0 EY1 EY2 F G HH IH0 IH1 IH2 IY0 IY1 IY2 JH K L M N NG OW0 OW1 OW2 OY0 OY1 OY2 P R S SH T TH UH0 UH1 UH2 UW UW0 UW1 UW2 V W Y Z ZH'.split(
    ' '
  )
const digits = 'zero one two three four five six seven eight nine'.split(' ')
const teens =
  'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
const decades = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const scales = ['', ' thousand', ' million', ' billion', ' trillion', ' quadrillion']

function readNumber(text: string): string {
  const [integer, fraction] = text.split('.')
  const parts = integer.match(/\d{1,3}(?=(?:\d{3})*$)/g) ?? ['0']
  const words: string[] = []
  if (parts.length > scales.length || /^0\d/.test(integer)) {
    words.push(...[...integer].map((digit) => digits[Number(digit)]))
  } else {
    for (const [index, part] of parts.entries()) {
      const value = Number(part)
      if (!value) continue
      const hundred = Math.floor(value / 100)
      const rest = value % 100
      if (hundred) words.push(digits[hundred], 'hundred')
      if (rest >= 20) words.push(decades[Math.floor(rest / 10)])
      if (rest >= 10 && rest < 20) words.push(teens[rest - 10])
      else if (rest % 10) words.push(digits[rest % 10])
      const scale = scales[parts.length - index - 1].trim()
      if (scale) words.push(scale)
    }
    if (!words.length) words.push('zero')
  }
  if (fraction) words.push('point', ...[...fraction].map((digit) => digits[Number(digit)]))
  return words.join(' ')
}

export function normalizeGenieEnglish(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replaceAll('’', "'")
    .replace(/\b[\d]+(?:,\d{3})+\b/g, (number) => number.replaceAll(',', ''))
    .replace(/[0-9]+(?:\.[0-9]+)?/g, (number) => ' ' + readNumber(number) + ' ')
}

function weights(zip: AdmZip, name: string): Float32Array {
  const bytes = zip.readFile(name + '.npy')
  if (!bytes || bytes[0] !== 0x93 || bytes.toString('ascii', 1, 6) !== 'NUMPY' || bytes[6] !== 1) {
    throw new Error('Genie-TTS 英文词外发音模型格式无效 ' + name)
  }
  const offset = 10 + bytes.readUInt16LE(8)
  const header = bytes.toString('ascii', 10, offset)
  if (!header.includes("'<f4'") || !header.includes('False') || (bytes.length - offset) % 4 !== 0) {
    throw new Error('Genie-TTS 英文发音模型权重不兼容 ' + name)
  }
  return new Float32Array(Uint8Array.from(bytes.subarray(offset)).buffer)
}

type Recurrent = {
  symbols: Float32Array
  input: Float32Array
  recurrent: Float32Array
  bias: Float32Array
  recurrentBias: Float32Array
}

function dot(matrix: Float32Array, offset: number, vector: Float32Array): number {
  let sum = 0
  for (let index = 0; index < vector.length; index++) sum += matrix[offset + index] * vector[index]
  return sum
}

function step(model: Recurrent, index: number, state: Float32Array): Float32Array<ArrayBuffer> {
  const width = state.length
  const inputWidth = model.input.length / (width * 3)
  const input = model.symbols.subarray(index * inputWidth, (index + 1) * inputWidth)
  const result = new Float32Array(width)
  for (let column = 0; column < width; column++) {
    const r = column
    const z = column + width
    const n = column + width * 2
    const reset =
      1 /
      (1 +
        Math.exp(
          -(
            dot(model.input, r * inputWidth, input) +
            model.bias[r] +
            dot(model.recurrent, r * width, state) +
            model.recurrentBias[r]
          )
        ))
    const update =
      1 /
      (1 +
        Math.exp(
          -(
            dot(model.input, z * inputWidth, input) +
            model.bias[z] +
            dot(model.recurrent, z * width, state) +
            model.recurrentBias[z]
          )
        ))
    const next = Math.tanh(
      dot(model.input, n * inputWidth, input) +
        model.bias[n] +
        reset * (dot(model.recurrent, n * width, state) + model.recurrentBias[n])
    )
    result[column] = (1 - update) * next + update * state[column]
  }
  return result
}

export class GenieEnglish {
  private readonly encoder: Recurrent
  private readonly decoder: Recurrent
  private readonly projection: Float32Array
  private readonly bias: Float32Array
  private readonly width: number

  private constructor(zip: AdmZip) {
    const recurrent = (prefix: string): Recurrent => ({
      symbols: weights(zip, prefix + '_emb'),
      input: weights(zip, prefix + '_w_ih'),
      recurrent: weights(zip, prefix + '_w_hh'),
      bias: weights(zip, prefix + '_b_ih'),
      recurrentBias: weights(zip, prefix + '_b_hh')
    })
    this.encoder = recurrent('enc')
    this.decoder = recurrent('dec')
    this.projection = weights(zip, 'fc_w')
    this.bias = weights(zip, 'fc_b')
    this.width = this.encoder.bias.length / 3
  }

  static async load(directory: string): Promise<GenieEnglish> {
    return new GenieEnglish(new AdmZip(await readFile(path.join(directory, 'checkpoint20.npz'))))
  }

  predict(word: string): string[] {
    let state = new Float32Array(this.width)
    for (const letter of [...word, '</s>'])
      state = step(this.encoder, Math.max(1, letters.indexOf(letter)), state)
    const result: string[] = []
    let token = phones.indexOf('<s>')
    for (let count = 0; count < 20; count++) {
      state = step(this.decoder, token, state)
      let score = -Infinity
      for (let index = 0; index < phones.length; index++) {
        const candidate = dot(this.projection, index * this.width, state) + this.bias[index]
        if (candidate > score) {
          score = candidate
          token = index
        }
      }
      const phone = phones[token]
      if (phone === '</s>') break
      result.push(phone === '<unk>' ? 'UNK' : phone)
    }
    return result
  }
}
