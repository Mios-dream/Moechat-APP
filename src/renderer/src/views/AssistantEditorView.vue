<template>
  <section class="assistant-editor" aria-labelledby="editor-title">
    <header class="editor-header">
      <PageHeading
        id="editor-title"
        :title="isEditMode ? '编辑助手' : '添加助手'"
        :description="
          isEditMode ? '调整角色资料、对话和语音设置' : '填写角色资料，或从角色卡、角色包导入'
        "
      />
      <div class="actions">
        <template v-if="!isEditMode">
          <button class="import" :disabled="busy" @click="triggerCharacterCardImport">
            <font-awesome-icon icon="image" />导入角色卡
          </button>
          <button class="import" :disabled="busy" @click="requestZip">
            <font-awesome-icon icon="file-zipper" />导入 ZIP 角色包
          </button>
        </template>
        <button class="cancel-btn" :disabled="busy" @click="requestExit">返回管理</button>
        <button class="submit-btn" type="submit" form="assistant-form" :disabled="busy">
          {{ isSubmitting ? '正在保存…' : isEditMode ? '保存修改' : '添加助手' }}
        </button>
      </div>
    </header>
    <div class="workspace-grid">
      <aside class="editor-side">
        <div class="portrait">
          <button
            class="avatar-button"
            :disabled="busy"
            :aria-label="previewImage ? '更换头像' : '上传头像'"
            @click="triggerFileInput"
          >
            <img v-if="previewImage" :src="previewImage" alt="" />
            <font-awesome-icon v-else icon="user" />
            <span>{{ previewImage ? '更换头像' : '上传头像' }}</span>
          </button>
          <button
            v-if="previewImage"
            class="remove-avatar"
            aria-label="移除头像"
            :disabled="busy"
            @click="removeAvatar"
          >
            ×
          </button>
          <input
            id="assistantAvatar"
            ref="fileInput"
            type="file"
            accept="image/*"
            hidden
            @change="handleAvatarFileSelect"
          />
        </div>
        <strong :title="formData.name">{{ formData.name || '新助手' }}</strong>
        <nav aria-label="编辑分区">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            :class="['tab-btn', { active: activeTab === tab.value }]"
            :aria-pressed="activeTab === tab.value"
            @click="activeTab = tab.value"
          >
            <font-awesome-icon :icon="tab.icon" />{{ tab.label }}
          </button>
        </nav>
      </aside>
      <section class="editor-paper">
        <header>
          <h2>{{ tabs.find((tab) => tab.value === activeTab)?.label }}</h2>
          <small v-if="changed">有未保存的修改</small>
        </header>
        <form
          id="assistant-form"
          ref="form"
          novalidate
          :inert="busy"
          @submit.prevent="handleSubmit"
        >
          <div v-show="activeTab === 'basic'" class="basic">
            <div class="fields">
              <div class="form-group">
                <label for="assistantName">名字</label
                ><input
                  id="assistantName"
                  v-model="formData.name"
                  type="text"
                  :disabled="isEditMode"
                  placeholder="给助手起一个名字"
                  required
                />
              </div>
              <div class="form-group">
                <label for="assistantAlias">别称</label
                ><input
                  id="assistantAlias"
                  v-model="formData.alias"
                  type="text"
                  placeholder="多个别称用逗号分隔"
                />
              </div>
              <div class="form-group">
                <label for="assistantUser">对你的称呼</label
                ><input
                  id="assistantUser"
                  v-model="formData.user"
                  type="text"
                  placeholder="例如 阁下"
                />
              </div>
              <div class="form-group">
                <label for="assistantBirthday">生日</label
                ><input id="assistantBirthday" v-model="formData.birthday" type="date" required />
              </div>
              <div class="form-group">
                <label for="assistantHeight">身高（cm）</label
                ><input
                  id="assistantHeight"
                  v-model.number="formData.height"
                  type="number"
                  min="0"
                  step="any"
                  required
                />
              </div>
              <div class="form-group">
                <label for="assistantWeight">体重（kg）</label
                ><input
                  id="assistantWeight"
                  v-model.number="formData.weight"
                  type="number"
                  min="0"
                  step="any"
                  required
                />
              </div>
            </div>
            <div class="form-group">
              <label for="assistantDescription">角色介绍</label>
              <textarea
                id="assistantDescription"
                v-model="formData.description"
                class="simple-textarea"
                placeholder="请输入助手的详细描述"
                rows="4"
              ></textarea>
            </div>

            <div class="form-group">
              <label for="assistantPersonality">角色性格</label>
              <textarea
                id="assistantPersonality"
                v-model="formData.personality"
                class="simple-textarea"
                placeholder="例如：活泼、内向等"
                rows="2"
              ></textarea>
            </div>

            <div class="form-group">
              <label for="extraDescription">额外描述</label>
              <textarea
                id="extraDescription"
                v-model="formData.extraDescription"
                class="simple-textarea"
                placeholder="可以添加一些额外的背景故事或特征描述"
                rows="4"
              ></textarea>
            </div>
          </div>
          <div v-show="activeTab === 'dialogue'" class="dialogue">
            <div class="form-group">
              <label for="mask">用户设定</label>
              <textarea
                id="mask"
                v-model="formData.mask"
                class="simple-textarea"
                placeholder="用于在提示词中填充用户的信息，让助手更了解用户"
                rows="3"
              ></textarea>
            </div>

            <div class="form-group">
              <label for="customPrompt">自定义提示词</label>
              <textarea
                id="customPrompt"
                v-model="formData.customPrompt"
                class="simple-textarea"
                placeholder="可以添加自定义的提示词，将不使用模板创建助手"
                rows="4"
              ></textarea>
            </div>

            <div class="form-group">
              <label>对话案例</label>
              <div class="message-examples">
                <div
                  v-for="(_example, index) in formData.messageExamples"
                  :key="index"
                  class="example-item"
                >
                  <textarea
                    v-model="formData.messageExamples[index]"
                    class="simple-textarea"
                    placeholder="输入对话案例..."
                    rows="2"
                  ></textarea>
                  <button type="button" class="remove-example" @click="removeMessageExample(index)">
                    ×
                  </button>
                </div>
                <button type="button" class="add-example" @click="addMessageExample">
                  <font-awesome-icon icon="fa-solid fa-plus" /> 添加对话案例
                </button>
              </div>
            </div>

            <div class="form-group">
              <label>开场白（每行一个）</label>
              <div class="message-examples">
                <div
                  v-for="(_example, index) in formData.startWith"
                  :key="index"
                  class="example-item"
                >
                  <textarea
                    v-model="formData.startWith[index]"
                    class="simple-textarea"
                    placeholder="输入开场白..."
                    rows="2"
                  ></textarea>
                  <button type="button" class="remove-example" @click="removeStartWith(index)">
                    ×
                  </button>
                </div>
                <button type="button" class="add-example" @click="addStartWith">
                  <font-awesome-icon icon="fa-solid fa-plus" /> 添加开场白
                </button>
              </div>
            </div>
          </div>
          <div v-show="activeTab === 'advanced'">
            <div class="settings-section">
              <h4>系统设置</h4>
              <div class="setting-item">
                <div class="setting-from">
                  <div class="title">
                    <label>启用长期记忆</label>
                    <div class="description">助手可以记住长期对话内容</div>
                  </div>
                  <ToggleSwitch
                    :model-value="formData.settings.enableLongMemory"
                    @update:model-value="formData.settings.enableLongMemory = $event"
                  />
                </div>
                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label>启用核心记忆</label>
                    <div class="description">助手可以记住重要的关键信息</div>
                  </div>
                  <ToggleSwitch
                    :model-value="formData.settings.enableCoreMemory"
                    @update:model-value="formData.settings.enableCoreMemory = $event"
                  />
                </div>
                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label>启用知识库</label>
                    <div class="description">助手可以访问预设的知识库内容</div>
                  </div>
                  <ToggleSwitch
                    :model-value="formData.settings.enableLoreBooks"
                    @update:model-value="formData.settings.enableLoreBooks = $event"
                  />
                </div>
                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label>启用情绪系统</label>
                    <div class="description">助手可以表达和体验情绪变化</div>
                  </div>
                  <ToggleSwitch
                    :model-value="formData.settings.enableEmotionSystem"
                    @update:model-value="formData.settings.enableEmotionSystem = $event"
                  />
                </div>
              </div>
            </div>

            <div class="settings-section">
              <h4>语音设置</h4>
              <div class="setting-item">
                <div class="setting-from">
                  <div class="title">
                    <label for="voicePreset">语音预设</label>
                    <div class="description">从预设中选择一套语音配置</div>
                  </div>
                  <select
                    id="voicePreset"
                    v-model="selectedPresetName"
                    @change="applySelectedPreset"
                  >
                    <option value="">无预设（手动配置）</option>
                    <option v-for="preset in presets" :key="preset.name" :value="preset.name">
                      {{ preset.name }}
                    </option>
                  </select>
                </div>
                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label for="genieModelDir">Genie‑TTS 模型目录</label>
                    <div class="description">填写核心所在机器上的 ONNX 角色目录</div>
                  </div>
                  <input
                    id="genieModelDir"
                    v-model.trim="formData.gsvSetting.genieModelDir"
                    type="text"
                    placeholder="例如 女仆/models/onnx"
                  />
                </div>

                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label for="refAudioPath">参考音频</label>
                    <div class="description">用于合成语音的参考音频文件地址</div>
                  </div>
                  <div class="voice-file-picker">
                    <input
                      id="refAudioPath"
                      v-model="formData.gsvSetting.refAudioPath"
                      type="text"
                      placeholder="留空则使用默认助手的参考音频"
                      @input="handleRefAudioPathInput"
                    />
                    <button
                      type="button"
                      class="file-picker-btn"
                      title="选择参考音频文件"
                      aria-label="选择参考音频文件"
                      @click="triggerRefAudioSelect"
                    >
                      <font-awesome-icon icon="fa-solid fa-folder-open" />
                    </button>
                    <input
                      ref="refAudioInput"
                      type="file"
                      accept=".wav,.flac,.ogg,.aif,.aiff"
                      style="display: none"
                      @change="handleRefAudioSelect"
                    />
                  </div>
                </div>
                <div class="divider"></div>

                <div class="setting-from">
                  <div class="title">
                    <label for="promptText">参考文本</label>
                    <div class="description">对应参考音频的文本</div>
                  </div>
                  <input
                    id="promptText"
                    v-model="formData.gsvSetting.promptText"
                    type="text"
                    placeholder="留空则使用默认助手的参考文本"
                  />
                </div>
                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label for="textLang">输出语音语言</label>
                    <div class="description">设置助手的语音输出语言</div>
                  </div>
                  <select id="textLang" v-model="formData.gsvSetting.textLang" default-value="zh">
                    <option value="zh">中文</option>
                    <option value="en">英文</option>
                    <option value="ja">日文</option>
                  </select>
                </div>
                <div class="divider"></div>
                <div class="setting-from">
                  <div class="title">
                    <label for="refTextLang">参考语音语言</label>
                    <div class="description">设置语音合成的参考语音的语言</div>
                  </div>
                  <select
                    id="refTextLang"
                    v-model="formData.gsvSetting.promptLang"
                    default-value="zh"
                  >
                    <option value="zh">中文</option>
                    <option value="en">英文</option>
                    <option value="ja">日文</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
          <!-- 资产管理选项卡 -->
          <div v-show="activeTab === 'assets'">
            <div class="settings-section">
              <h4>角色立绘</h4>
              <div class="asset-upload-section">
                <div class="asset-item">
                  <div class="upload-container">
                    <div
                      v-if="
                        assistantAssets.characterImages &&
                        assistantAssets.characterImages.length > 0
                      "
                      class="asset-preview-list"
                    >
                      <div v-if="assistantAssets.characterImages" class="image-preview-item">
                        <img class="image-preview" :src="characterPreview" alt="角色立绘" />

                        <button type="button" class="remove-asset" @click="removeCharacterImage()">
                          ×
                        </button>
                      </div>
                    </div>
                    <button
                      v-else
                      type="button"
                      class="upload-placeholder"
                      @click="triggerCharacterImageUpload"
                    >
                      <font-awesome-icon icon="fa-solid fa-image" />
                      <div>选择立绘图片</div>
                    </button>
                    <input
                      id="characterImages"
                      ref="characterImageInput"
                      type="file"
                      accept="image/*"
                      style="display: none"
                      @change="handleCharacterImageSelect"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div class="settings-section">
              <h4>Live2D 模型</h4>
              <div class="asset-upload-section">
                <div class="asset-item">
                  <label>支持 ZIP 压缩包</label>
                  <div class="upload-container">
                    <div v-if="live2dModelInfo.name" class="live2d-model-info">
                      <div class="model-icon-container">
                        <font-awesome-icon icon="fa-solid fa-box" />
                      </div>
                      <div class="model-info-container">
                        <div class="model-info-item">
                          <span class="info-label">文件名称:</span>
                          <span class="info-value">{{ live2dModelInfo.name }}</span>
                        </div>
                        <div v-if="live2dModelInfo.size" class="model-info-item">
                          <span class="info-label">文件大小:</span>
                          <span class="info-value">{{ formatFileSize(live2dModelInfo.size) }}</span>
                        </div>
                        <div v-if="assistantAssets.live2d.modelJsonPath" class="model-info-item">
                          <span class="info-label">主JSON路径:</span>
                          <span class="info-value">{{ assistantAssets.live2d.modelJsonPath }}</span>
                        </div>
                      </div>
                      <div
                        v-if="live2dModelInfo.progress > 0 && live2dModelInfo.progress < 100"
                        class="upload-progress"
                      >
                        <div class="progress-bar">
                          <div
                            class="progress-fill"
                            :style="{ width: live2dModelInfo.progress + '%' }"
                          ></div>
                        </div>
                        <span class="progress-text">{{ live2dModelInfo.progress }}%</span>
                      </div>
                      <button type="button" class="remove-asset" @click="removeLive2dModel">
                        ×
                      </button>
                    </div>

                    <button
                      v-else
                      type="button"
                      class="upload-placeholder"
                      @click="triggerLive2dModelUpload"
                    >
                      <font-awesome-icon icon="fa-solid fa-box" />
                      <div>选择 Live2D 模型</div>
                    </button>
                    <input
                      id="live2dModel"
                      ref="live2dModelInput"
                      type="file"
                      accept=".zip"
                      style="display: none"
                      @change="handleLive2dModelSelect"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </section>
    </div>
    <ConfirmDialog
      v-model="confirmExit"
      title="放弃未保存的修改？"
      message="继续后，本次填写的内容和选择的文件将被丢弃。"
      @confirm="discard"
    />
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch, onMounted, nextTick, onUnmounted } from 'vue'
import { onBeforeRouteUpdate, onBeforeRouteLeave, useRouter } from 'vue-router'
import type { NavigationGuard } from 'vue-router'
import PageHeading from '../components/main/PageHeading.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import type { VoicePreset } from '@shared/types/desktopRuntime'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import type { AssistantAssets, AssistantInfo } from '@renderer/services/assistantManager'
import { AssistantManager } from '@renderer/services/assistantManager'
import { NotificationService } from '@renderer/services/NotificationService'

