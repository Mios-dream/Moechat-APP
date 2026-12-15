<template>
  <Transition name="drawer">
    <section v-if="visible" aria-label="对话" class="chat-drawer" @keydown.esc.stop="close">
      <header>
        <img :src="avatar" alt="" />
        <strong>{{ assistant }}</strong>
        <button
          v-if="!draft.note"
          :disabled="busy || !turns.length"
          title="清空聊天记录"
          aria-label="清空聊天记录"
          @click="confirmClear = true"
        >
          <font-awesome-icon icon="trash" />
        </button>
        <button aria-label="关闭对话" title="关闭对话 (Esc)" @click="close">
          <font-awesome-icon icon="xmark" />
        </button>
      </header>
      <div v-if="confirmClear" class="notice" role="alert">
        清空与{{ assistant }}的全部聊天记录？此操作无法撤销。
        <button @click="confirmClear = false">取消</button>
        <button class="primary" @click="clear">清空</button>
      </div>
      <div v-if="draft.note" class="note-card">
        <div>
          <font-awesome-icon icon="sticky-note" /> 夜间便签 <time>{{ draft.note.day }}</time>
        </div>
        <p>{{ draft.note.prompt }}</p>
        <div class="note-actions">
          <button :disabled="busy || saving" @click="endNote">
            {{ draft.note.lines.length ? '结束，不保存' : '取消便签' }}
          </button>
          <button
            v-if="draft.note.lines.length"
            class="primary"
            :disabled="busy || saving"
            @click="save"
          >
            <font-awesome-icon icon="book" /> {{ saving ? '保存中…' : '写入日记' }}
          </button>
        </div>
      </div>
      <div ref="scroller" class="history">
        <div v-if="historyError" class="empty">
          {{ historyError }}<button @click="refresh(true)">重试</button>
        </div>
        <div v-else-if="!turns.length && !busy" class="empty">
          <template v-if="reading">正在翻找聊天记录…</template>
          <template v-else-if="!draft.note">
            <img :src="avatar" alt="" />
            <b>和{{ assistant }}聊聊</b>
            <button
              v-for="text in ['今天过得怎么样？', '陪我聊一会儿吧。']"
              :key="text"
              @click="suggest(text)"
            >
              {{ text }}
            </button>
          </template>
        </div>
        <ChatTurnItem
          v-for="(turn, index) in turns"
          :key="index"
          :turn="turn"
          :avatar-url="avatar"
          :assistant-name="assistant"
          :avatar-size="34"
          :show-timestamp="true"
        />
        <div v-if="busy" class="pending" role="status">
          <font-awesome-icon icon="circle-notch" spin /> 正在回复…
        </div>
      </div>
      <div v-if="notice" class="notice" role="alert">
        <span>{{ notice.message }}</span>
        <button v-if="notice.section" @click="emit('settings', notice.section)">前往设置</button>
        <button aria-label="关闭提示" @click="notice = undefined">
          <font-awesome-icon icon="xmark" />
        </button>
      </div>
      <div v-if="draft.attachments.length" class="attachments">
        <button
          v-for="(file, i) in draft.attachments"
          :key="file.path"
          :disabled="busy"
          :title="'移除 ' + file.name"
          @click="draft.attachments.splice(i, 1)"
        >
          {{ file.name }} ×
        </button>
      </div>
      <div class="composer">
        <textarea
          ref="input"
          v-model="draft.text"
          :disabled="busy || recording || saving"
          rows="2"
          aria-label="输入消息"
          :placeholder="
            recording
              ? '正在听…'
              : draft.note
                ? '写下想和我分享的事…'
                : '输入消息，Shift + Enter 换行'
          "
          @keydown.enter.exact="enter"
        />
        <div class="actions">
          <button
            title="添加附件"
            aria-label="添加附件"
            :disabled="busy || recording"
            @click="attach"
          >
            <font-awesome-icon icon="paperclip" />
          </button>
          <button
            :title="recording ? '停止录音' : '语音输入'"
            aria-label="语音输入"
            :disabled="busy"
            :class="{ recording }"
            @click="record"
          >
            <font-awesome-icon :icon="recording ? 'stop' : 'microphone'" />
          </button>
          <button v-if="busy" class="primary" @click="chat.interruptCurrentPlayback()">
            <font-awesome-icon icon="stop" /> 停止
          </button>
          <button v-else class="primary" :disabled="!canSend" @click="send">
            <font-awesome-icon icon="paper-plane" /> 发送
          </button>
        </div>
      </div>
    </section>
  </Transition>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { ChatManager, type ChatMessage } from '../../chat/ChatManager'
