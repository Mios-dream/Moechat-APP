<!-- HomeView.vue -->
<template>
  <!-- 左上角问候语 -->
  <div class="greeting-corner">
    <h1 class="page-title">核心空间</h1>
    <p class="page-title-description">你好，阁下！今天是我与阁下相识的第{{ onboardingDays }}天</p>
  </div>

  <div class="universe">
    <!-- 主视觉区域 -->
    <div class="core-sanctuary">
      <!-- 光环 -->
      <div
        class="halo-ring"
        :class="{
          active: coreStateClass === 'core-evolving',
          dormant: coreStateClass === 'core-dormant'
        }"
      >
        <div class="halo-inner"></div>
        <div class="halo-outer"></div>
      </div>

      <!-- 智慧核心 - 心形/核心形态 -->
      <div class="wisdom-core" :class="coreStateClass" @click="toggleSidePanels">
        <div class="core-aura"></div>
        <div class="core-body">
          <div class="core-heart">
            <svg viewBox="0 0 100 100" class="heart-svg">
              <defs>
                <linearGradient id="heartGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" :stop-color="heartColorPrimary" />
                  <stop offset="100%" :stop-color="heartColorSecondary" />
                </linearGradient>
              </defs>
              <path
                d="M50 85 C50 85, 10 55, 10 35 C10 20, 22 10, 35 10 C42 10, 47 15, 50 22 C53 15, 58 10, 65 10 C78 10, 90 20, 90 35 C90 55, 50 85, 50 85Z"
                fill="url(#heartGrad)"
                class="heart-path"
              />
            </svg>
          </div>
          <div class="core-pulse"></div>
        </div>

        <!-- 可变双翼 - 左 -->
        <div class="wing wing-left" :class="{ spread: shouldWingsSpread }">
          <div class="wing-layer layer-inner">
            <div class="wing-flap">
              <div class="wing-feather f1"></div>
              <div class="wing-feather f2"></div>
              <div class="wing-feather f3"></div>
              <div class="wing-feather f4"></div>
            </div>
          </div>
          <div class="wing-layer layer-mid">
            <div class="wing-flap">
              <div class="wing-feather f1"></div>
              <div class="wing-feather f2"></div>
              <div class="wing-feather f3"></div>
              <div class="wing-feather f4"></div>
            </div>
          </div>
          <div class="wing-layer layer-outer">
            <div class="wing-flap">
              <div class="wing-feather f1"></div>
              <div class="wing-feather f2"></div>
              <div class="wing-feather f3"></div>
              <div class="wing-feather f4"></div>
              <div class="wing-feather f5"></div>
              <div class="wing-feather f6"></div>
              <div class="wing-feather f7"></div>
            </div>
          </div>
        </div>

        <!-- 可变双翼 - 右 -->
        <div class="wing wing-right" :class="{ spread: shouldWingsSpread }">
          <div class="wing-layer layer-inner">
            <div class="wing-flap">
              <div class="wing-feather f1"></div>
              <div class="wing-feather f2"></div>
              <div class="wing-feather f3"></div>
              <div class="wing-feather f4"></div>
            </div>
          </div>
          <div class="wing-layer layer-mid">
            <div class="wing-flap">
              <div class="wing-feather f1"></div>
              <div class="wing-feather f2"></div>
              <div class="wing-feather f3"></div>
              <div class="wing-feather f4"></div>
            </div>
          </div>
          <div class="wing-layer layer-outer">
            <div class="wing-flap">
              <div class="wing-feather f1"></div>
              <div class="wing-feather f2"></div>
              <div class="wing-feather f3"></div>
              <div class="wing-feather f4"></div>
              <div class="wing-feather f5"></div>
              <div class="wing-feather f6"></div>
              <div class="wing-feather f7"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- 核心状态文字 -->
      <div class="core-whisper" :class="{ visible: showSidePanels }">
        <div class="whisper-line name">智慧核心</div>

        <div class="whisper-line status" :class="statusClass">
          {{ statusText }}
        </div>
        <div v-if="kernelState.currentVersion" class="whisper-line version">
          v{{ kernelState.currentVersion }}
        </div>
      </div>
    </div>

    <!-- 左侧面板 - 环境检查 -->
    <Transition name="panel-slide-left">
      <div v-if="showSidePanels" class="side-panel panel-left glass-surface">
        <div class="panel-header">
          <font-awesome-icon icon="fa-solid fa-wind" class="panel-header-icon" />
          <span>世界共鸣</span>
        </div>
        <div class="panel-body">
          <template v-if="envCheckResult">
            <div
              class="panel-overall"
              :class="envCheckResult.allPassed ? 'overall-pass' : 'overall-fail'"
            >
              <font-awesome-icon
                :icon="
                  envCheckResult.allPassed
                    ? 'fa-solid fa-circle-check'
                    : 'fa-solid fa-circle-exclamation'
                "
              />
              <span>{{
                envCheckResult.allPassed
                  ? '和谐共鸣'
                  : `${envCheckResult.items.filter((i) => !i.passed).length} 处错误`
              }}</span>
            </div>
            <div
              v-for="item in envCheckResult.items"
              :key="item.key"
              class="panel-item"
              :class="{ 'item-pass': item.passed, 'item-fail': !item.passed }"
            >
              <font-awesome-icon
                :icon="item.passed ? 'fa-solid fa-check' : 'fa-solid fa-xmark'"
                class="panel-item-icon"
              />
              <div class="panel-item-text">
                <div class="panel-item-name">{{ item.name }}</div>
                <div class="panel-item-msg">{{ item.message }}</div>
              </div>
            </div>
          </template>
          <div v-else class="panel-empty">尚未感知世界</div>
        </div>
      </div>
    </Transition>

    <!-- 右侧面板 - 日志终端 -->
    <Transition name="panel-slide-right">
      <div v-if="showSidePanels" class="side-panel panel-right glass-surface">
        <div class="panel-header">
          <font-awesome-icon icon="fa-solid fa-scroll" class="panel-header-icon" />
          <span>应用日志</span>
          <RoundedButton
            variant="soft"
            size="small"
            icon-only
            class="panel-header-action"
            title="打开日志目录"
            @click="openLogDir"
          >
            <font-awesome-icon icon="fa-solid fa-folder-open" />
          </RoundedButton>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import RoundedButton from '../components/RoundedButton.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useUIStore } from '../stores/useUIStore'