const props = defineProps<{ editingAssistant: AssistantInfo | null }>()
const emit = defineEmits<{ cancel: []; success: [] }>()
const router = useRouter()

const assistantManager = AssistantManager.getInstance()
const notificationService = NotificationService.getInstance()
const uploadNotificationKey = 'assistant-assets-upload-progress'

// 选项卡配置
const tabs = [
  { label: '基本信息', value: 'basic', icon: 'fa-solid fa-user' },
  { label: '对话设定', value: 'dialogue', icon: 'fa-solid fa-comment-dots' },
  { label: '记忆与语音', value: 'advanced', icon: 'fa-solid fa-sliders' },
  { label: '角色资源', value: 'assets', icon: 'fa-solid fa-box-open' }
]

// 当前活动选项卡
const activeTab = ref('basic')

// 是否为编辑模式
const isEditMode = !!props.editingAssistant

// 加载状态
const isSubmitting = ref(false)

// 文件上传相关
const fileInput = ref<HTMLInputElement>()
const previewImage = ref('')
const selectedFile = ref<File | null>(null)
// 助手资产配置
const assistantAssets = ref<AssistantAssets>({
  assistantName: '',
  characterImages: '',
  live2d: {
    modelPath: '',
    modelJsonPath: ''
  }
})

// 文件上传相关引用
const characterImageInput = ref<HTMLInputElement>()
const live2dModelInput = ref<HTMLInputElement>()
const selectedCharacterImages = ref<File[]>([])
const selectedLive2dModel = ref<File | null>(null)
const refAudioInput = ref<HTMLInputElement>()
const selectedRefAudioFile = ref<File | null>(null)
const originalVoicePaths = ref({
  refAudioPath: ''
})
const assetsDirty = ref(false)
const dirtyAssetTypes = ref<Set<string>>(new Set())