import { groupChatTurns } from '../../chat/toolGrouping'
import { VoicePipelineService } from '../../services/VoicePipelineService'
import { useConfigStore } from '../../stores/useConfigStore'
import ChatTurnItem from '../ChatTurnItem.vue'
import { roomDraft } from './roomDraft'

const props = defineProps<{ assistant: string; avatar: string; visible: boolean }>()
const emit = defineEmits<{
  close: []
  saved: [day: string, openDiary: boolean]
  settings: [section: 'voice' | 'model']
}>()
const chat = ChatManager.getInstance()
const config = useConfigStore()
const voice = VoicePipelineService.getInstance()
// 父组件按助手名设置 key，旧请求只会回写原助手的草稿。
const draft = roomDraft(props.assistant)
const input = ref<HTMLTextAreaElement>()
const scroller = ref<HTMLElement>()
const messages = ref<ChatMessage[]>([])
const turns = computed(() => groupChatTurns(messages.value))
const busy = ref(false)
const saving = ref(false)
const recording = ref(false)
const reading = ref(false)
const confirmClear = ref(false)
const historyError = ref('')
const notice = ref<{ message: string; section?: 'model' | 'voice' }>()
const canSend = computed(
  () =>
    !busy.value &&
    !saving.value &&
    !recording.value &&
    !!(draft.text.trim() || draft.attachments.length)
)
let request = 0
let disposed = false

function close(): void {
  if (recording.value) voice.cancelTranscription()
  confirmClear.value = false
  emit('close')
}

function bottom(): void {
  if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
}
async function refresh(force = false): Promise<void> {
  if (!props.visible) return
  const id = ++request
  reading.value = true
  try {
    const rows = await chat.getChatHistory()
    if (id !== request) return
    const el = scroller.value
    const follow = force || !el || el.scrollHeight - el.scrollTop - el.clientHeight < 76
    historyError.value = ''
    messages.value = rows
    await nextTick()
    if (follow) bottom()
  } catch {
    if (id === request) historyError.value = '无法读取聊天记录'
  } finally {
    if (id === request) reading.value = false
  }
}

watch(
  () => props.visible,
  async (open) => {
    if (!open) {
      confirmClear.value = false
      return
    }
    await nextTick()
    input.value?.focus()
    void refresh(true)
  },
  { immediate: true }
)

