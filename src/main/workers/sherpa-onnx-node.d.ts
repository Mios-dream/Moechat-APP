declare module 'sherpa-onnx-node' {
  interface Stream {
    acceptWaveform(wave: { samples: Float32Array; sampleRate: number }): void
    inputFinished(): void
  }

  export class OnlineRecognizer {
    constructor(config: object)
    createStream(): Stream
    isReady(stream: Stream): boolean
    decode(stream: Stream): void
    getResult(stream: Stream): { text: string }
  }

  export class KeywordSpotter {
    constructor(config: object)
    createStream(): Stream
    isReady(stream: Stream): boolean
    decode(stream: Stream): void
    getResult(stream: Stream): { keyword?: string }
    reset(stream: Stream): void
  }

  export class Vad {
    constructor(config: object, bufferSizeInSeconds: number)
    acceptWaveform(samples: Float32Array): void
    isEmpty(): boolean
    front(copyExternally?: boolean): { samples: Float32Array }
    pop(): void
  }

  export class LinearResampler {
    constructor(inputSampleRate: number, outputSampleRate: number)
    flush(samples: Float32Array): Float32Array
  }
}