// 表单数据
const formData = ref<AssistantInfo>(createNullAssistant())

// Live2D模型信息
const live2dModelInfo = ref({
  name: '',
  path: '',
  size: 0,
  progress: 0
})

// 预设资源列表
const presets = ref<VoicePreset[]>([])
const selectedPresetName = ref('')

/**
 * 创建一个空的助手信息对象
 * @returns 空的助手信息对象
 */
function createNullAssistant(): AssistantInfo {
  return {
    name: '',
    alias: '',
    user: '',
    avatar: '',
    birthday: '',
    height: '',
    weight: '',
    description: '',
    personality: '',
    messageExamples: [],
    extraDescription: '',
    userState: {
      firstMeetTime: 0,
      love: 0,
      updatedAt: 0,
      assetsLastModified: 0
    },
    mask: '',
    customPrompt: '',
    startWith: [],
    settings: {
      enableLongMemory: true,
      enableLongMemorySearchEnhance: true,
      enableCoreMemory: true,
      longMemoryThreshold: 0.38,
      enableLoreBooks: true,
      loreBooksThreshold: 0.5,
      loreBooksDepth: 3,
      enableEmotionSystem: false,
      enableEmotionPersist: false,
      contextLength: 40
    },
    gsvSetting: {
      textLang: '',
      genieModelDir: '',
      refAudioPath: '',
      promptText: '',
      promptLang: '',
      seed: -1,
      topK: 30,
      batchSize: 20,
      extra: {
        text_split_method: 'cut0'
      },
      extraRefAudio: {}
    },
    emotionSetting: {}
  }
}

const form = ref<HTMLFormElement>()
const loading = ref(isEditMode)
const importing = ref(false)
const busy = computed(() => loading.value || isSubmitting.value || importing.value)
const changed = ref(false)
const confirmExit = ref(false)
let afterDiscard: (() => void) | undefined
const characterPreview = computed(() => {
  const url = assistantAssets.value.characterImages
  return /^(data:|blob:|app-resource:)/.test(url) ? url : 'app-resource://' + url
})

function askBeforeLeaving(action: () => void): void {
  if (busy.value) return
  if (!changed.value) {
    action()
    return
  }
  afterDiscard = action
  confirmExit.value = true
}
function discard(): void {
  afterDiscard?.()
  afterDiscard = undefined
}
function requestExit(): void {
  askBeforeLeaving(() => emit('cancel'))
}
function requestZip(): void {
  askBeforeLeaving(() => void importPackage())
}
const guard: NavigationGuard = (to) => {
  if (busy.value) return false
  if (!changed.value) return true
  askBeforeLeaving(() => {
    changed.value = false
    void router.replace(to.fullPath)
  })
  return false
}
onBeforeRouteUpdate(guard)
onBeforeRouteLeave(guard)
function escape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  if (confirmExit.value) confirmExit.value = false
  else requestExit()
}