import { NotificationService } from '../services/NotificationService'
import type { KernelUpdateState, EnvironmentCheckResult } from '@shared/types/kernel'
import { backgroundController } from '../services/background/backgroundController'

/** 通知服务实例 */
const notificationService = NotificationService.getInstance()
/** 上一次内核操作状态，用于检测状态变化 */
const lastOperationStatus = ref<string>('idle')

// 是否展示侧面吧
const showSidePanels = ref(false)
// 与用户相识的天数
const onboardingDays = ref(0)

// ─── 运行模式切换 ──────────────────────────────────────
/** 从配置store读取运行模式 */

// 打开日志目录
async function openLogDir(): Promise<void> {
  await window.api.kernel.openLogDir()
}

// UI 状态管理，与背景模糊等交互
const uiStore = useUIStore()

// 切换侧边面板显示状态
function toggleSidePanels(): void {
  showSidePanels.value = !showSidePanels.value
  uiStore.isHomePanelOpen = showSidePanels.value
}

// ─── 内核状态 ──────────────────────────────────────

const kernelState = ref<KernelUpdateState>({
  currentVersion: null,
  operationStatus: 'idle',
  progress: 0,
  statusText: '',
  error: null
})

let unsubKernelState: (() => void) | null = null

const coreStateClass = computed(() => {
  if (kernelState.value.operationStatus === 'error') return 'core-error'
  if (kernelState.value.operationStatus === 'installing') return 'core-evolving'
  return kernelState.value.currentVersion ? 'core-peace' : 'core-dormant'
})

const shouldWingsSpread = computed(
  () => showSidePanels.value && coreStateClass.value === 'core-peace'
)
const statusText = computed(
  () =>
    kernelState.value.statusText ||
    (kernelState.value.currentVersion ? '宁静中' : '正在准备应用资源')
)
const statusClass = computed(() => coreStateClass.value.replace('core-', 'status-'))
const heartColorPrimary = computed(() =>
  coreStateClass.value === 'core-error' ? '#f0a0a8' : 'var(--theme-color)'
)
const heartColorSecondary = computed(() =>
  coreStateClass.value === 'core-error' ? '#fad0d5' : 'var(--theme-color-light)'
)
// ─── 环境检测 ──────────────────────────────────────

const envCheckResult = ref<EnvironmentCheckResult | null>(null)
const isCheckingEnv = ref(false)

