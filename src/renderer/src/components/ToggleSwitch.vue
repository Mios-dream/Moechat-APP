<template>
  <label class="toggle-switch" :class="{ checked: modelValue, disabled: disabled }">
    <span class="toggle-slider" aria-hidden="true">
      <span class="toggle-thumb"></span>
    </span>
    <input
      :id="id"
      type="checkbox"
      role="switch"
      :aria-describedby="describedBy"
      class="toggle-input"
      :checked="modelValue"
      :disabled="disabled"
      @change="handleChange"
    />
  </label>
</template>

<script setup lang="ts">
interface Props {
  id?: string
  describedBy?: string
  modelValue?: boolean
  disabled?: boolean
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  disabled: false
})

const emit = defineEmits<Emits>()

function handleChange(event: Event): void {
  const input = event.target as HTMLInputElement
  emit('update:modelValue', input.checked)
  input.checked = props.modelValue
}
</script>

<style scoped>
.toggle-switch {
  position: relative;
  display: inline-block;
  flex: 0 0 auto;
  width: 60px;
  height: 30px;
  cursor: pointer;
  border-radius: 15px;
  background-color: var(--ui-line);
  transition:
    background-color var(--ui-motion-fast) var(--ui-ease),
    border-color var(--ui-motion-fast) var(--ui-ease),
    box-shadow var(--ui-motion-fast) var(--ui-ease);
  border: 1px solid var(--ui-line);
}

.toggle-switch.checked {
  background-color: var(--theme-color-light);
  border: 1px solid var(--theme-color);
}

.toggle-switch.disabled {
  border: 1px solid var(--ui-line);
  opacity: 0.6;
  cursor: not-allowed;
}

.toggle-switch:has(.toggle-input:focus-visible) {
  outline: 2px solid var(--theme-color-dark);
  outline-offset: 3px;
}

.toggle-slider {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 15px;
}

.toggle-thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background-color: white;
  transition: transform var(--ui-motion-enter) var(--ui-ease);
  z-index: 1;
}

.toggle-switch.checked .toggle-thumb {
  transform: translateX(30px);
}

.toggle-input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}

.toggle-switch.checked:not(.disabled):hover {
  box-shadow: var(--ui-glow);
}

.toggle-switch:not(.disabled):hover .toggle-thumb {
  transform: scale(1.1);
}

.toggle-switch.checked:not(.disabled):hover .toggle-thumb {
  transform: translateX(30px) scale(1.1);
}

/* 激活效果 */
.toggle-switch:not(.disabled):active .toggle-thumb {
  transform: scale(0.95);
}

.toggle-switch.checked:not(.disabled):active .toggle-thumb {
  transform: translateX(30px) scale(0.95);
}
</style>