function endNote(): void {
  draft.note = undefined
  notice.value = undefined
}
async function save(): Promise<void> {
  const note = draft.note
  if (!note?.lines.length || saving.value || busy.value) return
  saving.value = true
  try {
    const { created } = await window.moechatRuntime.saveDiaryNote({
      assistant: props.assistant,
      day: note.day,
      content: [note.prompt, ...note.lines].join('\n\n')
    })
    endNote()
    if (!disposed) emit('saved', note.day, created && props.visible)
    if (!created) {
      notice.value = { message: '这天已有一张便签，原文已保留。本次对话仍可在聊天记录中查看。' }
      return
    }
  } catch (error) {
    notice.value = { message: '便签保存失败，可重试。' + (error as Error).message }
  } finally {
    saving.value = false
  }
}
async function clear(): Promise<void> {
  confirmClear.value = false
  try {
    await chat.clearChatHistory()
    await refresh()
  } catch {
    notice.value = { message: '清空失败，请重试。' }
  }
}
function suggest(text: string): void {
  draft.text = text
  input.value?.focus()
}
function enter(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  void send()
}
async function send(): Promise<void> {
  if (!canSend.value) return
  const note = draft.note
  const text = draft.text.trim()
  const files = draft.attachments
  const line = text || '分享了 ' + files.length + ' 个附件'
  const message =
    note && !note.lines.length ? '今晚想回应你的便签「' + note.prompt + '」\n' + line : text
  busy.value = true
  notice.value = undefined
  draft.text = ''
  draft.attachments = []
  void nextTick(bottom)
  try {
    let reply = ''
    const ok = await chat.chat(message, config.config.sleepMode, files, (result) => {
      reply = result.trim()
    })
    if (!ok || !reply) throw new Error('模型没有返回可显示的内容，请检查模型配置。')
    if (note && draft.note === note) note.lines.push('我：' + line, props.assistant + '：' + reply)
  } catch (err) {
    const reason = (err as Error).message
    if (!draft.text) draft.text = text
    draft.attachments = files
    if (!/取消|用户中断/.test(reason))
      notice.value = { message: '发送失败。' + reason, section: 'model' }
  } finally {
    busy.value = false
    if (!disposed) {
      void refresh(true)
      await nextTick()
      input.value?.focus()
    }
  }
}
async function attach(): Promise<void> {
  try {
    const result = await window.api.system.selectFile({
      title: '添加附件',
      filters: [{ name: '所有文件', extensions: ['*'] }]
    })
    if (!result.success) return
    const path = result.filePath
    if (path && !draft.attachments.some((f) => f.path === path)) {
      draft.attachments.push({ name: path.split(/[\\/]/).pop() || path, path })
    }
  } catch {
    notice.value = { message: '附件选择失败，请重试。' }
  }
}
async function record(): Promise<void> {
  if (recording.value) {
    voice.cancelTranscription()
    return
  }
  notice.value = undefined
  recording.value = true
  try {
    const text = await voice.transcribeOnce()
    if (!disposed && text) draft.text += text
  } catch (err) {
    if ((err as Error).name !== 'AbortError')
      notice.value = { message: '语音识别失败。' + (err as Error).message, section: 'voice' }
  } finally {
    recording.value = false
    await nextTick()
    input.value?.focus()
  }
}
const offHistory = window.api.chat.onHistoryChanged(() => void refresh())
const offClear = window.api.chat.onClearHistory(() => {
  draft.note = undefined
  messages.value = []
})
const offEvent = window.api.chat.onEvent((event) => {
  if (event.type === 'chat:result' && event.extras?.voiceError && busy.value) {
    notice.value = {
      message: '语音合成失败，已保留文字。' + event.extras.voiceError,
      section: 'voice'
    }
  }
})
onUnmounted(() => {
  disposed = true
  ++request
  if (recording.value) voice.cancelTranscription()
  offHistory()
  offClear()
  offEvent()
})
</script>

