<template>
  <div class="runtime-settings">
    <section v-if="section === 'model'" class="runtime-section">
      <div class="model-columns">
        <section v-for="model in models" :key="model.key" class="model-column">
          <header>
            <span class="model-icon"
              ><FontAwesomeIcon :icon="model.key === 'ChatLLM' ? faComments : faBookOpen"
            /></span>
            <div>
              <h3>{{ model.label }}</h3>
              <p>{{ model.description }}</p>
            </div>
          </header>
          <div class="field-grid">
            <SimpleInput
              :id="`${model.key}-api`"
              v-model="localConfig[model.key].api"
              class="wide-field"
              label="API 地址"
              themed
              update-on-input
              placeholder="https://.../v1"
            />
            <SimpleInput
              :id="`${model.key}-name`"
              v-model="localConfig[model.key].model"
              label="模型名称"
              themed
              update-on-input
              :placeholder="model.example"
            />
            <div class="key-field">
              <SimpleInput
                :id="`${model.key}-key`"
                v-model="localConfig[model.key].key"
                :type="showKey[model.key] ? 'text' : 'password'"
                label="API Key"
                themed
                update-on-input
                placeholder="输入密钥"
              />
              <button
                type="button"
                :aria-label="(showKey[model.key] ? '隐藏' : '显示') + model.label + '密钥'"
                :title="showKey[model.key] ? '隐藏密钥' : '显示密钥'"
                @click="showKey[model.key] = !showKey[model.key]"
              >
                <FontAwesomeIcon :icon="showKey[model.key] ? faEyeSlash : faEye" />
              </button>
            </div>
            <div class="toggle-row wide-field">
              <div>
                <label :for="`${model.key}-thinking`">思考模式</label>
                <p :id="`${model.key}-thinking-description`">向请求添加 enable_thinking 参数</p>
              </div>
              <ToggleSwitch
                :id="`${model.key}-thinking`"
                v-model="localConfig[model.key].extra_config.enable_thinking"
                :described-by="`${model.key}-thinking-description`"
              />
            </div>
          </div>
        </section>
      </div>
      <p class="runtime-status">填写兼容 OpenAI 的服务地址，无需附加 /chat/completions。</p>
    </section>

    <section v-else-if="section === 'voice'" class="runtime-section">
      <div v-if="localConfig.TTS.genie" class="runtime-groups">
        <div class="runtime-group">
          <h3>模型资源</h3>
          <div class="field-grid">
            <SimpleInput
              id="genie-data-dir"
              v-model.trim="localConfig.TTS.genie.data_dir"
              label="GenieData 目录"
              placeholder="data/models/GenieData"
              themed
              update-on-input
            />
            <SimpleSelect
              id="genie-roberta"
              v-model="robertaSelection"
              label="中文 BERT 模型"
              :options="robertaOptions"
            />
            <SimpleInput
              v-if="robertaSelection === customRoberta"
              id="genie-roberta-custom"
              v-model.trim="localConfig.TTS.genie.roberta_variant"
              class="wide-field"
              label="自定义 INT8 分层"
              placeholder="int8-layers-0_1"
              themed
              update-on-input
            />
          </div>
        </div>

        <div class="runtime-group">
          <h3>推理行为</h3>
          <div class="field-grid">
            <div v-for="option in genieToggleOptions" :key="option.key" class="toggle-row">
              <div>
                <label :for="`genie-${option.key}`">{{ option.label }}</label>
                <p :id="`genie-${option.key}-description`">{{ option.description }}</p>
              </div>
              <ToggleSwitch
                :id="`genie-${option.key}`"
                v-model="localConfig.TTS.genie[option.key]"
                :described-by="`genie-${option.key}-description`"
              />
            </div>
          </div>
        </div>

        <div class="runtime-group">
          <h3>线程与缓存</h3>
          <div class="field-grid field-grid--numbers">
            <SimpleInput
              v-for="option in genieNumberOptions"
              :id="`genie-${option.key}`"
              :key="option.key"
              v-model.number="localConfig.TTS.genie[option.key]"
              :label="option.label"
              type="number"
              :min="option.min"
              :step="1"
              themed
              update-on-input
            />
          </div>
        </div>
        <p class="runtime-status">配置保存后将在下次合成时生效。</p>
      </div>
      <p v-else class="runtime-status">当前未配置 Genie‑TTS。</p>
    </section>

    <section v-else class="runtime-section">
      <h3>资料抽取与本地索引</h3>
      <div class="worldbook-body">
        <div class="toggle-row">
          <div>
            <label for="worldbook-extraction">抽取实体、概念和关系</label>
            <p id="worldbook-extraction-description">启用后会将资料片段发送给配置的通用模型。</p>
          </div>
          <ToggleSwitch
            id="worldbook-extraction"
            v-model="localConfig.KnowledgeBase.enable_llm_extract"
            described-by="worldbook-extraction-description"
          />
        </div>
        <div class="runtime-group">
          <h3>更新资料</h3>
          <p class="runtime-status">
            将 UTF-8 编码的 Markdown 或 TXT 文件放入
            <code>data/worldbook/raw</code>，然后重建索引。每个文件最大 4 MiB。
          </p>
        </div>
        <div class="maintenance-actions">
          <RoundedButton :disabled="worldbookBusy" @click="maintainWorldbook(false)">
            查看索引
          </RoundedButton>
          <RoundedButton
            :disabled="worldbookBusy || worldbookPending"
            @click="maintainWorldbook(true)"
          >
            重建并检查
          </RoundedButton>
        </div>
        <p v-if="worldbookPending" class="runtime-status">
          重建索引会使用已保存的配置，请先保存或撤销修改。
        </p>
        <p v-if="worldbookMessage" class="runtime-status" role="status">{{ worldbookMessage }}</p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faComments } from '@fortawesome/free-solid-svg-icons/faComments'
