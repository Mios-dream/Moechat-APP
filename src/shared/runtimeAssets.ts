export const requiredRuntimeAssets = [
  ['embedding', '向量检索', 'data/models/bge-small-zh-v1.5-int8/onnx/model_quantized.onnx'],
  ['embedding-tokenizer', '向量分词', 'data/models/bge-small-zh-v1.5-int8/tokenizer.json'],
  [
    'asr',
    '语音识别',
    'data/models/sherpa-onnx-streaming-zipformer-ctc-zh-int8-2025-06-30/model.int8.onnx'
  ],
  [
    'asr-tokens',
    '语音识别词表',
    'data/models/sherpa-onnx-streaming-zipformer-ctc-zh-int8-2025-06-30/tokens.txt'
  ],
  ['vad', '语音活动检测', 'data/models/silero_vad.onnx']
] as const
