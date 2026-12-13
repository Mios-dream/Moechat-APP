export interface ServerConfig {
  SV: {
    enable: boolean
    master_audio: string
    thr: number | null
  }
  LLM: {
    api: string
    key: string
    model: string
    extra_config: {
      enable_thinking: boolean
    }
  }
  ChatLLM: {
    api: string
    key: string
    model: string
    extra_config: {
      enable_thinking: boolean
    }
  }
  SLM: {
    api: string
    key: string | null
    model: string
    extra_config: {
      temperature: number
      stream: boolean
    }
  }
  TTS: {
    genie?: GenieConfig
  }
  KnowledgeBase: {
    enable_llm_extract: boolean
  }
  WakeWord: {
    enable: boolean
    provider: string
    keywords_score: number
    keywords_threshold: number
  }
}

export interface GenieConfig {
  data_dir: string
  low_memory_mode: boolean
  roberta_variant: string
  require_bert: boolean
  ort_intra_op_threads: number
  unload_after_inference: boolean
  character_cache_size: number
  reference_audio_cache_size: number
  split_sentence: boolean
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const createDefaultServerConfig = (): ServerConfig => ({
  SV: {
    enable: false,
    master_audio: '',
    thr: null
  },
  LLM: {
    api: '',
    key: '',
    model: '',
    extra_config: {
      enable_thinking: false
    }
  },
  ChatLLM: {
    api: '',
    key: '',
    model: '',
    extra_config: {
      enable_thinking: false
    }
  },
  SLM: {
    api: '',
    key: null,
    model: '',
    extra_config: {
      temperature: 0,
      stream: false
    }
  },
  TTS: {},
  KnowledgeBase: { enable_llm_extract: false },
  WakeWord: {
    enable: false,
    provider: '',
    keywords_score: 0,
    keywords_threshold: 0
  }
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mergeServerConfig<T extends Record<string, any>>(
  baseConfig: T,
  patchConfig: Record<string, unknown>
): T {
  const mergedConfig: Record<string, unknown> = { ...baseConfig }

  for (const [key, value] of Object.entries(patchConfig)) {
    if (value === undefined) {
      continue
    }

    const existingValue = mergedConfig[key]
    if (isPlainObject(value)) {
      mergedConfig[key] = mergeServerConfig(
        isPlainObject(existingValue) ? existingValue : {},
        value
      )
      continue
    }

    mergedConfig[key] = value
  }

  return mergedConfig as T
}

export function normalizeServerConfig(config: unknown): ServerConfig {
  if (!isPlainObject(config)) {
    return createDefaultServerConfig()
  }

  return mergeServerConfig(createDefaultServerConfig(), config)
}

export function changedServerConfig(
  current: Record<string, unknown>,
  updated: Record<string, unknown>
): Record<string, unknown> {
  const changes: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(updated)) {
    const before = current[key]
    if (isPlainObject(before) && isPlainObject(value)) {
      const nested = changedServerConfig(before, value)
      if (Object.keys(nested).length) changes[key] = nested
    } else if (JSON.stringify(before) !== JSON.stringify(value)) {
      changes[key] = value
    }
  }
  return changes
}