async function handleCheckEnv(): Promise<void> {
  isCheckingEnv.value = true
  envCheckResult.value = null
  try {
    const result = await window.api.kernel.checkEnvironment()
    if (result.success && result.data) {
      envCheckResult.value = result.data
    } else {
      console.error('环境检测失败:', result.error)
    }
  } catch (e) {
    console.error('环境检测异常:', (e as Error).message)
  } finally {
    isCheckingEnv.value = false
  }
}

// ─── 生命周期 ──────────────────────────────────────

onMounted(async () => {
  // 显示全局背景中的樱花飘落特效（仅首页可见，离开页面时关闭）
  backgroundController.setSakuraVisible(true)

  try {
    const state = await window.api.kernel.getState()
    kernelState.value = state
  } catch {
    console.warn('无法获取内核状态')
  }

  unsubKernelState = window.api.kernel.onStateUpdate((state) => {
    kernelState.value = state as KernelUpdateState

    // 根据内核状态变化发送通知
    const newStatus = state.operationStatus
    const oldStatus = lastOperationStatus.value

    if (newStatus !== oldStatus) {
      lastOperationStatus.value = newStatus

      // 安装中
      if (newStatus === 'installing' && oldStatus !== 'installing') {
        notificationService.info({
          title: '应用资源',
          message: '正在安装内核...',
          key: 'kernel-update'
        })
      }
      // 更新完成
      else if (newStatus === 'done' && oldStatus !== 'done' && oldStatus !== 'idle') {
        notificationService.success({
          title: '应用资源',
          message: state.statusText || '应用资源完成！',
          key: 'kernel-update'
        })
      }
      // 更新出错
      else if (newStatus === 'error' && oldStatus !== 'error') {
        notificationService.error({
          title: '应用资源',
          message: state.error || state.statusText || '应用资源失败',
          key: 'kernel-update'
        })
      }
    }
  })

  handleCheckEnv()

  // 计算与阁下相识的天数
  try {
    const state = await window.api.onboarding.getState()
    if (state.completed && state.completedAt > 0) {
      const startDate = new Date(state.completedAt)
      const today = new Date()
      // 重置到当天0点计算天数差
      const startDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())
      const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate())
      const diffMs = todayDay.getTime() - startDay.getTime()
      onboardingDays.value = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1)
    }
  } catch {
    // 静默失败，onboardingDays 保持 0
  }
})

onUnmounted(() => {
  // 离开首页，隐藏全局背景中的樱花飘落特效
  backgroundController.setSakuraVisible(false)
  // 清除模糊滤镜
  uiStore.isHomePanelOpen = false
  unsubKernelState?.()
  // 重置状态
  lastOperationStatus.value = 'idle'
})
</script>

<style scoped>
.universe {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

/* ─── 左上角问候语 ──────────────────────────────────── */

.greeting-corner {
  position: absolute;
  top: 25px;
  left: 55px;
  display: flex;
  flex-direction: column;
  z-index: 2;
}

.star {
  position: absolute;
  background: var(--theme-color);
  border-radius: 50%;
  opacity: 0;
  animation: starTwinkle ease-in-out infinite;
  box-shadow: 0 0 6px color-mix(in srgb, var(--theme-color) 60%, transparent);
}

@keyframes starTwinkle {
  0%,
  100% {
    opacity: 0;
    transform: scale(0.5);
  }
  50% {
    opacity: 0.8;
    transform: scale(1);
  }
}

/* ─── 核心圣域 ──────────────────────────────────── */

.core-sanctuary {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 40px 20px;
}

/* ─── 光环 ──────────────────────────────────────── */

.halo-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 320px;
  height: 320px;
  pointer-events: none;
  opacity: 0.3;
  transition: opacity 1s ease;
}

.halo-ring.active {
  opacity: 0.8;
}

.halo-ring.dormant {
  opacity: 0.15;
}

.halo-ring.dormant .halo-inner,
.halo-ring.dormant .halo-outer {
  animation: none;
}

.halo-inner {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--theme-color) 20%, transparent);
  animation: haloRotate 20s linear infinite;
}

.halo-outer {
  position: absolute;
  inset: -20px;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--theme-color) 15%, transparent);
  animation: haloRotate 30s linear infinite reverse;
}

@keyframes haloRotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* ─── 智慧核心 ──────────────────────────────────── */

.wisdom-core {
  position: relative;
  width: 160px;
  height: 160px;
  cursor: pointer;
  transition: transform 0.6s cubic-bezier(0.23, 1, 0.32, 1);
}

