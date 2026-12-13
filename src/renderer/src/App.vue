<template>
  <div class="app-shell" :style="{ '--theme-color': themeColor }">
    <router-view v-slot="{ Component, route }">
      <Transition name="route-fade" mode="default" appear>
        <div :key="route.path" class="route-screen">
          <component :is="Component" />
        </div>
      </Transition>
    </router-view>
    <Notification />
    <ClickEffectLayer />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useConfigStore } from './stores/useConfigStore'
import Notification from './components/Notification.vue'
import ClickEffectLayer from './components/ClickEffectLayer.vue'
const configStore = useConfigStore()
const themeColor = computed(() => {
  const color = configStore.config.themeColor
  return /^#[0-9a-f]{6}$/i.test(color) ? color : '#fb7299'
})
</script>

<style scoped>
.app-shell {
  --theme-color-light: color-mix(in srgb, var(--theme-color) 65%, white);
  --theme-color-dark: color-mix(in srgb, var(--theme-color) 80%, black);
  --theme-color-shadow: color-mix(in srgb, var(--theme-color) 50%, transparent);

  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

.route-screen {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.route-fade-enter-active,
.route-fade-leave-active {
  transition:
    opacity 0.8s ease,
    transform 0.8s ease;
}

.route-fade-enter-from,
.route-fade-leave-to {
  opacity: 0;
  transform: scale(1.01);
}
</style>
