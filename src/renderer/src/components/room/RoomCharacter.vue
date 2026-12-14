<template>
  <canvas id="l2d-canvas" :key="canvasKey" data-room :class="{ ready }" aria-hidden="true" />
  <button
    v-if="!ready && (!assistant || failure || portrait)"
    class="stand-in"
    aria-label="与助手对话"
    @click="emit('talk')"
  >
    <img :src="portrait || fallback" alt="" @error="portrait = ''" />
  </button>
  <div v-if="failure" class="failure" role="status">
    {{ failure }}
    <button @click="load">重试</button>
    <button @click="emit('manage')">助手管理</button>
  </div>
</template>
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { ChatManager } from '../../chat/ChatManager'
import { Live2DManager } from '../../services/Live2dManager'
import { AssistantManager } from '../../services/assistantManager'
import { useConfigStore } from '../../stores/useConfigStore'
import { InteractionSystem } from '../../core/interaction/InteractionSystem'
import fallback from '../../assets/images/assistant_avatar.png'

const props = defineProps<{ assistant: string; locked: boolean; idle: boolean }>()
const emit = defineEmits<{ talk: []; manage: [] }>()
const live = Live2DManager.getInstance()
const interaction = InteractionSystem.getInstance()
const manager = AssistantManager.getInstance()
const config = useConfigStore()
const ready = ref(false)
const failure = ref('')
const portrait = ref('')
const canvasKey = ref(0)
let resizeTimer: ReturnType<typeof setTimeout>
let offDownload: () => void
function reset(): void {
  if (ready.value) live.resetModelTransform()
}
function resize(): void {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(reset, 150)
}
defineExpose({ reset })

async function load(): Promise<void> {
  const seq = ++canvasKey.value
  ready.value = false
  failure.value = ''
  portrait.value = ''
  live.destroy()
  if (!props.assistant) return
  try {
    const assets = await manager.getAssistantAssetsByName(props.assistant)
    if (seq !== canvasKey.value) return
    if (assets?.characterImages) portrait.value = 'app-resource://' + assets.characterImages
    if (!assets?.live2d?.modelJsonPath) throw new Error('未找到 Live2D 模型')
    await nextTick()
    if (seq !== canvasKey.value) return
    live.setFPS(config.config.renderFps)
    await live.init('l2d-canvas', 'app-resource://' + assets.live2d.modelJsonPath, true)
    if (seq !== canvasKey.value) return
    live.setLocked(props.locked)
    live.initListeners()
    live.onTap((part) => {
      if (part === 'head.light' || part === 'head.heavy') {
        if (!config.config.quietMode) interaction.triggerEvent('live2d.stroke.' + part)
      } else emit('talk')
    })
    if (config.config.sleepMode) live.enterSleepMode()
    ready.value = true
  } catch (error) {
    if (seq !== canvasKey.value) return
    console.warn('助手模型加载失败', error)
    live.destroy()
    failure.value =
      (error as Error).message === '未找到 Live2D 模型'
        ? '未找到 Live2D 模型'
        : '立绘加载失败，请检查助手资源'
  }
}
onMounted(() => {
  window.addEventListener('resize', resize)
  offDownload = window.api.assistant.onDownloadProgress((p) => {
    if (p.status === 'completed' && !ready.value && p.assistantName === props.assistant) void load()
  })
  void load()
})
watch(() => props.assistant, load)
// 日常动作独立于模型请求，不写入历史，不打断现有的触摸或语音。
watch(
  () => ready.value && props.idle && config.config.idleEvent,
  (enabled, _, onCleanup) => {
    if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const chat = ChatManager.getInstance()
    let finish: (() => void) | undefined
    let resetTimer: ReturnType<typeof setTimeout>
    function stop(): void {
      clearTimeout(resetTimer)
      finish?.()
      finish = undefined
    }
    const interval = setInterval(() => {
      if (document.hidden || chat.isChatting || chat.getReplyStatus()) return
      finish = live.glanceAtWindow()
      resetTimer = setTimeout(stop, 3100)
    }, 48000)
    document.addEventListener('pointerdown', stop)
    onCleanup(() => {
      document.removeEventListener('pointerdown', stop)
      clearInterval(interval)
      stop()
    })
  }
)
watch(
  () => props.locked,
  (v) => live.setLocked(v)
)
watch(
  () => config.config.renderFps,
  (fps) => live.setFPS(fps)
)
onUnmounted(() => {
  ++canvasKey.value
  offDownload?.()
  clearTimeout(resizeTimer)
  window.removeEventListener('resize', resize)
  live.destroy()
})
</script>
<style scoped>
canvas {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.4s;
  pointer-events: none;
}
canvas.ready {
  opacity: 1;
  pointer-events: auto;
}
.stand-in {
  background: none;
  border: none;
  position: absolute;
  left: 33%;
  top: 6%;
  transform: translateX(-50%);
  height: 170%;
  padding: 0;
  cursor: pointer;
}
.stand-in img {
  height: 100%;
  max-width: 54vw;
  object-fit: contain;
  object-position: top center;
  filter: drop-shadow(0 5px 14px #77516f35);
}
.failure {
  position: absolute;
  bottom: 22px;
  left: 24px;
  border-radius: 14px;
  padding: 12px;
  background: white;
  color: #626479;
  font-size: 13px;
  box-shadow: 0 3px 16px #4b326622;
}
.failure button {
  border: none;
  cursor: pointer;
  color: #af3b63;
  background: #fff2f6;
  padding: 6px 10px;
  border-radius: 8px;
  margin-left: 5px;
}
</style>