.wisdom-core:hover {
  transform: scale(1.05);
}

.core-aura {
  position: absolute;
  inset: -40px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--theme-color) 12%, transparent) 0%,
    transparent 70%
  );
  animation: auraPulse 3s ease-in-out infinite;
  pointer-events: none;
}

@keyframes auraPulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.2);
    opacity: 1;
  }
}

.core-body {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.core-heart {
  width: 100px;
  height: 100px;
  filter: drop-shadow(0 0 20px color-mix(in srgb, var(--theme-color) 35%, transparent));
  transition: filter 0.5s ease;
}

.heart-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.heart-path {
  transform-origin: center;
  transition: all 0.5s ease;
  animation: heartBeat 2s ease-in-out infinite;
}

@keyframes heartBeat {
  0%,
  100% {
    transform: scale(1);
  }
  14% {
    transform: scale(1.08);
  }
  28% {
    transform: scale(1);
  }
  42% {
    transform: scale(1.05);
  }
  70% {
    transform: scale(1);
  }
}

.core-pulse {
  position: absolute;
  inset: -20px;
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--theme-color) 25%, transparent);
  animation: pulseRing 2s ease-out infinite;
  pointer-events: none;
}

@keyframes pulseRing {
  0% {
    transform: scale(0.8);
    opacity: 1;
  }
  100% {
    transform: scale(1.5);
    opacity: 0;
  }
}

/* 核心状态变体 */

.core-peace .core-aura {
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--theme-color) 12%, transparent) 0%,
    transparent 70%
  );
}

.core-peace .core-heart {
  filter: drop-shadow(0 0 20px color-mix(in srgb, var(--theme-color) 30%, transparent));
}

.core-evolving .core-aura {
  background: radial-gradient(circle, rgba(200, 160, 224, 0.2) 0%, transparent 70%);
  animation: auraPulse 1s ease-in-out infinite;
}

.core-evolving .core-heart {
  filter: drop-shadow(0 0 40px rgba(200, 160, 224, 0.6));
}

.core-evolving .heart-path {
  animation: heartBeat 0.8s ease-in-out infinite;
}

.core-error .core-aura {
  background: radial-gradient(circle, rgba(240, 160, 168, 0.2) 0%, transparent 70%);
  animation: auraPulse 0.8s ease-in-out infinite;
}

.core-error .core-heart {
  filter: drop-shadow(0 0 30px rgba(240, 160, 168, 0.6));
}

.core-error .heart-path {
  animation: heartBeat 0.6s ease-in-out infinite;
}

.core-dormant .core-aura {
  background: radial-gradient(circle, rgba(200, 189, 216, 0.12) 0%, transparent 70%);
  animation: none;
}
.core-dormant .core-heart {
  filter: drop-shadow(0 0 15px rgba(200, 189, 216, 0.35));
}
.core-dormant .heart-path {
  animation: none;
}
.core-dormant .core-pulse {
  animation: none;
  opacity: 0;
}

/* ─── 可变双翼 (翅膀羽翼形态) ──────────────────────────────────── */

.wing {
  position: absolute;
  top: 50%;
  width: 220px;
  height: 190px;
  pointer-events: none;
  transition:
    opacity 0.9s ease,
    transform 1.2s cubic-bezier(0.25, 1, 0.4, 1);
  z-index: -1;
}

.wing-left {
  right: 78%;
  transform-origin: right center;
  transform: translateY(-50%) scale(0.1) rotate(-38deg);
  opacity: 0;
}

.wing-right {
  left: 78%;
  transform-origin: left center;
  transform: translateY(-50%) scale(0.1) rotate(38deg);
  opacity: 0;
}

.wing.spread {
  opacity: 0.95;
}

.wing-left.spread {
  transform: translateY(-50%) scale(1) rotate(-6deg);
}

.wing-right.spread {
  transform: translateY(-50%) scale(1) rotate(6deg);
}

.wing-layer {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-origin: center;
}

.wing-flap {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: center;
  animation: wingFlap 4.8s ease-in-out infinite;
}

.wing-left .wing-flap {
  transform-origin: right 55%;
}

.wing-right .wing-flap {
  transform-origin: left 55%;
}

.layer-inner {
  transform: translateY(-6px) scale(0.74);

  opacity: 1;
  filter: blur(0.2px);
  z-index: 3;
}

.layer-mid {
  transform: translateY(6px) scale(0.88);
  opacity: 0.92;
  z-index: 2;
}

