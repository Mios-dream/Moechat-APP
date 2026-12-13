import type { AssistantInfo } from '@shared/types/assistantTypes'
import { resolveBundledRuntimeDir, resolveRuntimeDir } from '../../utils/pathResolve'
import { readRuntimeConfig } from '../../config/runtimeConfig'
import { encodeSpeechWav, prepareGenieInference } from './genieSpeech'
import { synthesizeNative } from './nativeSpeech'

export async function synthesizeSpeech(
  assistant: AssistantInfo,
  text: string,
  signal?: AbortSignal
): Promise<ArrayBuffer | undefined> {
  const root = resolveRuntimeDir()
  const settings = (readRuntimeConfig(root).TTS as { genie: unknown }).genie
  const bundled = resolveBundledRuntimeDir()
  const input = await prepareGenieInference(root, bundled, assistant, text, settings)
  if (!input) return
  const deadline = AbortSignal.timeout(120_000)
  const cancellation = signal ? AbortSignal.any([signal, deadline]) : deadline
  const pcm = await synthesizeNative(bundled, input, cancellation)
  return pcm.length ? encodeSpeechWav(pcm) : undefined
}
