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
  --toggle-width: 44px;
  --toggle-height: 24px;
  --toggle-inset: 3px;
  --toggle-thumb-size: calc(var(--toggle-height) - var(--toggle-inset) * 2);
  --toggle-travel: calc(var(--toggle-width) - var(--toggle-thumb-size) - var(--toggle-inset) * 2);

  position: relative;
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  width: var(--toggle-width);
  height: var(--toggle-height);
  cursor: pointer;
  border: 0;
  border-radius: 999px;
  background-color: color-mix(in srgb, var(--ui-ink) 16%, white);
  box-shadow: inset 0 1px 3px rgb(64 42 61 / 10%);
  transition:
    background-color var(--ui-motion-fast) var(--ui-ease),
    box-shadow var(--ui-motion-fast) var(--ui-ease);
}

.toggle-switch.checked {
  background-color: var(--theme-color);
  box-shadow:
    inset 0 1px 2px color-mix(in srgb, var(--theme-color) 45%, transparent),
    0 3px 9px color-mix(in srgb, var(--theme-color) 24%, transparent);
}

.toggle-switch.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.toggle-switch:has(.toggle-input:focus-visible) {
  outline: 2px solid var(--theme-color-dark);
  outline-offset: 3px;
}

.toggle-slider {
  position: absolute;
  inset: 0;
  border-radius: inherit;
}

.toggle-thumb {
  position: absolute;
  top: var(--toggle-inset);
  left: var(--toggle-inset);
  width: var(--toggle-thumb-size);
  height: var(--toggle-thumb-size);
  border-radius: 50%;
  background-color: white;
  box-shadow:
    0 1px 3px rgb(72 45 64 / 24%),
    0 0 0 0.5px rgb(72 45 64 / 6%);
  translate: 0 0;
  scale: 1;
  transition:
    translate 260ms linear(0, 0.42 14%, 0.9 40%, 1.03 62%, 1),
    scale var(--ui-motion-fast) var(--ui-ease);
  z-index: 1;
}

.toggle-switch.checked .toggle-thumb {
  translate: var(--toggle-travel) 0;
}

.toggle-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
}

.toggle-switch:not(.disabled):hover {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-color) 13%, transparent);
}

.toggle-switch.checked:not(.disabled):hover {
  box-shadow:
    0 0 0 3px color-mix(in srgb, var(--theme-color) 16%, transparent),
    0 3px 9px color-mix(in srgb, var(--theme-color) 24%, transparent);
}

.toggle-switch:not(.disabled):hover .toggle-thumb {
  scale: 1.06;
}

.toggle-switch:not(.disabled):active .toggle-thumb {
  scale: 0.94;
}

.toggle-switch:not(.disabled):active {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-color) 10%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .toggle-switch,
  .toggle-thumb {
    transition: none;
  }
}
</style>
