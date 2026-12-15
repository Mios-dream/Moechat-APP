<template>
  <dialog
    ref="panel"
    aria-labelledby="preferences-title"
    @cancel.prevent="close"
    @click.self="close"
  >
    <section>
      <header>
        <h2 id="preferences-title">助手设置</h2>
        <button aria-label="关闭设置" @click="close"><font-awesome-icon icon="xmark" /></button>
      </header>
      <div class="row">
        锁定助手位置
        <button class="reset" @click="emit('reset')">重置位置</button>
        <ToggleSwitch v-model="locked" />
      </div>
      <div v-for="row in options" :key="row.key" class="row">
        <span
          >{{ row.name }}<small v-if="'tip' in row">{{ row.tip }}</small></span
        >
        <ToggleSwitch
          :model-value="config[row.key]"
          @update:model-value="store.updateConfig(row.key, $event)"
        />
      </div>
      <div class="row">
        助手音量
        <div class="volume">
          <VolumeSlider
            :model-value="Math.round(config.volume * 100)"
            @update:model-value="store.updateConfig('volume', $event / 100)"
          />
        </div>
      </div>
      <div class="row">
        <label for="initiative">主动等级</label>
        <select id="initiative" :value="config.initiativeLevel" @change="changeLevel">
          <option value="low">低</option>
          <option value="medium">中</option>
          <option value="high">高</option>
        </select>
      </div>
      <div class="row">
        渲染帧率
        <FpsSelector
          :model-value="config.renderFps"
          @update:model-value="store.updateConfig('renderFps', $event)"
        />
      </div>
      <div class="row">
        <span
          >桌宠聊天快捷键<small>{{ error || '按下组合键进行更改' }}</small></span
        >
        <button class="key" @click="capture = true" @blur="capture = false" @keydown="record">
          {{ capture ? '等待按键…' : config.chatShortcut }}
        </button>
      </div>
    </section>
  </dialog>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import ToggleSwitch from '../ToggleSwitch.vue'
import VolumeSlider from '../VolumeSlider.vue'
import FpsSelector from '../FpsSelector.vue'
import { useConfigStore } from '../../stores/useConfigStore'
const store = useConfigStore()
const { config } = storeToRefs(store)
const locked = defineModel<boolean>('locked', { required: true })
const emit = defineEmits<{ reset: []; close: [] }>()
const panel = ref<HTMLDialogElement>()
const capture = ref(false)
const error = ref('')
const options = [
  { key: 'appSpeechBoard', name: '应用内台词板' },
  { key: 'desktopSpeechBoard', name: '桌面台词板' },
  { key: 'autoChat', name: '语音唤醒', tip: '呼唤助手名字时启动聊天' },
  { key: 'idleEvent', name: '随机行为' },
  { key: 'quietMode', name: '安静模式', tip: '暂停自动互动和语音唤醒' }
] as const
onMounted(() => panel.value?.showModal())
function close(): void {
  panel.value?.close()
  emit('close')
}
function changeLevel(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value === 'low' || value === 'medium' || value === 'high')
    void store.updateConfig('initiativeLevel', value)
}
async function record(event: KeyboardEvent): Promise<void> {
  if (!capture.value || event.key === 'Tab') return
  event.preventDefault()
  if (event.key === 'Escape') {
    capture.value = false
    return
  }
  const keys = [
    event.ctrlKey && 'Ctrl',
    event.shiftKey && 'Shift',
    event.altKey && 'Alt',
    event.metaKey && 'Meta'
  ].filter(Boolean)
  if (!keys.length || !/^([a-z0-9]|F\d{1,2})$/i.test(event.key)) return
  capture.value = false
  const value = [...keys, event.key.toUpperCase()].join('+')
  try {
    if (!(await window.api.assistant.registerChatShortcut(value))) throw new Error()
    await store.updateConfig('chatShortcut', value)
    error.value = ''
  } catch {
    error.value = '注册失败，请换一个组合键'
  }
}
</script>
<style scoped>
dialog {
  padding: 0;
  width: 480px;
  border: none;
  max-height: calc(100vh - 85px);
  border-radius: 22px;
  color: #343643;
  box-shadow: 0 14px 54px #271a4138;
}
dialog::backdrop {
  background: #2d233f55;
}
section {
  padding: 0 26px 14px;
}
header,
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
header {
  position: sticky;
  top: 0;
  background: white;
  z-index: 2;
  padding: 20px 0 14px;
}
h2 {
  font-size: 20px;
  margin: 0;
}
.row {
  min-height: 54px;
  font-size: 14px;
  border-top: 1px solid #eeeef3;
  gap: 14px;
}
small {
  color: #767887;
  display: block;
  font-size: 12px;
  margin-top: 2px;
}
button,
select {
  border: none;
  background: #f4f4f8;
  color: inherit;
  border-radius: 9px;
  cursor: pointer;
  font: inherit;
  padding: 6px 12px;
}
button {
  font-family: 'LoliFont';
}
button:hover {
  color: var(--theme-color);
}
.reset {
  margin-left: auto;
}
.key,
select {
  min-width: 106px;
}
.key:focus {
  outline: 2px solid var(--theme-color);
}
.volume {
  width: 200px;
}
</style>
