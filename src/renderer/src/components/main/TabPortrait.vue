<template>
  <canvas ref="portrait" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import source from '../../assets/images/assistant_avatar_medium.png'

const portrait = ref<HTMLCanvasElement>()
const image = new Image()
let observer: ResizeObserver | undefined

onMounted(async () => {
  image.src = source
  await image.decode()
  const canvas = portrait.value
  if (!canvas) return
  // 直接按物理像素缩图，避免窗口跨屏时继续使用旧的栅格。
  observer = new ResizeObserver(([entry]) => {
    const size = entry.devicePixelContentBoxSize?.[0]
    const width = size?.inlineSize ?? Math.round(entry.contentRect.width * devicePixelRatio)
    const height = size?.blockSize ?? Math.round(entry.contentRect.height * devicePixelRatio)
    if (!width || !height) return
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    // 原版背景宽 120px，取顶端居中的正方形，再由圆形按钮裁切两侧。
    ctx.drawImage(image, 0, 0, image.width, image.width, (width - height) / 2, 0, height, height)
  })
  observer.observe(canvas, { box: 'device-pixel-content-box' })
})
onUnmounted(() => observer?.disconnect())
</script>

<style scoped>
canvas {
  position: absolute;
  bottom: 0;
  width: 100%;
  height: 136%;
  border-radius: 0 0 50% 50% / 0 0 36.76% 36.76%;
  pointer-events: none;
}
</style>
