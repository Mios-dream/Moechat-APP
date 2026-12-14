import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parse, stringify } from 'yaml'

type Config = Record<string, unknown>

function isRecord(value: unknown): value is Config {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const defaultProvider = {
  api: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  key: '',
  enable_multimodal: false,
  extra_config: { enable_thinking: false }
}

const defaults = {
  LLM: { ...defaultProvider, model: 'qwen3.5-plus' },
  ChatLLM: { ...defaultProvider, model: 'qwen-flash-character' },
  TTS: {
    genie: {
      data_dir: 'data/models/GenieData',
      low_memory_mode: true,
      roberta_variant: 'auto',
      require_bert: true,
      gpt_append_kv: true,
      ort_intra_op_threads: 4,
      unload_after_inference: false,
      character_cache_size: 1,
      reference_audio_cache_size: 1,
      split_sentence: true
    }
  },
  WakeWord: { enable: false, provider: 'cpu', keywords_score: 1, keywords_threshold: 0.25 },
  KnowledgeBase: {
    base_dir: 'database',
    enable_llm_extract: true,
    health_check_interval_sec: 3600
  },
  Tools: { enabled: true, auto_discover: true, timeout: 30, max_rounds: 5 },
  Log: { level: 'info' }
}

// Keep settings outside the resource directory so first-run extraction cannot replace them.
function configPath(root: string): string {
  return path.join(path.dirname(root), 'config.yaml')
}

export function readRuntimeConfig(root: string): Config {
  let source: string
  try {
    source = readFileSync(configPath(root), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    return structuredClone(defaults)
  }
  const config: unknown = parse(source)
  if (!isRecord(config)) throw new Error('运行配置必须是 YAML 对象')
  // 旧版配置可能只包含模型服务。补齐语音字段，避免推理和设置页各用一套默认值。
  const tts = config.TTS ?? {}
  if (isRecord(tts) && (tts.genie == null || isRecord(tts.genie))) {
    config.TTS = { ...tts, genie: { ...defaults.TTS.genie, ...tts.genie } }
  }
  return config
}

export class RuntimeConfigError extends Error {}

function mergeConfig(current: Config, patch: Config, prefix = ''): Config {
  const result = { ...current }
  for (const [key, value] of Object.entries(patch)) {
    const field = prefix ? prefix + '.' + key : key
    if (['__proto__', 'constructor', 'prototype'].includes(key)) {
      throw new RuntimeConfigError('无效配置项 ' + field)
    }
    if (prefix === 'LLM.extra_config' || prefix === 'ChatLLM.extra_config') {
      result[key] = value
      continue
    }
    if (!Object.hasOwn(current, key)) throw new RuntimeConfigError('未知配置项 ' + field)
    const previous = current[key]
    if (isRecord(previous)) {
      if (!isRecord(value)) throw new RuntimeConfigError(field + ' 必须是对象')
      result[key] = mergeConfig(previous, value, field)
    } else {
      if (
        Array.isArray(previous)
          ? !Array.isArray(value)
          : previous !== null && typeof value !== typeof previous
      ) {
        throw new RuntimeConfigError(field + ' 类型不匹配')
      }
      if (field === 'LLM.api' || field === 'ChatLLM.api' || field === 'SLM.api') {
        const url = typeof value === 'string' ? URL.parse(value) : null
        if (!url || !['http:', 'https:'].includes(url.protocol)) {
          throw new RuntimeConfigError(field + ' 必须是有效的 HTTP 或 HTTPS URL')
        }
      }
      result[key] = value
    }
  }
  return result
}

function validateGenie(config: Config): void {
  const tts = config.TTS
  if (!isRecord(tts) || !isRecord(tts.genie)) return
  const genie = tts.genie
  if (typeof genie.data_dir !== 'string' || !genie.data_dir.trim()) {
    throw new RuntimeConfigError('Genie-TTS 模型目录不能为空')
  }
  if (
    typeof genie.roberta_variant !== 'string' ||
    !/^(auto|fp32|fp32-external|fp32-split|fp16|int8|int8-split|int8-layers-[0-9]+(?:[-_][0-9]+)*)$/.test(
      genie.roberta_variant
    )
  ) {
    throw new RuntimeConfigError('Genie-TTS RoBERTa 模型类型无效')
  }
  for (const [key, minimum] of Object.entries({
    ort_intra_op_threads: 1,
    character_cache_size: 1,
    reference_audio_cache_size: 0
  })) {
    const value = genie[key]
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
      throw new RuntimeConfigError('Genie-TTS ' + key + ' 必须是大于等于 ' + minimum + ' 的整数')
    }
  }
}

export function updateRuntimeConfig(root: string, changes: unknown): Config {
  if (!isRecord(changes) || !Object.keys(changes).length) {
    throw new RuntimeConfigError('更新内容不能为空')
  }
  const config = mergeConfig(readRuntimeConfig(root), changes)
  validateGenie(config)

  const target = configPath(root)
  mkdirSync(path.dirname(target), { recursive: true })
  const temporary = target + '.' + randomUUID() + '.tmp'
  try {
    writeFileSync(temporary, stringify(config), { mode: 0o600 })
    renameSync(temporary, target)
  } finally {
    rmSync(temporary, { force: true })
  }
  return config
}