.layer-outer {
  transform: translateY(16px) scale(1);
  opacity: 0.85;
  z-index: 1;
}

.layer-inner .wing-flap {
  animation-delay: -0.6s;
}

.layer-mid .wing-flap {
  animation-delay: -0.3s;
}

.layer-outer .wing-flap {
  animation-delay: 0s;
}

.wing-feather {
  position: absolute;
  height: 32px;
  border-radius: 999px;
  -webkit-mask-image: radial-gradient(closest-side, rgba(0, 0, 0, 1) 92%, rgba(0, 0, 0, 0) 100%);
  mask-image: radial-gradient(closest-side, rgba(0, 0, 0, 1) 92%, rgba(0, 0, 0, 0) 100%);
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.97) 0%,
    rgba(255, 240, 245, 0.88) 30%,
    color-mix(in srgb, var(--theme-color) 48%, transparent) 55%,
    rgba(200, 155, 225, 0.35) 80%,
    rgba(255, 245, 250, 0.82) 100%
  );
  box-shadow:
    0 6px 18px color-mix(in srgb, var(--theme-color) 12%, transparent),
    0 2px 6px rgba(200, 155, 225, 0.08),
    inset 0 2px 8px rgba(255, 255, 255, 0.75);
  transition:
    transform 0.8s cubic-bezier(0.25, 1, 0.4, 1),
    box-shadow 0.8s cubic-bezier(0.25, 1, 0.4, 1),
    filter 0.8s cubic-bezier(0.25, 1, 0.4, 1);
}

/* ─── 羽轴 (Rachis) ──────────────────────────────── */
/* 中央纵向亮线，模拟真实羽毛的羽轴 */
.wing-feather::before {
  content: '';
  position: absolute;
  top: 50%;
  height: 1.5px;
  transform: translateY(-50%);
  z-index: 3;
  pointer-events: none;
  border-radius: 1px;
  opacity: 0.65;
}

/* ─── 羽枝纹理 (Barbs) ────────────────────────────── */
/* 斜向细纹模拟羽枝从羽轴向两侧辐射 */
.wing-feather::after {
  content: '';
  position: absolute;
  inset: 3px 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.22;
  -webkit-mask-image: linear-gradient(
    to right,
    transparent 0%,
    rgba(0, 0, 0, 0.5) 12%,
    rgba(0, 0, 0, 0.75) 35%,
    rgba(0, 0, 0, 0.4) 70%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to right,
    transparent 0%,
    rgba(0, 0, 0, 0.5) 12%,
    rgba(0, 0, 0, 0.75) 35%,
    rgba(0, 0, 0, 0.4) 70%,
    transparent 100%
  );
}

.wing-left .wing-feather {
  /* 左翼羽毛轮廓: 基部在右(100%)，尖端在左(0%) */
  /* 上缘窄(leading edge)，下缘宽(trailing edge)，模拟真实飞羽的不对称 */
  clip-path: polygon(
    100% 38%,
    100% 62%,
    92% 70%,
    80% 78%,
    66% 86%,
    50% 92%,
    34% 90%,
    20% 82%,
    10% 70%,
    6% 58%,
    8% 46%,
    14% 34%,
    26% 24%,
    44% 16%,
    62% 12%,
    78% 16%,
    90% 26%
  );
  transform-origin: right center;
  right: 0;
}

.wing-right .wing-feather {
  /* 右翼羽毛轮廓: 基部在左(0%)，尖端在右(100%) —— 左翼的水平镜像 */
  clip-path: polygon(
    0% 38%,
    0% 62%,
    8% 70%,
    20% 78%,
    34% 86%,
    50% 92%,
    66% 90%,
    80% 82%,
    90% 70%,
    94% 58%,
    92% 46%,
    86% 34%,
    74% 24%,
    56% 16%,
    38% 12%,
    22% 16%,
    10% 26%
  );
  transform-origin: left center;
  left: 0;
}

/* ─── 左翼羽轴方向: 从基部(右)延伸到尖部(左) ─────── */
.wing-left .wing-feather::before {
  left: 0;
  right: 3px;
  background: linear-gradient(
    to right,
    rgba(255, 255, 255, 0.08) 0%,
    rgba(255, 255, 255, 0.75) 22%,
    rgba(255, 255, 255, 0.95) 50%,
    rgba(255, 255, 255, 0.5) 82%,
    rgba(255, 255, 255, 0.12) 100%
  );
}