watch(
  activeTab,
  () => {
    if (form.value) form.value.scrollTop = 0
  },
  { flush: 'post' }
)
onMounted(async () => {
  document.addEventListener('keydown', escape)
  void fetchPresets()
  const newAssistant = props.editingAssistant
  if (!newAssistant) return
  try {
    // 设置表单数据为编辑的助手信息
    formData.value = {
      ...newAssistant,
      // 确保嵌套对象正确初始化
      settings: { ...newAssistant.settings },
      gsvSetting: { ...newAssistant.gsvSetting },
      startWith: [...(newAssistant.startWith || [])],
      messageExamples: [...(newAssistant.messageExamples || [])]
    }
    originalVoicePaths.value = {
      refAudioPath: normalizeStoredResourcePath(
        newAssistant.name,
        'voice',
        newAssistant.gsvSetting?.refAudioPath || ''
      )
    }
    selectedRefAudioFile.value = null

    // 如果有头像，设置预览
    if (newAssistant.avatar) {
      // 尝试使用 app-resource 协议加载头像
      previewImage.value = `app-resource://${newAssistant.avatar}?t=${Date.now()}`
    } else {
      previewImage.value = ''
    }

    const assets = await assistantManager.getAssistantAssetsByName(newAssistant.name)
    if (assets) {
      assistantAssets.value = assets
      const modelPath = assets.live2d?.modelPath
      if (modelPath)
        live2dModelInfo.value = {
          name: modelPath.split('/').pop() || modelPath,
          path: modelPath,
          size: 0,
          progress: 100
        }
    }
  } finally {
    loading.value = false
  }
})
onUnmounted(() => document.removeEventListener('keydown', escape))
watch(
  [formData, assetsDirty, selectedFile, selectedRefAudioFile, assistantAssets],
  () => {
    if (!loading.value && !isSubmitting.value) changed.value = true
  },
  { deep: true, flush: 'sync' }
)

async function importPackage(): Promise<void> {
  importing.value = true
  try {
    const selected = await window.api.system.selectFile({
      title: '选择 ZIP 角色包',
      buttonLabel: '导入',
      filters: [{ name: '角色压缩包', extensions: ['zip'] }]
    })
    if (!selected.success) {
      if (selected.error === '取消选择') return
      throw new Error(selected.error)
    }
    const result = await window.api.assistant.importAssistantFromZip(selected.filePath)
    if (!result.success) throw new Error(result.error)
    emit('success')
    notificationService.success({ title: '已导入「' + result.data.name + '」' })
  } catch (error) {
    notificationService.error({ title: '导入角色包失败', message: String(error) })
  } finally {
    importing.value = false
  }
}

// 工具函数
// 添加开场白
const addStartWith = (): void => {
  formData.value.startWith.push('')
}

// 移除开场白
const removeStartWith = (index: number): void => {
  formData.value.startWith.splice(index, 1)
}

// 添加对话案例
const addMessageExample = (): void => {
  formData.value.messageExamples.push('')
}

// 移除对话案例
const removeMessageExample = (index: number): void => {
  formData.value.messageExamples.splice(index, 1)
}

// 格式化文件大小
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 读取文件为 ArrayBuffer
function readFileAsBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const arrayBuffer = event.target?.result as ArrayBuffer
      resolve(arrayBuffer)
    }
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}

/**
 * 从文件路径中提取显示用的文件名
 * @param filePath 文件路径
 * @returns 显示用的文件名
 */
