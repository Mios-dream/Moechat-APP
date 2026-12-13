import { realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import type { AssistantInfo } from '@shared/types/assistantTypes'

export interface GenieInference {
  character: string
  model_dir: string
  ref_audio_path: string
  text: string
  text_lang: string
  prompt_text: string
  prompt_lang: string
  settings: unknown
}

async function resolveVoiceAsset(
  directories: string[],
  value: string,
  directory: boolean
): Promise<string> {
  for (const root of directories) {
    const candidate = path.resolve(root, value)
    if (!candidate.startsWith(root + path.sep)) continue
    try {
      const [physicalRoot, file] = await Promise.all([realpath(root), realpath(candidate)])
      if (!file.startsWith(physicalRoot + path.sep)) continue
      const entry = await stat(file)
      if (directory ? entry.isDirectory() : entry.isFile()) return file
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error
    }
  }
  throw new Error('找不到语音资源 ' + value)
}

export async function prepareGenieInference(
  root: string,
  bundledRoot: string,
  assistant: AssistantInfo,
  message: string,
  settings: unknown
): Promise<GenieInference | null> {
  const text = message.replace(/\(.*?\)|（.*?）|【.*?】|\[.*?\]|\{.*?\}/g, '').trim()
  const voice = assistant.gsvSetting
  const model = voice.genieModelDir?.trim()
  const reference = voice.refAudioPath.trim()
  if (!text || !model || !reference) return null

  const assets = path.join(root, 'data', 'agents', assistant.name, 'assets')
  const shared = path.join(bundledRoot, 'data', 'resources')
  const [modelDir, audioFile] = await Promise.all([
    resolveVoiceAsset([path.join(assets, 'models'), shared], model, true),
    resolveVoiceAsset([path.join(assets, 'audio'), shared], reference, false)
  ])
  return {
    character: assistant.name,
    model_dir: modelDir,
    ref_audio_path: audioFile,
    text,
    text_lang: voice.textLang || 'zh',
    prompt_text: voice.promptText,
    prompt_lang: voice.promptLang || voice.textLang || 'zh',
    settings
  }
}

export function encodeSpeechWav(pcm: Uint8Array): ArrayBuffer {
  const rate = 32_000
  if (pcm.length % 2 !== 0) throw new Error('语音推理返回了无效的 PCM 数据')
  const wav = new ArrayBuffer(44 + pcm.length)
  const header = Buffer.from(wav, 0, 44)
  header.write('RIFF', 0)
  header.writeUInt32LE(pcm.length + 36, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  new Uint8Array(wav, 44).set(pcm)
  return wav
}