import { faBookOpen } from '@fortawesome/free-solid-svg-icons/faBookOpen'
import { faEye } from '@fortawesome/free-solid-svg-icons/faEye'
import { faEyeSlash } from '@fortawesome/free-solid-svg-icons/faEyeSlash'
import RoundedButton from '../RoundedButton.vue'
import SimpleInput from '../SimpleInput.vue'
import SimpleSelect from '../SimpleSelect.vue'
import ToggleSwitch from '../ToggleSwitch.vue'
import type { GenieConfig, ServerConfig } from '@renderer/types/serverConfig'

const localConfig = defineModel<ServerConfig>({ required: true })

const props = defineProps<{ section: 'model' | 'voice' | 'worldbook'; worldbookPending: boolean }>()
const showKey = ref({ ChatLLM: false, LLM: false })
watch([() => props.section, localConfig], () => {
  showKey.value = { ChatLLM: false, LLM: false }
})

const models = [
  {
    key: 'ChatLLM',
    label: '聊天模型',
    example: 'qwen-flash-character',
    description: '用于与助手日常对话'
  },
  {
    key: 'LLM',
    label: '通用模型',
    example: 'qwen3.5-plus',
    description: '用于资料整理等通用任务'
  }
] as const

const customRoberta = 'custom'
const robertaOptions = [
  { value: 'auto', label: '自动选择（优先 INT8）' },
  { value: 'int8', label: 'INT8' },
  { value: 'int8-split', label: 'INT8 分段' },
  { value: 'fp16', label: 'FP16' },
  { value: 'fp32', label: 'FP32' },
  { value: 'fp32-split', label: 'FP32 分段' },
  { value: 'fp32-external', label: 'FP32 外置权重' },
  { value: customRoberta, label: '自定义 INT8 分层' }
]

const robertaSelection = computed({
  get() {
    const variant = localConfig.value.TTS.genie?.roberta_variant
    return variant && robertaOptions.some((option) => option.value === variant)
      ? variant
      : customRoberta
  },
  set(choice: string) {
    const genie = localConfig.value.TTS.genie
    if (genie) genie.roberta_variant = choice === customRoberta ? '' : choice
  }
})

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
.runtime-section {
  min-width: 0;
}

.runtime-section > h3 {
  margin: 0 0 14px;
  font-size: 15px;
}

.model-column header p,
.toggle-row p,
.runtime-status {
  margin: 4px 0 0;
  color: var(--settings-muted);
  font-size: 13px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.model-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-bottom: 16px;
}

.model-column {
  min-width: 0;
  padding-inline-end: 24px;
}

.model-column + .model-column {
  padding-inline: 24px 0;
  border-inline-start: 1px solid var(--settings-line);
}

.model-column header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.model-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  color: #ed6b97;
  background: #fff0f5;
  border-radius: 14px;
  font-size: 19px;
}

.model-column + .model-column .model-icon {
  color: #8074d6;
  background: #f2efff;
}

.model-column h3,
.runtime-group h3 {
  margin: 0;
  color: var(--settings-text);
  font-size: 15px;
  font-weight: 650;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px 16px;
}

.field-grid--numbers {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.key-field {
  position: relative;
}

.key-field :deep(input) {
  padding-right: 36px;
}

.key-field button {
  position: absolute;
  bottom: 2px;
  right: 2px;
  border: none;
  border-radius: 7px;
  width: 34px;
  height: 34px;
  color: var(--settings-muted);
  background: transparent;
  cursor: pointer;
}

.key-field button:hover {
  color: var(--settings-accent);
  background: var(--settings-tint);
}

.wide-field {
  grid-column: 1 / -1;
}

.runtime-groups {
  display: grid;
  gap: 16px;
}

.runtime-group + .runtime-group {
  padding-top: 15px;
  border-top: 1px solid var(--settings-line);
}

.runtime-group h3 {
  margin-bottom: 10px;
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 52px;
  padding: 9px 12px;
  border-radius: 8px;
  background: #f7f8fa;
}

.toggle-row label {
  font-size: 13px;
  font-weight: 600;
}

.worldbook-body {
  display: grid;
  gap: 12px;
}

.worldbook-body code {
  color: var(--settings-text);
  user-select: text;
}

.maintenance-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.runtime-status {
  margin: 0;
}

@media (min-height: 740px) {
  .model-columns {
    gap: 22px;
    margin-bottom: 20px;
  }
  .model-column,
  .model-column + .model-column {
    padding: clamp(14px, 1.4vw, 26px);
    border: 1px solid #f0e8f0;
    border-radius: 18px;
    background: linear-gradient(#fff6f9, white 58%);
  }
  .model-column + .model-column {
    background: linear-gradient(#f7f6ff, white 58%);
  }
  .model-column header {
    margin-bottom: 24px;
  }
  .model-column .field-grid {
    grid-template-columns: 1fr;
    gap: clamp(14px, 2.2vh, 26px);
  }
  .runtime-group {
    padding-block: 6px;
  }
  .runtime-group h3 {
    margin-bottom: 16px;
  }
  .toggle-row {
    padding: 16px 18px;
    border-radius: 14px;
  }
}

@container (max-width: 770px) {
  .model-columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }

  .model-column,
  .model-column + .model-column {
    padding-inline: 0;
    border-inline-start: 0;
  }

  .model-column + .model-column {
    padding-top: 16px;
    border-top: 1px solid var(--settings-line);
  }
}

@container (max-width: 500px) {
  .field-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