const extractDisplayFileName = (filePath: string): string => {
  if (!filePath) {
    return ''
  }
  const normalizedPath = filePath.replace(/^app-resource:\/\//, '').split('?')[0]
  const parts = normalizedPath.split('/').filter(Boolean)
  return parts[parts.length - 1] || ''
}

/**
 * 将存储的资源路径规范化为显示用的路径
 * @param assistantName 助手名称
 * @param subDir 资源子目录（如 'models' 或 'voice'）
 * @param storedPath 存储的资源路径
 * @returns 显示用的资源路径
 */
const normalizeStoredResourcePath = (
  assistantName: string,
  subDir: string,
  storedPath: string
): string => {
  if (!storedPath) {
    return ''
  }

  const cleaned = storedPath.replace(/^app-resource:\/\//, '').split('?')[0]
  if (cleaned.startsWith('assistants/')) {
    return cleaned
  }

  const fileName = extractDisplayFileName(cleaned)
  if (!fileName) {
    return ''
  }

  return `assistants/${assistantName}/assets/${subDir}/${fileName}`
}

const isLikelyRemotePath = (inputPath: string): boolean => {
  return /^(https?|wss?|ftp|s3):\/\//i.test(inputPath.trim())
}

const isLikelyLocalAbsolutePath = (inputPath: string): boolean => {
  const normalized = inputPath.trim()
  if (!normalized) {
    return false
  }
  return (
    /^[a-zA-Z]:[\\/]/.test(normalized) ||
    normalized.startsWith('\\\\') ||
    normalized.startsWith('/')
  )
}

const normalizeVoicePathForStorage = (inputPath: string): string => {
  const trimmed = inputPath.trim()
  if (!trimmed) {
    return ''
  }

  if (trimmed.startsWith('app-resource://') || trimmed.startsWith('assistants/')) {
    return extractDisplayFileName(trimmed)
  }

  return trimmed
}

const checkLocalPathExists = async (targetPath: string): Promise<boolean | null> => {
  if (typeof window.api.system?.pathExists !== 'function') {
    return null
  }

  const result = await window.api.system.pathExists(targetPath)
  if (!result.success) {
    console.warn('检查本地路径失败:', result.error)
    return null
  }

  return result.exists
}

const warnMissingLocalVoicePaths = async (): Promise<void> => {
  const pathChecks = [
    {
      label: '参考音频',
      path: formData.value.gsvSetting.refAudioPath,
      selectedFile: selectedRefAudioFile.value
    }
  ]

  const missingLocalPaths: string[] = []

  for (const item of pathChecks) {
    const trimmedPath = item.path?.trim() || ''
    if (!trimmedPath || item.selectedFile) {
      continue
    }

    if (isLikelyRemotePath(trimmedPath) || !isLikelyLocalAbsolutePath(trimmedPath)) {
      continue
    }

    const exists = await checkLocalPathExists(trimmedPath)
    if (exists === false) {
      missingLocalPaths.push(`${item.label}: ${trimmedPath}`)
    }
  }

  if (missingLocalPaths.length > 0) {
    notificationService.warning({
      title: '检测到本地路径不存在',
      message: `以下路径不存在，将跳过对应文件上传，仅保存路径与参数：\n${missingLocalPaths.join('\n')}`,
      duration: 7000
    })
  }
}

const triggerRefAudioSelect = (): void => {
  if (!isSubmitting.value) {
    refAudioInput.value?.click()
  }
}

const handleRefAudioPathInput = (): void => {
  selectedRefAudioFile.value = null
  if (refAudioInput.value) {
    refAudioInput.value.value = ''
  }
}

const handleRefAudioSelect = (event: Event): void => {
  const input = event.target as HTMLInputElement
  if (input.files && input.files[0]) {
    const file = input.files[0]
    selectedRefAudioFile.value = file
    const extension = getFileExtension(file.name)
    formData.value.gsvSetting.refAudioPath = `audio${extension}`
    assetsDirty.value = true
    dirtyAssetTypes.value.add('audio')
  }
}

const uploadVoiceResources = async (): Promise<boolean> => {
  if (!formData.value.name) {
    return false
  }

  try {
    const assistantName = formData.value.name

    if (selectedRefAudioFile.value) {
      const buffer = await readFileAsBuffer(selectedRefAudioFile.value)
      const extension = getFileExtension(selectedRefAudioFile.value.name)
      const targetAudioFileName = `audio${extension}`
      const saveResult = await window.api.assistant.saveAssistantResourceFile({
        fileData: buffer,
        assistantName,
        subDir: 'audio',
        fileName: targetAudioFileName,
        oldRelativePath: originalVoicePaths.value.refAudioPath
      })
      console.log('参考音频上传结果:', saveResult, '上传参数', {
        assistantName,
        targetAudioFileName,
        originalPath: originalVoicePaths.value.refAudioPath
      })
      if (!saveResult.success) {
        console.error('参考音频上传失败:', saveResult.error)
        return false
      }
      formData.value.gsvSetting.refAudioPath = targetAudioFileName
      originalVoicePaths.value.refAudioPath = saveResult.path
    }

    return true
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : '操作失败'
    console.error('语音资源上传异常:', errorMessage)
    return false
  }
}
// 具体逻辑
// 触发头像文件选择
const triggerFileInput = (): void => {
  if (!isSubmitting.value) {
    fileInput.value?.click()
  }
}

// 处理头像文件选择 - 只保存文件信息
async function handleAvatarFileSelect(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  if (input.files && input.files[0]) {
    const file = input.files[0]

    // 创建预览
    const reader = new FileReader()
    reader.onload = (e) => {
      previewImage.value = e.target?.result as string
    }
    reader.readAsDataURL(file)

    // 仅保存文件信息，不立即上传
    selectedFile.value = file
    assetsDirty.value = true
    dirtyAssetTypes.value.add('images')
  }
}

// 移除头像
const removeAvatar = (): void => {
  previewImage.value = ''
  selectedFile.value = null
  formData.value.avatar = ''
  if (fileInput.value) {
    fileInput.value.value = ''
  }
  assetsDirty.value = true
  dirtyAssetTypes.value.add('images')
}

// 触发角色立绘上传
const triggerCharacterImageUpload = (): void => {
  if (!isSubmitting.value) {
    characterImageInput.value?.click()
  }
}

// 处理角色立绘选择 - 只保存文件信息
const handleCharacterImageSelect = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement
  if (input.files && input.files.length > 0) {
    const files = Array.from(input.files)
    selectedCharacterImages.value = [...files]
    assetsDirty.value = true
    dirtyAssetTypes.value.add('images')

    // 只创建预览，不立即上传
    if (files.length > 0) {
      const reader = new FileReader()
      reader.onload = (e) => {
        // 这里可以设置预览，但不上传
        assistantAssets.value.characterImages = e.target?.result as string
      }
      reader.readAsDataURL(files[0])
    }
  }
}

// 移除角色立绘
const removeCharacterImage = (): void => {
  assistantAssets.value.characterImages = ''
  assetsDirty.value = true
  dirtyAssetTypes.value.add('images')
}

// 触发Live2D模型上传
const triggerLive2dModelUpload = (): void => {
  if (!isSubmitting.value) {
    live2dModelInput.value?.click()
  }
}

// 处理Live2D模型选择 - 只保存文件信息
const handleLive2dModelSelect = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement
  if (input.files && input.files[0]) {
    const file = input.files[0]
    selectedLive2dModel.value = file
    assetsDirty.value = true
    dirtyAssetTypes.value.add('live2d')

    // 更新模型信息，但不立即上传
    live2dModelInfo.value = {
      name: file.name,
      path: 'selected', // 设置一个临时路径值，表示已选择但未上传
      size: file.size,
      progress: 0
    }
  }
}

// 移除Live2D模型
const removeLive2dModel = (): void => {
  assistantAssets.value.live2d = {
    modelPath: '',
    modelJsonPath: ''
  }

  live2dModelInfo.value = {
    name: '',
    path: '',
    size: 0,
    progress: 0
  }

  selectedLive2dModel.value = null
  assetsDirty.value = true
  dirtyAssetTypes.value.add('live2d')
}

/**
 * 从文件名中提取文件扩展名
 * @param fileName
 * @returns 包含点的文件扩展名（如 .mp3），如果没有扩展名则返回空字符串
 */
function getFileExtension(fileName: string): string {
  const match = fileName.match(/\.([^.]+)$/)
  return match ? `.${match[1]}` : ''
}

// 上传头像
const uploadAvatar = async (): Promise<boolean> => {
  if (!selectedFile.value || !formData.value.name) {
    return true // 如果没有选择文件，认为上传成功
  }

  try {
    const fileBuffer = await readFileAsBuffer(selectedFile.value)

    // 调用IPC保存文件
    const saveResult = await window.api.assistant.saveAssistantImageFile(
      fileBuffer,
      formData.value.name,
      'avatar.png'
    )

    if (saveResult.success) {
      formData.value.avatar = saveResult.path
      return true
    } else {
      console.error('头像上传失败:', saveResult.error)
      return false
    }
  } catch (error) {
    // 获取详细的错误信息
    const errorMessage = error instanceof Error ? error.message : '操作失败'
    console.error('头像上传异常:', errorMessage)
    return false
  }
}