<style scoped>
.chat-drawer {
  position: absolute;
  right: clamp(24px, 3.6vw, 82px);
  top: 6%;
  bottom: 5%;
  width: min(43%, 630px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 12;
  color: #353744;
  background: white;
  border: 1px solid #eeeaf1;
  border-radius: 24px;
  box-shadow:
    0 16px 62px #3d223a38,
    0 3px 8px #38243e21;
  font-size: 14px;
}
.chat-drawer button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  border: 0;
  background: #f4f5f8;
  border-radius: 10px;
  min-width: 32px;
  min-height: 32px;
  padding: 6px 10px;
  font: inherit;
  font-family: 'LoliFont';
  color: #515362;
  cursor: pointer;
  flex-shrink: 0;
}
.chat-drawer button:not(:disabled):hover {
  background: #ffecf2;
  color: #ba375e;
}
.chat-drawer button:disabled {
  opacity: 0.5;
  cursor: default;
}
header,
.actions,
.notice,
.note-actions,
.attachments {
  display: flex;
  align-items: center;
  gap: 8px;
}
header {
  padding: 14px 18px;
  border-bottom: 1px solid #efedf1;
}
header strong {
  font-size: 17px;
  flex: 1;
  margin-left: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
header img,
.empty img {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #ffedf0;
  object-fit: cover;
}
.history {
  flex: 1;
  min-height: 75px;
  overflow: auto;
  padding: 18px 20px;
  overflow-wrap: anywhere;
  overscroll-behavior: contain;
}
.history :deep(.ct-assistant-body) {
  min-width: 0;
}
.history :deep(.ct-name) {
  color: #565568;
}
.history :deep(.ct-avatar) {
  border-width: 0;
  background-color: #fff1f4;
}
.history :deep(.ct-item *) {
  user-select: text;
}
.empty {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #737583;
}
.empty img {
  width: 74px;
  height: 74px;
}
.empty b {
  font-size: 17px;
  color: #393847;
  margin-bottom: 12px;
}
.empty button {
  background: white;
  border: 1px solid #e6e5ed;
  border-radius: 20px;
  padding: 7px 16px;
}
.note-card {
  margin: 14px 16px 0;
  padding: 13px 16px;
  background: #fff7df;
  color: #785129;
  font-size: 13px;
  border-radius: 14px;
}
.note-card time {
  margin-left: 5px;
  font-size: 12px;
}
.note-card p {
  margin: 5px 0 7px;
  font-size: 16px;
  line-height: 1.5;
  font-weight: 600;
  font-family: 'LoliFont';
  letter-spacing: 0.2px;
}
.note-actions {
  justify-content: end;
}
.note-actions button {
  background: transparent;
  color: #805733;
}
.pending {
  color: #737583;
  font-size: 13px;
}
.composer {
  margin: 8px 16px 16px;
  padding: 11px 12px;
  border-radius: 17px;
  background: #f7f7fa;
  border: 1px solid #eeeef3;
}
.composer:focus-within {
  border-color: var(--theme-color-light);
  background: white;
  box-shadow: 0 0 0 3px #ffedf2;
}
textarea {
  resize: none;
  width: 100%;
  outline: 0;
  border: none;
  font: inherit;
  background: none;
  line-height: 1.5;
  color: inherit;
  user-select: text;
}
.actions {
  margin-top: 4px;
}
button.primary {
  background: var(--theme-color);
  color: white;
  padding: 7px 14px;
  font-weight: 600;
  font-family: 'LoliFont';
}
.actions .primary {
  margin-left: auto;
}
.actions .recording {
  background: #ffe3e5;
  color: #b53d59;
}
.notice {
  padding: 10px 16px;
  background: #fff1f2;
  font-size: 13px;
  color: #97405e;
}
.notice span {
  flex: 1;
  overflow: auto;
  overflow-wrap: anywhere;
  max-height: 65px;
  user-select: text;
}
.notice button {
  font-size: 13px;
  background: white;
}
.attachments {
  padding: 4px 18px;
  overflow: auto;
  flex-shrink: 0;
}
.attachments button {
  font-size: 12px;
}
.drawer-enter-active,
.drawer-leave-active {
  transition:
    opacity 0.2s,
    transform 0.25s;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
@media (max-height: 680px) {
  .chat-drawer {
    top: 40px;
    bottom: 14px;
  }
  header {
    padding: 8px 16px;
  }
  .note-card {
    padding: 8px 14px;
    margin: 8px 12px 0;
  }
  .note-card p {
    font-size: 14px;
    margin: 4px 0;
  }
  .composer {
    margin: 5px 12px 10px;
    padding: 7px 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .drawer-enter-active,
  .drawer-leave-active {
    transition: none;
  }
}
</style>
