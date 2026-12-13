import type { Kanji2Koe } from 'kanji2koe-openjtalk'

const vowels = 'aiueo'
const mora = /([bcdfghjklmnprstvwxyz]*?)([aiueo])/y
const initialVariants = new Map([
  ['sy', 'sh'],
  ['ty', 'ch'],
  ['jy', 'j'],
  ['th', 't'],
  ['dh', 'd']
])

// jpreprocess supplies the reading and accent phrases. Adapt its romanized
// morae to the phonemes used by the GPT-SoVITS v2 voice model.
export function japanesePhones(converter: Kanji2Koe, text: string): string[] {
  const roman = converter.convertRoman(text.normalize('NFKC').replaceAll('%', 'パーセント'))
  const phones: string[] = []
  let vowel = ''
  let morae = 0
  for (let i = 0; i < roman.length; ) {
    const char = roman[i]
    const next = roman[i + 1]
    if (char === 'n' && next === 'n') {
      phones.push('N')
      i += 2
      morae++
      continue
    }
    if (char === next && /[kgsztdpbmfrcjh]/.test(char)) {
      phones.push('cl')
      i++
      morae++
      continue
    }
    mora.lastIndex = i
    const syllable = mora.exec(roman)
    if (syllable) {
      const consonant = syllable[1]
      vowel = syllable[2]
      const initial = initialVariants.get(consonant) ?? consonant
      if (consonant === 't' && vowel === 'i') phones.push('ch')
      else if (consonant === 't' && vowel === 'u') phones.push('ts')
      else if (consonant === 's' && vowel === 'i') phones.push('sh')
      else if (consonant === 'z' && vowel === 'i') phones.push('j')
      else if (initial) phones.push(initial)
      phones.push(vowel)
      i = mora.lastIndex
      morae++
      if (morae === 1 && /[a-z_-]/.test(roman[i] ?? '')) phones.push('[')
      continue
    }
    if (char === '-' && vowels.includes(vowel) && vowel) {
      phones.push(vowel)
      morae++
    } else if (char === "'") {
      phones.push(']')
    } else if (/[,.!?/]/.test(char)) {
      phones.push(char === '/' ? '#' : char)
      morae = 0
      vowel = ''
    }
    i++
  }
  return phones
}