// 上传角色立绘
const uploadCharacterImages = async (): Promise<boolean> => {
  if (!selectedCharacterImages.value.length) {
    return true // 如果没有选择文件，认为上传成功
  }

  try {
    for (const file of selectedCharacterImages.value) {
      const arrayBuffer = await readFileAsBuffer(file)
      const fileName = `illustration`

      const result = await window.api.assistant.saveAssistantImageFile(
        arrayBuffer,
        formData.value.name,
        fileName
      )

      if (result.success) {
        assistantAssets.value.characterImages = 'app-resource://' + result.path
      } else {
        console.error('角色立绘上传失败:', result.error)
        return false
      }
    }
    return true
  } catch (error) {
    // 获取详细的错误信息
    const errorMessage = error instanceof Error ? error.message : '操作失败'
    console.error('角色立绘上传异常:', errorMessage)
    return false
  }
}

// 上传Live2D模型
const uploadLive2dModel = async (): Promise<boolean> => {
  if (!selectedLive2dModel.value) {
    return true // 如果没有选择文件，认为上传成功
  }

  try {
    const file = selectedLive2dModel.value
    const arrayBuffer = await readFileAsBuffer(file)

    try {
      // 上传并解压模型
      const result = await window.api.assistant.saveAndExtractLive2DModel(
        arrayBuffer,
        formData.value.name || assistantAssets.value.assistantName
      )

      if (result.success) {
        // 更新资产配置
        assistantAssets.value.live2d = {
          modelPath: result.path || '',
          modelJsonPath: result.mainJsonPath || ''
        }

        live2dModelInfo.value.path = result.path || ''
        live2dModelInfo.value.progress = 100
        return true
      } else {
        console.error('Live2D模型上传失败:', result.error)
        live2dModelInfo.value.progress = 0
        return false
      }
    } finally {
      // 解压完成后重置进度状态（供下一次上传使用）
      live2dModelInfo.value.progress = 0
    }
  } catch (error) {
    // 获取详细的错误信息
    const errorMessage = error instanceof Error ? error.message : '操作失败'
    console.error('Live2D模型上传异常:', errorMessage)
    live2dModelInfo.value.progress = 0
    return false
  }
}

// 保存助手资产配置
const saveAssistantAssets = async (): Promise<boolean> => {
  if (formData.value.name) {
    assistantAssets.value.assistantName = formData.value.name
    const assets = JSON.parse(JSON.stringify(assistantAssets.value))
    const saveResult = await assistantManager.saveAssistantAssets(assets)
    return saveResult
  }
  return false
}

// 从角色卡片导入助手信息
async function handleCharacterCardFileSelected(event: Event): Promise<void> {
  try {
    const input = event.target as HTMLInputElement
    if (!input.files || input.files.length === 0) {
      return
    }

    const file = input.files[0]
    importing.value = true
    // 调用API从图片中提取信息
    const importResult = await window.api.assistant.importAssistantFromCard(
      await file.arrayBuffer()
    )

    if (importResult.success) {
      const importData = importResult.data
      // 填充表单数据
      formData.value.name = importData.name || formData.value.name
      formData.value.extraDescription =
        importData.extraDescription || formData.value.extraDescription

      formData.value.messageExamples = importData.messageExamples || formData.value.messageExamples
      formData.value.startWith = importData.startWith || formData.value.startWith
      // 创建预览
      const reader = new FileReader()
      reader.onload = (e) => {
        previewImage.value = e.target?.result as string
      }
      reader.readAsDataURL(file)
      // 仅保存文件信息，不立即上传
      selectedFile.value = file
      assetsDirty.value = true
      dirtyAssetTypes.value.add('images')
      activeTab.value = 'basic'
      notificationService.success({
        message: '角色信息导入成功！'
      })
    } else {
      throw new Error(importResult.error || '无法读取角色卡')
    }
  } catch (error) {
    notificationService.error({ title: '导入角色卡失败', message: String(error) })
  } finally {
    importing.value = false
  }
}

// 触发角色卡导入
function triggerCharacterCardImport(): void {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.png,.jpg,.jpeg'
  input.onchange = async (event) => {
    await handleCharacterCardFileSelected(event)
  }
  input.click()
}

// 表单验证函数
const validateForm = (): boolean => {
  const missingFields: string[] = []

  // 仅校验基本信息中的必填字段；语音相关字段为空时由后端回退到默认助手配置
  if (!formData.value.name?.trim()) {
    missingFields.push('名字')
  }
  if (!Number(formData.value.height)) {
    missingFields.push('身高')
  }
  if (!Number(formData.value.weight)) {
    missingFields.push('体重')
  }
  if (!formData.value.birthday) {
    missingFields.push('生日')
  }

  // 如果有未填写的必填字段，显示提示
  if (missingFields.length > 0) {
    notificationService.error({
      message: `请填写以下必填字段：\n${missingFields.join('、')}`
    })
    return false
  }

  return true
}

