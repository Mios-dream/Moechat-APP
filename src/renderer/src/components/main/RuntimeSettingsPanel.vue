<template>
  <div class="runtime-settings">
    <section v-if="section === 'models'" class="config-section">
      <div class="section-header">
        <h3>通用模型</h3>
      </div>
      <div class="section-grid two-column">
        <div class="field-card">
          <label class="field-label">API 地址</label>
          <div class="field-description">用于 LLM 请求的接口地址</div>
          <SimpleInput
            v-model="localConfig.LLM.api"
            class="input-container"
            placeholder="https://.../v1"
          />
        </div>

        <div class="field-card">
          <label class="field-label">模型名称</label>
          <div class="field-description">例如 qwen3.5-plus</div>
          <SimpleInput
            v-model="localConfig.LLM.model"
            class="input-container"
            placeholder="qwen3.5-plus"
          />
        </div>

        <div class="field-card">
          <label class="field-label">API Key</label>
          <div class="field-description">大模型服务密钥</div>
          <SimpleInput
            v-model="localConfig.LLM.key"
            class="input-container"
            placeholder="输入密钥"
          />
        </div>

        <div class="field-card">
          <label class="field-label">思考模式</label>
          <div class="field-description">启用后会开启 enable_thinking</div>
          <ToggleSwitch
            :model-value="localConfig.LLM.extra_config.enable_thinking"
            @update:model-value="localConfig.LLM.extra_config.enable_thinking = $event"
          />
        </div>
      </div>
    </section>

    <section v-if="section === 'models'" class="config-section">
      <div class="section-header">
        <h3>聊天模型</h3>
      </div>
      <div class="section-grid two-column">
        <div class="field-card">
          <label class="field-label">API 地址</label>
          <div class="field-description">用于对话场景的接口地址</div>
          <SimpleInput
            v-model="localConfig.ChatLLM.api"
            class="input-container"
            placeholder="https://.../v1"
          />
        </div>

        <div class="field-card">
          <label class="field-label">模型名称</label>
          <div class="field-description">例如 qwen-flash-character</div>
          <SimpleInput
            v-model="localConfig.ChatLLM.model"
            class="input-container"
            placeholder="qwen-flash-character"
          />
        </div>

        <div class="field-card">
          <label class="field-label">API Key</label>
          <div class="field-description">对话模型密钥</div>
          <SimpleInput
            v-model="localConfig.ChatLLM.key"
            class="input-container"
            placeholder="输入密钥"
          />
        </div>

        <div class="field-card">
          <label class="field-label">思考模式</label>
          <div class="field-description">启用后会开启 enable_thinking</div>
          <ToggleSwitch
            :model-value="localConfig.ChatLLM.extra_config.enable_thinking"
            @update:model-value="localConfig.ChatLLM.extra_config.enable_thinking = $event"
          />
        </div>
      </div>
    </section>

    <section v-if="section === 'models'" class="config-section">
      <div class="section-header">
        <h3>语音合成</h3>
      </div>
      <p class="genie-status">设置将在下次合成时生效。</p>
      <div v-if="localConfig.TTS.genie" class="section-grid two-column">
        <div class="field-card">
          <label class="field-label" for="genie-data-dir">GenieData 目录</label>
          <input
            id="genie-data-dir"
            v-model.trim="localConfig.TTS.genie.data_dir"
            class="config-input"
            type="text"
            placeholder="data/models/GenieData"
          />
        </div>
        <div class="field-card">
          <label class="field-label" for="genie-roberta">中文 BERT 模型</label>
          <input
            id="genie-roberta"
            v-model.trim="localConfig.TTS.genie.roberta_variant"
            list="genie-roberta-variants"
            class="config-input"
          />
          <datalist id="genie-roberta-variants">
            <option value="auto">自动选择（优先 INT8）</option>
            <option value="fp32-split">FP32 分段</option>
            <option value="fp32">FP32</option>
            <option value="fp32-external">FP32 外置权重</option>
            <option value="fp16">FP16</option>
            <option value="int8">INT8</option>
            <option value="int8-split">INT8 分段</option>
          </datalist>
        </div>
        <div v-for="option in genieToggleOptions" :key="option.key" class="field-card">
          <div class="inline-toggle-item">
            <label :id="`genie-${option.key}`" class="field-label">{{ option.label }}</label>
            <ToggleSwitch
              v-model="localConfig.TTS.genie[option.key]"
              :aria-labelledby="`genie-${option.key}`"
            />
          </div>
          <div class="field-description">{{ option.description }}</div>
        </div>
        <div v-for="option in genieNumberOptions" :key="option.key" class="field-card">
          <label class="field-label" :for="`genie-${option.key}`">{{ option.label }}</label>
          <input
            :id="`genie-${option.key}`"
            v-model.number="localConfig.TTS.genie[option.key]"
            class="config-input"
            type="number"
            :min="option.min"
            step="1"
          />
        </div>
      </div>
      <p v-else class="genie-status">当前未配置 Genie‑TTS。</p>
    </section>
    <section v-if="section === 'advanced'" class="config-section">
      <div class="section-header">
        <h3>世界书</h3>
      </div>
      <div class="field-card">
        <div class="inline-toggle-item">
          <label id="worldbook-extraction" class="field-label">抽取实体、概念和关系</label>
          <ToggleSwitch
            v-model="localConfig.KnowledgeBase.enable_llm_extract"
            aria-labelledby="worldbook-extraction"
          />
        </div>
        <div class="field-description">
          启用后会将资料片段发送给配置的通用模型。索引文件位于 data/worldbook。
        </div>
      </div>
      <div class="maintenance-actions">
        <button
          class="footer-button secondary"
          :disabled="worldbookBusy"
          @click="maintainWorldbook(false)"
        >
          查看索引
        </button>
        <button
          class="footer-button secondary"
          :disabled="worldbookBusy"
          @click="maintainWorldbook(true)"
        >
          重建并检查
        </button>
      </div>
      <p v-if="worldbookMessage" class="genie-status" role="status">{{ worldbookMessage }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import SimpleInput from '../SimpleInput.vue'
import ToggleSwitch from '../ToggleSwitch.vue'
import type { GenieConfig, ServerConfig } from '@renderer/types/serverConfig'

defineProps<{ section: 'models' | 'advanced' }>()
const localConfig = defineModel<ServerConfig>({ required: true })

type GenieKeys<T> = {
  [K in keyof GenieConfig]: GenieConfig[K] extends T ? K : never
}[keyof GenieConfig]

const genieToggleOptions: { key: GenieKeys<boolean>; label: string; description: string }[] = [
  { key: 'low_memory_mode', label: '低内存模式', description: '按需加载角色和文本编码器' },
  { key: 'require_bert', label: '强制中文 BERT', description: '模型缺失时报告错误' },
  {
    key: 'unload_after_inference',
    label: '合成后卸载',
    description: '释放角色会话，下次合成时重载'
  },
  { key: 'split_sentence', label: '自动分句', description: '按标点拆分长文本后合成' }
]

const genieNumberOptions: { key: GenieKeys<number>; label: string; min: number }[] = [
  { key: 'ort_intra_op_threads', label: 'ORT 推理线程数', min: 1 },
  { key: 'character_cache_size', label: '角色缓存数量', min: 1 },
  { key: 'reference_audio_cache_size', label: '参考特征缓存数量', min: 0 }
]

const worldbookBusy = ref(false)
const worldbookMessage = ref('')

async function maintainWorldbook(rebuild: boolean): Promise<void> {
  worldbookBusy.value = true
  worldbookMessage.value = rebuild ? '正在检查资料和索引…' : '正在读取索引…'
  try {
    const data = await window.moechatRuntime.inspectWorldbook(rebuild ? 'rebuild' : 'status')
    const problems = [
      data.indexInSync ? '' : '索引异常',
      data.generatedWikiInSync ? '' : 'Wiki 待生成'
    ].filter(Boolean)
    worldbookMessage.value =
      `${data.sources} 份资料，${data.chunks} 个片段，${data.extractedSources} 份已抽取，${data.conflicts} 组关系待核对` +
      (problems.length ? '。' + problems.join('，') : '。')
  } catch (error) {
    worldbookMessage.value = error instanceof Error ? error.message : '无法读取世界书'
  } finally {
    worldbookBusy.value = false
  }
}
</script>

<style scoped>
.runtime-settings {
  display: grid;
  gap: 16px;
}

.config-section {
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(251, 114, 153, 0.12);
  border-radius: 20px;
  padding: 18px;
  box-shadow: 0 10px 24px rgba(251, 114, 153, 0.05);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.section-header h3 {
  margin: 0;
  font-size: 18px;
  color: #333;
}

.section-grid {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 14px;
}

.section-grid.two-column {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field-card {
  background: #fff;
  border-radius: 16px;
  padding: 14px;
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.field-label {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: #4a4a4a;
  margin-bottom: 6px;
}

.field-description {
  color: #8a8a8a;
  font-size: 12px;
  margin-bottom: 10px;
}

.config-input {
  box-sizing: border-box;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid #e6d8df;
  border-radius: 8px;
  color: #4a4a4a;
  background: white;
  font: inherit;
}

.genie-status {
  margin: 14px 0;
  color: #68636a;
  font-size: 13px;
}

.inline-toggle-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #4a4a4a;
  font-size: 14px;
}

.maintenance-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}

.footer-button {
  border: 0;
  border-radius: 999px;
  padding: 10px 18px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s ease;
}

.footer-button.secondary {
  background: rgba(251, 114, 153, 0.08);
  color: #fb7299;
}

.footer-button.secondary:hover:not(:disabled) {
  background: rgba(251, 114, 153, 0.14);
}

.footer-button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
  transform: none;
}

@media (max-width: 900px) {
  .server-config-dialog {
    width: min(96vw, 960px);
  }

  .section-grid.two-column {
    grid-template-columns: 1fr;
  }

  .maintenance-actions {
    flex-direction: column-reverse;
  }

  .footer-button {
    width: 100%;
  }
}
</style>
