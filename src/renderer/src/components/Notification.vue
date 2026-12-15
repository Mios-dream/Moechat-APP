<template>
  <teleport to="body">
    <div class="notification-container" aria-live="polite">
      <transition-group name="notification" tag="div" class="notification-list">
        <div
          v-for="notification in notifications"
          :key="notification.id"
          class="notification"
          :class="`notification-${notification.type}`"
        >
          <div class="notification-icon-container">
            <div class="notification-icon">
              <font-awesome-icon :icon="getIconForType(notification.type)" />
            </div>
          </div>
          <div class="notification-content">
            <div class="notification-title">{{ notification.title }}</div>
            <div class="notification-message">{{ notification?.message }}</div>
          </div>
          <button
            type="button"
            class="notification-close"
            aria-label="关闭提示"
            @click="removeNotification(notification.id)"
          >
            <font-awesome-icon icon="xmark" />
          </button>
        </div>
      </transition-group>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { NotificationService } from '../services/NotificationService'

// 定义通知类型
interface Notification {
  id: number
  key?: string
  type: 'success' | 'info' | 'warning' | 'error'
  title: string
  message?: string
  duration: number
}

const notifications = ref<Notification[]>([])
const notificationService = NotificationService.getInstance()
let nextId = 1
const notificationTimers = new Map<number, ReturnType<typeof setTimeout>>()

// 获取对应类型的图标
function getIconForType(type: string): string {
  switch (type) {
    case 'success':
      return 'fa-check-circle'
    case 'info':
      return 'fa-info-circle'
    case 'warning':
      return 'fa-exclamation-triangle'
    case 'error':
      return 'fa-exclamation-circle'
    default:
      return 'fa-info-circle'
  }
}

// 添加通知
function addNotification(notification: Omit<Notification, 'id'>): void {
  if (notification.key) {
    const existing = notifications.value.find((item) => item.key === notification.key)
    if (existing) {
      existing.type = notification.type
      existing.title = notification.title
      existing.message = notification.message
      existing.duration = notification.duration
      setupAutoClose(existing.id, notification.duration)
      return
    }
  }

  // 限制最多显示3条通知
  if (notifications.value.length >= 3) {
    // 移除最旧的通知
    removeNotification(notifications.value[0].id)
  }

  const newNotification: Notification = {
    ...notification,
    id: nextId++
  }

  notifications.value.push(newNotification)

  setupAutoClose(newNotification.id, notification.duration)
}

function setupAutoClose(id: number, duration: number): void {
  const existingTimer = notificationTimers.get(id)
  if (existingTimer) {
    clearTimeout(existingTimer)
    notificationTimers.delete(id)
  }

  if (duration <= 0) {
    return
  }

  const timer = setTimeout(() => {
    notificationTimers.delete(id)
    removeNotification(id)
  }, duration)

  notificationTimers.set(id, timer)
}

// 移除通知
function removeNotification(id: number): void {
  const existingTimer = notificationTimers.get(id)
  if (existingTimer) {
    clearTimeout(existingTimer)
    notificationTimers.delete(id)
  }

  const index = notifications.value.findIndex((n) => n.id === id)
  if (index !== -1) {
    notifications.value.splice(index, 1)
  }
}

// 监听通知服务的通知事件
onMounted(() => {
  notificationService.addNotificationListener(addNotification)
})

onUnmounted(() => {
  notificationService.removeNotificationListener(addNotification)
})
</script>

<style scoped>
.notification-container {
  position: fixed;
  top: 72px;
  right: clamp(16px, 3vw, 36px);
  z-index: 9999;
  width: min(360px, calc(100vw - 32px));
  pointer-events: none;
}

.notification-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.notification {
  --toast-accent: var(--theme-color);
  --toast-tint: color-mix(in srgb, var(--theme-color) 13%, white);
  position: relative;
  pointer-events: auto;
  width: 100%;
  background: rgb(255 255 255 / 93%);
  border: 1px solid color-mix(in srgb, var(--toast-accent) 16%, white);
  border-radius: 18px;
  box-shadow:
    0 10px 28px color-mix(in srgb, var(--ui-ink) 12%, transparent),
    inset 0 1px 0 rgb(255 255 255 / 70%);
  backdrop-filter: blur(18px) saturate(125%);
  padding: 13px 12px 13px 14px;
  display: flex;
  align-items: center;
  gap: 11px;
  overflow: hidden;
}

.notification-icon-container {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 12px;
  background-color: var(--toast-tint);
  color: var(--toast-accent);
  display: flex;
  align-items: center;
  justify-content: center;
}

.notification-icon {
  font-size: 16px;
}

.notification-content {
  flex: 1;
  min-width: 0;
}

.notification-title {
  font-weight: bold;
  font-family: 'LoliFont';
  font-size: 15px;
  line-height: 1.3;
  color: color-mix(in srgb, var(--toast-accent) 30%, var(--ui-ink));
  margin-bottom: 3px;
}

.notification-message {
  font-size: 13px;
  color: color-mix(in srgb, var(--ui-ink) 66%, white);
  line-height: 1.55;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  line-clamp: 3;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.notification-close {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  background: transparent;
  border: 0;
  font-size: 12px;
  color: color-mix(in srgb, var(--ui-ink) 46%, white);
  cursor: pointer;
  padding: 0;
  margin-left: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition:
    background-color var(--ui-motion-fast) var(--ui-ease),
    color var(--ui-motion-fast) var(--ui-ease);
}

.notification-close:hover {
  background-color: var(--toast-tint);
  color: var(--toast-accent);
}

/* 通知类型样式 */
.notification-info {
  --toast-accent: var(--theme-color);
  --toast-tint: color-mix(in srgb, var(--theme-color) 13%, white);
}

.notification-success {
  --toast-accent: #66c2a3;
  --toast-tint: #eaf9f3;
}

.notification-warning {
  --toast-accent: #e8b968;
  --toast-tint: #fff6e6;
}

.notification-error {
  --toast-accent: #ef8a9c;
  --toast-tint: #fff1f4;
}

/* 过渡动画 */
.notification-enter-active {
  transition:
    opacity 220ms ease-out,
    transform 250ms cubic-bezier(0.2, 0.65, 0.3, 1);
}

.notification-leave-active {
  transition:
    opacity 200ms ease-in,
    transform 200ms ease-in;
}

.notification-enter-from {
  transform: translateX(18px) scale(0.96);
  opacity: 0;
}

.notification-leave-to {
  transform: translateX(18px) scale(0.96);
  opacity: 0;
}

.notification-move {
  transition: transform 240ms cubic-bezier(0.2, 0.65, 0.3, 1);
}

@media (prefers-reduced-motion: reduce) {
  .notification-enter-active,
  .notification-leave-active,
  .notification-move {
    transition: none;
  }
}
</style>