// 提交表单
const handleSubmit = async (): Promise<void> => {
  // 检查助手名称是否为空或提交状态为true
  if (busy.value) {
    return
  }

  // 调用表单验证函数
  if (!validateForm() || !form.value?.checkValidity()) {
    activeTab.value = 'basic'
    await nextTick()
    form.value?.reportValidity()
    return
  }

  let stopUploadProgressListener: (() => void) | null = null

  try {
    // 设置提交状态为true，显示加载动画
    isSubmitting.value = true
    await warnMissingLocalVoicePaths()

    // 按顺序上传所有资源，如果任何上传失败则中断
    console.log('开始上传资源...')

    // 1. 上传头像
    if (!(await uploadAvatar())) {
      console.error('头像上传失败，取消提交')
      return
    }

    // 2. 上传角色立绘
    if (!(await uploadCharacterImages())) {
      console.error('角色立绘上传失败，取消提交')
      return
    }

    // 3. 上传Live2D模型
    if (!(await uploadLive2dModel())) {
      console.error('Live2D模型上传失败，取消提交')
      return
    }

    // 4. 上传语音资源（GPT/SOVITS/参考音频）
    if (!(await uploadVoiceResources())) {
      console.error('语音资源上传失败，取消提交')
      return
    }

    // 5. 保存资产配置
    if (!(await saveAssistantAssets())) {
      console.error('保存资产配置失败，取消提交')
      return
    }

    // 处理日期格式
    const processedFormData = {
      ...formData.value,
      gsvSetting: {
        ...formData.value.gsvSetting,
        // app-resource/assistants 路径兼容旧数据，仅保留文件名；手动输入地址保持原值
        refAudioPath: normalizeVoicePathForStorage(formData.value.gsvSetting.refAudioPath)
      },
      birthday: new Date(formData.value.birthday).toISOString().split('T')[0]
    }
    // 将响应式数据转换为普通JavaScript对象
    const plainProcessedFormData = JSON.parse(JSON.stringify(processedFormData))

    const currentAssistantName = formData.value.name
    const shouldTrackUploadProgress = assetsDirty.value
    if (shouldTrackUploadProgress) {
      notificationService.info({
        key: uploadNotificationKey,
        title: '正在上传助手资产',
        message: '准备上传 0%',
        duration: 0
      })

      stopUploadProgressListener = assistantManager.onUploadProgress(
        ({ assistantName, progress }) => {
          if (assistantName !== currentAssistantName) {
            return
          }

          notificationService.info({
            key: uploadNotificationKey,
            title: '正在上传助手资产',
            message: `上传进度 ${progress}%`,
            duration: 0
          })
        }
      )
    }

    if (isEditMode && props.editingAssistant) {
      // 编辑模式：更新助手信息
      const updatedAssistant: AssistantInfo = {
        ...props.editingAssistant,
        ...plainProcessedFormData,
        userState: {
          ...props.editingAssistant.userState,
          updatedAt: Math.floor(Date.now() / 1000)
        }
      }

      const shouldUploadAssets = assetsDirty.value
      const assetTypes =
        shouldUploadAssets && dirtyAssetTypes.value.size > 0
          ? Array.from(dirtyAssetTypes.value)
          : undefined
      const updateResult = await assistantManager.updateAssistant(updatedAssistant, {
        uploadAssets: shouldUploadAssets,
        assetTypes
      })

      if (stopUploadProgressListener) {
        stopUploadProgressListener()
        stopUploadProgressListener = null
      }

      if (updateResult.success) {
        if (shouldTrackUploadProgress) {
          notificationService.success({
            key: uploadNotificationKey,
            title: '助手资产上传完成',
            message: '上传进度 100%',
            duration: 1500
          })
        }
        notificationService.success({
          title: '已保存修改',
          message: formData.value.name,
          duration: 1800
        })
        emit('success')
      } else {
        if (shouldTrackUploadProgress) {
          notificationService.error({
            key: uploadNotificationKey,
            title: '助手资产上传失败',
            message: updateResult.error || '上传失败',
            duration: 3000
          })
        }
        notificationService.error({
          message: `更新助手失败: ${updateResult.error}`
        })
      }
    } else {
      // 添加模式：创建新助手
      const assistantInfo: AssistantInfo = {
        ...plainProcessedFormData,
        userState: {
          firstMeetTime: Math.floor(Date.now() / 1000),
          love: 0,
          updatedAt: Math.floor(Date.now() / 1000),
          assetsLastModified: Math.floor(Date.now() / 1000)
        }
      }

      // 添加新助手
      const assetTypes =
        dirtyAssetTypes.value.size > 0 ? Array.from(dirtyAssetTypes.value) : undefined
      const addStatus = await assistantManager.addAssistant(assistantInfo, { assetTypes })

      if (stopUploadProgressListener) {
        stopUploadProgressListener()
        stopUploadProgressListener = null
      }

      if (addStatus) {
        if (shouldTrackUploadProgress) {
          notificationService.success({
            key: uploadNotificationKey,
            title: '助手资产上传完成',
            message: '上传进度 100%',
            duration: 1500
          })
        }
        notificationService.success({
          title: '已添加助手',
          message: formData.value.name,
          duration: 1800
        })
        emit('success')
      } else {
        notificationService.error({
          key: uploadNotificationKey,
          title: '添加助手失败',
          message: '请检查助手名称和资源文件',
          duration: 3000
        })
      }
    }
  } catch (error) {
    // 获取详细的错误信息
    const errorMessage = error instanceof Error ? error.message : '操作失败'
    notificationService.error({
      key: uploadNotificationKey,
      title: '助手资产上传失败',
      message: errorMessage,
      duration: 3000
    })
    console.error(isEditMode ? '更新助手失败:' : '添加助手失败:', errorMessage)
  } finally {
    if (stopUploadProgressListener) {
      stopUploadProgressListener()
      stopUploadProgressListener = null
    }
    // 无论成功或失败，都将提交状态设为false
    isSubmitting.value = false
  }
}

// 获取预设资源列表
const fetchPresets = async (): Promise<void> => {
  try {
    presets.value = (await window.moechatRuntime.listVoicePresets()).filter((p) => p.type === 'gsv')
  } catch (error) {
    console.error('获取预设资源列表失败:', error)
    presets.value = []
  }
}