/* ─── 右翼羽轴方向: 从基部(左)延伸到尖部(右) ─────── */
.wing-right .wing-feather::before {
  left: 3px;
  right: 0;
  background: linear-gradient(
    to left,
    rgba(255, 255, 255, 0.08) 0%,
    rgba(255, 255, 255, 0.75) 22%,
    rgba(255, 255, 255, 0.95) 50%,
    rgba(255, 255, 255, 0.5) 82%,
    rgba(255, 255, 255, 0.12) 100%
  );
}

/* ─── 左翼羽枝: 斜纹向尖端汇聚 ────────────────────── */
.wing-left .wing-feather::after {
  background: repeating-linear-gradient(
    72deg,
    transparent,
    transparent 2px,
    rgba(255, 255, 255, 0.45) 2px,
    rgba(255, 255, 255, 0.45) 2.5px
  );
}

/* ─── 右翼羽枝: 镜像斜纹 ──────────────────────────── */
.wing-right .wing-feather::after {
  background: repeating-linear-gradient(
    -72deg,
    transparent,
    transparent 2px,
    rgba(255, 255, 255, 0.45) 2px,
    rgba(255, 255, 255, 0.45) 2.5px
  );
}

/* 3层羽毛排布：从内到外递进，羽毛朝外、长度自上而下递减 */
.wing-left .layer-inner .f1 {
  width: 95px;
  top: 40px;
  right: -10px;
  transform: rotate(20deg);
  z-index: 4;
}
.wing-left .layer-inner .f2 {
  width: 86px;
  top: 80px;
  right: 10px;
  transform: rotate(10deg);
  z-index: 3;
}
.wing-left .layer-inner .f3 {
  width: 76px;
  top: 110px;
  right: 0px;
  transform: rotate(0deg);
  z-index: 2;
}
.wing-left .layer-inner .f4 {
  width: 64px;
  top: 150px;
  right: -20px;
  transform: rotate(-10deg);
  z-index: 1;
}

.wing-left .layer-mid .f1 {
  width: 138px;
  top: 20px;
  right: 20px;
  transform: rotate(20deg);
  z-index: 4;
}
.wing-left .layer-mid .f2 {
  width: 124px;
  top: 50px;
  right: 14px;
  transform: rotate(10deg);
  z-index: 3;
}
.wing-left .layer-mid .f3 {
  width: 108px;
  top: 80px;
  right: 20px;
  transform: rotate(0deg);
  z-index: 2;
}
.wing-left .layer-mid .f4 {
  width: 92px;
  top: 110px;
  right: 14px;
  transform: rotate(-10deg);
  z-index: 1;
}

.wing-left .layer-outer .f1 {
  width: 188px;
  top: 20px;
  right: 20px;
  transform: rotate(22deg);
  z-index: 4;
}
.wing-left .layer-outer .f2 {
  width: 172px;
  top: 30px;
  right: 14px;
  transform: rotate(10deg);
  z-index: 3;
}
.wing-left .layer-outer .f3 {
  width: 154px;
  top: 68px;
  right: 10px;
  transform: rotate(0deg);
  z-index: 2;
}
.wing-left .layer-outer .f4 {
  width: 134px;
  top: 104px;
  right: 14px;
  transform: rotate(-15deg);
  z-index: 1;
}

.wing-left .layer-outer .f5 {
  width: 120px;
  top: 10px;
  left: 14px;
  transform: rotate(10deg);
  z-index: 1;
}
.wing-left .layer-outer .f6 {
  width: 134px;
  top: 50px;
  left: 14px;
  transform: rotate(5deg);
  z-index: 1;
}
.wing-left .layer-outer .f7 {
  width: 134px;
  top: 85px;
  left: 30px;
  transform: rotate(-10deg);
  z-index: 1;
}

.wing-right .layer-inner .f1 {
  width: 95px;
  top: 40px;
  left: -10px;
  transform: rotate(-20deg);
  z-index: 4;
}
.wing-right .layer-inner .f2 {
  width: 86px;
  top: 80px;
  left: 10px;
  transform: rotate(-10deg);
  z-index: 3;
}
.wing-right .layer-inner .f3 {
  width: 76px;
  top: 110px;
  left: 0px;
  transform: rotate(0deg);
  z-index: 2;
}
.wing-right .layer-inner .f4 {
  width: 64px;
  top: 150px;
  left: -20px;
  transform: rotate(10deg);
  z-index: 1;
}

