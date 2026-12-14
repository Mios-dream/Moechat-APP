import type { DesktopVoiceEvent, DesktopVoiceMode } from '@shared/types/desktopRuntime'
import { ChatManager } from '@renderer/chat/ChatManager'

export class VoicePipelineService {
  private static instance: VoicePipelineService | null = null
  // 音频采集相关
  private audioStream: MediaStream | null = null
  private audioContext: AudioContext | null = null
  private workletNode: AudioWorkletNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private captureStart?: { controller: AbortController; ready: Promise<void> }
  // 原生识别模型使用 16 kHz 单声道 PCM。
  private readonly TARGET_SAMPLE_RATE = 16000
  // 采集状态
  private _isCapturing = false
  private _isSessionActive = false

  private voiceState: 'closed' | 'opening' | 'open' = 'closed'
  private unsubscribeVoice?: () => void
  private voiceReconnectTimer: ReturnType<typeof setTimeout> | null = null
  private backgroundListening = false
  private transcription?: AbortController
  // 一次性语音转写（conversation 模式）, 用于处理对话模式的 ASR 结果
  private _transcribeResolve: ((text: string) => void) | null = null
  // 语音转写超时
  private _transcribeTimeout: ReturnType<typeof setTimeout> | null = null
  // VAD 分段的合并缓存
  private _transcribeBuffer: string[] = []
  // VAD 分段的防抖定时器
  private _transcribeFlushTimer: ReturnType<typeof setTimeout> | null = null

  static getInstance(): VoicePipelineService {
    if (!VoicePipelineService.instance) {
      VoicePipelineService.instance = new VoicePipelineService()
    }
    return VoicePipelineService.instance
  }

  get isCapturing(): boolean {
    return this._isCapturing
  }
  get isSessionActive(): boolean {
    return this._isSessionActive
  }

  /** 启动麦克风采集 */
  startCapture(): Promise<void> {
    if (this._isCapturing) return Promise.resolve()
    if (this.captureStart) return this.captureStart.ready
    const controller = new AbortController()
    const ready = this.initializeCapture(controller.signal).finally(() => {
      if (this.captureStart?.controller === controller) this.captureStart = undefined
    })
    this.captureStart = { controller, ready }
    return ready
  }