// 应用选中的预设到语音配置
const applySelectedPreset = (): void => {
  if (!selectedPresetName.value) return

  const preset = presets.value.find((p) => p.name === selectedPresetName.value)
  if (!preset) return

  formData.value.gsvSetting.genieModelDir = preset.files.genieModelDir ?? ''
  formData.value.gsvSetting.refAudioPath = preset.files.refAudio
  formData.value.gsvSetting.promptText = preset.config.promptText
  formData.value.gsvSetting.textLang = preset.config.textLang
  formData.value.gsvSetting.promptLang = preset.config.promptLang
}
</script>
<style scoped>
.assistant-editor {
  height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  padding: var(--page-padding);
  padding-bottom: clamp(106px, 15.7vh, 133px);
  gap: clamp(12px, 1.8vh, 22px);
  font:
    14px/1.55 'Microsoft YaHei UI',
    sans-serif;
  text-align: left;
  color: #423c50;
  --line: #f1e6ee;
}
h2,
h4 {
  margin: 0;
}
button {
  font: inherit;
  cursor: pointer;
  border: none;
  background: transparent;
  color: inherit;
}
button:disabled {
  opacity: 0.6;
  cursor: default;
}
button:focus-visible {
  outline: 2px solid #ae5682;
  outline-offset: -2px;
}
.editor-header,
.actions,
.actions button,
.editor-paper header,
.tab-btn,
.setting-from,
.voice-file-picker,
.live2d-model-info {
  display: flex;
  align-items: center;
  gap: 10px;
}
.editor-header,
.editor-paper header,
.setting-from {
  justify-content: space-between;
}
.actions button {
  background: #fff;
  border: 1px solid #efdee8;
  border-radius: 22px;
  padding: 9px 17px;
  font-weight: 600;
  color: #65566d;
  gap: 6px;
}
.actions button:hover {
  background: #fff5fa;
  color: #bd416b;
}
.actions .import {
  background: none;
  border-color: transparent;
  font-weight: 500;
}
.import svg {
  color: #d86790;
}
.actions .submit-btn {
  background: #f76e98;
  color: white;
  border-color: transparent;
}
.actions .submit-btn:hover {
  background: #e9608b;
  color: white;
}
.workspace-grid {
  display: grid;
  grid-template-columns: clamp(220px, 21vw, 335px) minmax(0, 1fr);
  gap: clamp(14px, 1.45vw, 26px);
}
.editor-side,
.editor-paper {
  border-radius: 22px;
  border: 1px solid var(--glass-line, var(--line));
  background: var(--sheet, white);
  backdrop-filter: var(--glass-filter, none);
  overflow: hidden;
  box-shadow: var(--glass-shadow, 0 5px 20px #9b688512);
  min-height: 0;
}
.workspace-grid {
  grid-template-rows: minmax(0, 1fr);
}
.editor-side {
  background: var(--veil, white);
  text-align: center;
  overflow: auto;
  padding: clamp(12px, 2.8vh, 36px) 16px;
}
.portrait {
  width: clamp(95px, 17vh, 205px);
  margin: auto;
  position: relative;
}
.avatar-button {
  display: grid;
  width: 100%;
  aspect-ratio: 1;
  place-items: center;
  position: relative;
  overflow: hidden;
  border-radius: 35%;
  border: 4px solid white;
  padding: 0;
  background: #ffedf6;
  box-shadow: 0 3px 12px #a2577c21;
}
.avatar-button img {
  width: 100%;
  height: 100%;
  position: absolute;
  object-fit: cover;
  object-position: 50% 20%;
}
.avatar-button svg {
  font-size: clamp(34px, 6vh, 74px);
  color: #edaac6;
  translate: 0 -20%;
}
.avatar-button span {
  font-size: 13px;
  background: #5248639e;
  position: absolute;
  bottom: 0;
  width: 100%;
  color: white;
  padding: 4px 0 7px;
}
.remove-avatar,
.remove-example,
.remove-asset {
  position: absolute;
  right: 2px;
  top: 2px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #fff0f6;
  color: #c2476f;
  font: 20px/1 system-ui;
}
.editor-side strong {
  display: block;
  font:
    clamp(20px, 2.7vh, 33px)/1.4 'SanJiFangYuanFont',
    'Microsoft YaHei UI',
    sans-serif;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  margin: 1.4vh auto 2.5vh;
}
.editor-side nav {
  display: grid;
  border-top: 1px dashed #f3c5d7;
  padding-top: 2vh;
  gap: clamp(4px, 1vh, 14px);
}
.tab-btn {
  font-weight: 600;
  border-radius: 14px;
  width: 100%;
  padding: 0 12%;
  height: clamp(39px, 6.1vh, 64px);
  gap: 14px;
}
.tab-btn svg {
  width: 18px;
  color: #db729c;
}
.tab-btn:nth-child(2) svg {
  color: #77aadf;
}
.tab-btn:nth-child(3) svg {
  color: #967cda;
}
.tab-btn:nth-child(4) svg {
  color: #e5a057;
}
.tab-btn:hover {
  background: #fff7fa;
}
.tab-btn.active {
  background: #ffeaf3;
  color: #c04171;
}
.editor-paper {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  --inset: clamp(18px, 2.3vw, 40px);
}
.editor-paper header {
  padding: clamp(12px, 2vh, 24px) var(--inset);
  border-bottom: 1px solid var(--line);
}
h2 {
  font-size: clamp(18px, 1.4vw, 24px);
}
small {
  color: #b0567d;
}
#assistant-form {
  padding: clamp(14px, 2.5vh, 32px) var(--inset) 48px;
  overflow: auto;
  scrollbar-gutter: stable;
}
.basic,
.dialogue,
.fields,
.form-group,
.message-examples {
  display: grid;
  gap: clamp(14px, 2.1vh, 24px);
}
.fields {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  column-gap: 22px;
}
.form-group {
  gap: 7px;
  min-width: 0;
}
.form-group label:has(+ input:required:not(:disabled))::after {
  content: ' *';
  color: #df658c;
}
.form-group label,
h4,
.title label {
  font-weight: 600;
}
input,
select,
textarea {
  min-width: 0;
  width: 100%;
  border: 1px solid #ede6ef;
  border-radius: 12px;
  background: #fcfafd;
  color: #554a5e;
  font: inherit;
  padding: 9px 13px;
  user-select: text;
}
textarea {
  resize: vertical;
  display: block;
  line-height: 1.7;
}
input:disabled {
  color: #918698;
  background: #f6f3f7;
}
input:focus,
textarea:focus,
select:focus {
  outline: none;
  border-color: #f387ad;
  background: white;
  box-shadow: 0 0 0 3px #ffedf5;
}
input::placeholder,
textarea::placeholder {
  color: #a59baa;
}
.example-item,
.image-preview-item,
.live2d-model-info,
.voice-file-picker {
  position: relative;
}
.example-item textarea {
  padding-right: 40px;
}
.add-example,
.upload-placeholder {
  border: 1.5px dashed #eec5d7;
  color: #c55c84;
  background: #fff9fc;
  border-radius: 12px;
  padding: 12px;
}
.add-example:hover,
.upload-placeholder:hover {
  background: #ffedf5;
}
.settings-section + .settings-section {
  margin-top: 24px;
}
h4 {
  font-size: 17px;
  margin-bottom: 10px;
}
.setting-item {
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 0 18px;
}
.setting-from {
  padding: 14px 0;
}
.setting-from > input,
.setting-from select,
.voice-file-picker {
  width: 48%;
}
.description,
.asset-item > label {
  font-size: 13px;
  color: #8d8197;
}
.divider {
  height: 1px;
  background: var(--line);
}
.voice-file-picker .file-picker-btn {
  color: #cb6388;
}
.upload-placeholder {
  width: 100%;
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 30px;
}
.upload-placeholder svg {
  font-size: 24px;
}
.upload-container {
  margin-top: 9px;
}
.image-preview-item,
.live2d-model-info {
  border-radius: 14px;
  background: #fcf8fc;
  padding: 20px 32px;
  overflow-wrap: anywhere;
}
.image-preview {
  height: 22vh;
  width: 100%;
  object-fit: contain;
}
.model-icon-container {
  font-size: 25px;
  color: #ae91d4;
}
.info-label {
  color: #86798a;
  margin-right: 8px;
}
.progress-bar {
  height: 4px;
  background: #f1e3ed;
}
.progress-fill {
  background: #fc88aa;
  height: 100%;
}
@media (max-height: 700px) {
  .editor-side {
    padding-top: 13px;
  }
  .editor-side strong {
    margin: 6px 0 12px;
  }
  .editor-side nav {
    padding-top: 10px;
    gap: 3px;
  }
  input,
  textarea {
    padding-block: 6px;
  }
  .basic,
  .fields {
    row-gap: 11px;
  }
  .form-group {
    gap: 4px;
  }
}
</style>