.wing-right .layer-mid .f1 {
  width: 138px;
  top: 20px;
  left: 20px;
  transform: rotate(-20deg);
  z-index: 4;
}
.wing-right .layer-mid .f2 {
  width: 124px;
  top: 50px;
  left: 14px;
  transform: rotate(-10deg);
  z-index: 3;
}
.wing-right .layer-mid .f3 {
  width: 108px;
  top: 80px;
  left: 20px;
  transform: rotate(0deg);
  z-index: 2;
}
.wing-right .layer-mid .f4 {
  width: 92px;
  top: 110px;
  left: 14px;
  transform: rotate(10deg);
  z-index: 1;
}

.wing-right .layer-outer .f1 {
  width: 188px;
  top: 20px;
  left: 20px;
  transform: rotate(-22deg);
  z-index: 4;
}
.wing-right .layer-outer .f2 {
  width: 172px;
  top: 30px;
  left: 14px;
  transform: rotate(-10deg);
  z-index: 3;
}
.wing-right .layer-outer .f3 {
  width: 154px;
  top: 68px;
  left: 10px;
  transform: rotate(0deg);
  z-index: 2;
}
.wing-right .layer-outer .f4 {
  width: 134px;
  top: 104px;
  left: 14px;
  transform: rotate(15deg);
  z-index: 1;
}

.wing-right .layer-outer .f5 {
  width: 120px;
  top: 20px;
  left: 80px;
  transform: rotate(-10deg);
  z-index: 1;
}
.wing-right .layer-outer .f6 {
  width: 134px;
  top: 50px;
  left: 50px;
  transform: rotate(-5deg);
  z-index: 1;
}
.wing-right .layer-outer .f7 {
  width: 134px;
  top: 85px;
  left: 30px;
  transform: rotate(10deg);
  z-index: 1;
}

.wing.spread .wing-feather {
  /* 展开态增强光效: 多层霓虹 glow + 虹彩色调 */
  box-shadow:
    0 12px 36px color-mix(in srgb, var(--theme-color) 45%, transparent),
    0 4px 16px rgba(200, 155, 225, 0.3),
    0 0 60px color-mix(in srgb, var(--theme-color) 15%, transparent),
    inset 0 3px 12px rgba(255, 255, 255, 0.95);
}

@keyframes wingFlap {
  0%,
  100% {
    transform: rotate(0deg) translateY(0);
  }
  35% {
    transform: rotate(2deg) translateY(-2px);
  }
  65% {
    transform: rotate(-1.5deg) translateY(1px);
  }
}

/* 左翼虹彩渐变: 基底已设，此处微调方向与饱和度 */
.wing-left .wing-feather {
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.97) 0%,
    rgba(255, 238, 245, 0.85) 35%,
    color-mix(in srgb, var(--theme-color) 50%, transparent) 60%,
    rgba(200, 155, 225, 0.38) 85%,
    rgba(255, 245, 250, 0.8) 100%
  );
}

/* 右翼虹彩渐变: 方向镜像，保持左右视觉一致 */
.wing-right .wing-feather {
  background: linear-gradient(
    225deg,
    rgba(255, 255, 255, 0.97) 0%,
    rgba(255, 238, 245, 0.85) 35%,
    color-mix(in srgb, var(--theme-color) 50%, transparent) 60%,
    rgba(200, 155, 225, 0.38) 85%,
    rgba(255, 245, 250, 0.8) 100%
  );
}

/* ─── 核心低语 ──────────────────────────────────── */

.core-whisper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  opacity: 0;
  transform: translateY(10px);
  transition: all 0.6s ease;
}

.core-whisper.visible {
  opacity: 1;
  transform: translateY(0);
}

.whisper-line {
  text-align: center;
  transition: all 0.3s ease;
}

.whisper-line.name {
  font-size: 20px;
  font-weight: 300;
  color: #5a5a5ab0;
  letter-spacing: 0.15em;
  text-shadow: 0 0 20px color-mix(in srgb, var(--theme-color) 30%, transparent);
  font-family: 'KaTongFont';
}

.whisper-line.version {
  font-size: 14px;
  color: #999;
  font-weight: 300;
  letter-spacing: 0.1em;
}

.whisper-line.status {
  font-size: 12px;
  font-weight: 500;
  padding: 4px 16px;
  border-radius: 20px;
  letter-spacing: 0.08em;
}

.status-peace {
  color: var(--ui-accent-text);
  background: color-mix(in srgb, var(--theme-color) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--theme-color) 15%, transparent);
}