  private async initializeCapture(signal: AbortSignal): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: this.TARGET_SAMPLE_RATE
      }
    })
    let context: AudioContext | undefined
    try {
      signal.throwIfAborted()
      context = new AudioContext({ sampleRate: this.TARGET_SAMPLE_RATE })
      await this.initAudioWorklet(context)
      signal.throwIfAborted()
      const source = context.createMediaStreamSource(stream)
      const worklet = new AudioWorkletNode(context, 'voice-pipeline-processor')
      worklet.port.onmessage = (event) => {
        const f32 = event.data.audioData as Float32Array
        this.dispatchAudioFrame(f32)
      }
      source.connect(worklet)
      worklet.connect(context.destination)
      this.audioStream = stream
      this.audioContext = context
      this.source = source
      this.workletNode = worklet
      this._isCapturing = true
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop())
      if (context?.state !== 'closed') await context?.close().catch(() => undefined)
      throw error
    }
  }

  /** 停止麦克风采集 */
  async stopCapture(): Promise<void> {
    this.captureStart?.controller.abort(new Error('麦克风采集已停止'))
    this.captureStart = undefined
    this.backgroundListening = false
    this.transcription?.abort(new Error('语音识别已停止'))
    this._isCapturing = false
    this._isSessionActive = false
    if (this.workletNode) {
      this.workletNode.port.onmessage = null
      this.workletNode.disconnect()
      this.workletNode = null
    }
    if (this.source) {
      this.source.disconnect()
      this.source = null
    }
    if (this.audioStream) {
      this.audioStream.getTracks().forEach((t) => t.stop())
      this.audioStream = null
    }
    this.closeVoice()
    if (this.audioContext) {
      const ctx = this.audioContext
      this.audioContext = null
      if (ctx.state !== 'closed') {
        try {
          await ctx.close()
        } catch {
          /* ignore */
        }
      }
    }
  }

  /** 连接语音识别 */
  connectVoice(): void {
    if (!this._isCapturing) return
    this.backgroundListening = true
    if (this.voiceState === 'open' && !this.transcription) this.setVoiceMode('background')
    if (this.voiceState !== 'closed') return
    this.connectVoiceInternal()
  }

  disconnectAll(): void {
    this.backgroundListening = false
    this.transcription?.abort(new Error('应用语音连接已关闭'))
    this.closeVoice()
  }

  /** 进行一次语音识别（conversation 模式），返回识别文本 */
  cancelTranscription(): void {
    this.transcription?.abort(new DOMException('已取消录音', 'AbortError'))
  }

  async transcribeOnce(timeoutMs = 10000, onSegment?: (text: string) => void): Promise<string> {
    if (this.transcription) throw new Error('已有进行中的语音识别')
    const operation = new AbortController()
    this.transcription = operation
    try {
      await this.startCapture()
      operation.signal.throwIfAborted()
      if (this.voiceState === 'closed') this.connectVoiceInternal()
      await this.waitForVoice()
      operation.signal.throwIfAborted()
      return await this.captureText(operation.signal, timeoutMs, onSegment)
    } finally {
      this.transcription = undefined
      this.cleanupTranscribe()
      if (this.backgroundListening) this.setVoiceMode('background')
      else await this.stopCapture()
    }
  }

  private captureText(
    signal: AbortSignal,
    timeoutMs: number,
    onSegment?: (text: string) => void
  ): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      this._transcribeBuffer = []
      this._transcribeResolve = (text: string) => {
        // VAD 可能将一句话拆成多段：实时回调 + 防抖合并
        this._transcribeBuffer.push(text)
        try {
          onSegment?.(text)
        } catch (error) {
          reject(error)
          return
        }
        if (this._transcribeFlushTimer) clearTimeout(this._transcribeFlushTimer)
        this._transcribeFlushTimer = setTimeout(() => {
          const combined = this._transcribeBuffer.join('')
          resolve(combined)
        }, 600)
      }

      this._transcribeTimeout = setTimeout(() => {
        reject(new Error('语音识别超时'))
      }, timeoutMs)

      this.setVoiceMode('conversation')
    })
  }

  private async waitForVoice(timeoutMs = 5000): Promise<void> {
    const end = Date.now() + timeoutMs
    while (this.voiceState === 'opening' && Date.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    if (this.voiceState !== 'open') throw new Error('应用语音连接未就绪')
  }

  private cleanupTranscribe(): void {
    this._transcribeResolve = null
    if (this._transcribeTimeout) {
      clearTimeout(this._transcribeTimeout)
      this._transcribeTimeout = null
    }
    if (this._transcribeFlushTimer) {
      clearTimeout(this._transcribeFlushTimer)
      this._transcribeFlushTimer = null
    }
    this._transcribeBuffer = []
  }

  /** 发送音频帧到语音识别 */
  private dispatchAudioFrame(f32: Float32Array): void {
    if (!this._isSessionActive) return
    if (this.voiceState === 'open') {
      window.moechatRuntime?.sendVoice(new Uint8Array(this.float32ToInt16(f32).buffer))
    }
  }

  /** 初始化音频工作节点 */
  private async initAudioWorklet(context: AudioContext): Promise<void> {
    const code = `class VoicePipelineProcessor extends AudioWorkletProcessor {
      constructor() {
        super()
        this.frame = new Float32Array(960)
        this.offset = 0
      }
      process(inputs) {
        const samples = inputs[0]?.[0]
        if (!samples) return true
        for (const sample of samples) {
          this.frame[this.offset++] = sample
          if (this.offset === this.frame.length) {
            this.port.postMessage({ audioData: this.frame })
            this.offset = 0
          }
        }
        return true
      }
    }
    registerProcessor('voice-pipeline-processor', VoicePipelineProcessor)`
    const blob = new Blob([code], { type: 'application/javascript' })
    const url = URL.createObjectURL(blob)
    try {
      await context.audioWorklet.addModule(url)
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  private connectVoiceInternal(): void {
    const runtime = window.moechatRuntime
    if (!runtime) return
    if (this.voiceReconnectTimer) clearTimeout(this.voiceReconnectTimer)
    this.voiceState = 'opening'
    const listen = (event: DesktopVoiceEvent): void => {
      if (event.type === 'open') {
        this.voiceState = 'open'
        this._isSessionActive = true
        if (this.backgroundListening && !this.transcription) this.setVoiceMode('background')
      } else if (event.type === 'asr_result' && event.text) {
        if (this._transcribeResolve && !event.category) this._transcribeResolve(event.text)
        else if (!this.transcription && this.backgroundListening && event.category)
          void ChatManager.getInstance()
            .chat(event.text)
            .catch((error) => console.warn('[VoicePipeline]', error))
      } else if (event.type === 'error') {
        console.error('[VoicePipeline]', event.message)
        this.transcription?.abort(new Error(event.message))
      } else if (event.type === 'close') {
        this.transcription?.abort(new Error('应用语音连接已关闭'))
        this.closeVoice()
        if (this.backgroundListening) {
          this.voiceReconnectTimer = setTimeout(() => this.connectVoiceInternal(), 3000)
        }
      }
    }
    const unsubscribe = runtime.onVoice(listen)
    this.unsubscribeVoice = unsubscribe
    void runtime.openVoice().catch((error) => {
      if (this.unsubscribeVoice !== unsubscribe) return
      console.error('[VoicePipeline]', error)
      listen({ type: 'close' })
    })
  }

  private setVoiceMode(mode: DesktopVoiceMode): void {
    if (this.voiceState === 'open') window.moechatRuntime?.sendVoice(mode)
  }

  private closeVoice(): void {
    if (this.voiceReconnectTimer) clearTimeout(this.voiceReconnectTimer)
    this.voiceReconnectTimer = null
    this.unsubscribeVoice?.()
    this.unsubscribeVoice = undefined
    if (this.voiceState !== 'closed') window.moechatRuntime?.closeVoice()
    this.voiceState = 'closed'
    this._isSessionActive = false
  }

  /** 将 Float32Array 转换为 Int16Array */
  private float32ToInt16(f32: Float32Array): Int16Array {
    const int16 = new Int16Array(f32.length)
    for (let i = 0; i < f32.length; i++) {
      const s = Math.max(-1, Math.min(1, f32[i]))
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff
    }
    return int16
  }
}