.status-evolving {
  color: #c8a0e0;
  background: rgba(200, 160, 224, 0.1);
  border: 1px solid rgba(200, 160, 224, 0.25);
  animation: statusGlow 1s ease-in-out infinite;
}

.status-error {
  color: rgba(240, 160, 168, 0.9);
  background: rgba(240, 160, 168, 0.1);
  border: 1px solid rgba(240, 160, 168, 0.2);
  animation: statusGlow 0.8s ease-in-out infinite;
}

.status-dormant {
  color: rgba(200, 189, 216, 0.9);
  background: rgba(200, 189, 216, 0.08);
  border: 1px solid rgba(200, 189, 216, 0.12);
}

@keyframes statusGlow {
  0%,
  100% {
    box-shadow: 0 0 10px currentColor;
  }
  50% {
    box-shadow: 0 0 20px currentColor;
  }
}

.whisper-line.hint {
  font-size: 11px;
  color: var(--ui-accent-text);
  font-style: italic;
  animation: hintFloat 3s ease-in-out infinite;
}

@keyframes hintFloat {
  0%,
  100% {
    transform: translateY(0);
    opacity: 0.6;
  }
  50% {
    transform: translateY(-3px);
    opacity: 1;
  }
}

/* 唤醒按钮 */

/* ─── 侧边毛玻璃面板 ───────────────────────────────── */

.side-panel {
  position: absolute;
  width: 27%;
  height: 60%;
  z-index: 25;
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  overflow: hidden;
}

.panel-left {
  left: 20px;
}

.panel-right {
  right: 20px;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 20px 20px 14px;
  border-bottom: 1px solid color-mix(in srgb, var(--theme-color) 8%, transparent);
  font-size: 14px;
  font-weight: 500;
  color: #4f4f4f;
  letter-spacing: 0.05em;
  flex-shrink: 0;
}

.panel-header-icon {
  color: var(--ui-accent-text);
  font-size: 13px;
}

.panel-header-action {
  margin-left: auto;
}

.panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-body::-webkit-scrollbar {
  width: 4px;
}

.panel-body::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--theme-color) 15%, transparent);
  border-radius: 2px;
}

.panel-body::-webkit-scrollbar-track {
  background: transparent;
}

/* 环境总览 */
.panel-overall {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 2px;
}

.overall-pass {
  color: color-mix(in srgb, var(--ui-accent-text) 90%, transparent);
  background: color-mix(in srgb, var(--theme-color) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--theme-color) 12%, transparent);
}

.overall-fail {
  color: rgba(239, 68, 68, 0.9);
  background: rgba(239, 68, 68, 0.04);
  border: 1px solid rgba(239, 68, 68, 0.12);
}

/* 环境单项 */
.panel-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.5);
  border: 1px solid color-mix(in srgb, var(--theme-color) 6%, transparent);
  transition: all 0.2s ease;
}

.panel-item:hover {
  background: rgba(255, 255, 255, 0.8);
  border-color: color-mix(in srgb, var(--theme-color) 12%, transparent);
}

.panel-item-icon {
  margin-top: 2px;
  font-size: 12px;
  flex-shrink: 0;
}

.item-pass .panel-item-icon {
  color: color-mix(in srgb, var(--ui-accent-text) 80%, transparent);
}

.item-fail .panel-item-icon {
  color: rgba(239, 68, 68, 0.8);
}

.panel-item-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.panel-item-name {
  font-size: 13px;
  font-weight: 500;
  color: #555;
}

.panel-item-msg {
  font-size: 11px;
  color: #999;
  word-break: break-all;
}

/* 空状态 */
.panel-empty {
  text-align: center;
  color: #bbb;
  font-size: 12px;
  padding: 40px 0;
  letter-spacing: 0.05em;
}

/* 侧边面板滑入/滑出动画 */
.panel-slide-left-enter-active,
.panel-slide-left-leave-active {
  transition: transform 0.5s cubic-bezier(0.23, 1, 0.32, 1);
}

.panel-slide-left-enter-from,
.panel-slide-left-leave-to {
  transform: translateX(calc(-100% - 20px));
}

.panel-slide-right-enter-active,
.panel-slide-right-leave-active {
  transition: transform 0.5s cubic-bezier(0.23, 1, 0.32, 1);
}

.panel-slide-right-enter-from,
.panel-slide-right-leave-to {
  transform: translateX(calc(100% + 20px));
}
</style>
