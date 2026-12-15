<template>
  <div class="select-field">
    <label v-if="label" class="form-control-label" :for="id">{{ label }}</label>
    <div class="select-wrap">
      <select
        :id="id"
        v-model="model"
        class="form-control"
        :class="{ 'has-error': hasError }"
        :disabled="disabled"
        :aria-invalid="hasError || undefined"
        :aria-describedby="hasError && errorMessage ? id + '-message' : undefined"
      >
        <option v-for="option in options" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </div>
    <p
      v-if="hasError && errorMessage"
      :id="id + '-message'"
      class="field-message field-message--error"
      role="status"
    >
      {{ errorMessage }}
    </p>
  </div>
</template>

<script setup lang="ts">
import '../assets/form-controls.css'

defineProps<{
  id: string
  label?: string
  options: readonly { value: string; label: string }[]
  disabled?: boolean
  hasError?: boolean
  errorMessage?: string
}>()

const model = defineModel<string>({ required: true })
</script>

<style scoped>
.select-field {
  min-width: 0;
}

.select-wrap {
  position: relative;
}

select {
  appearance: none;
  padding-block: 0;
  padding-inline-end: 36px;
}

.select-wrap::after {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-end: 14px;
  width: 10px;
  height: 6px;
  background: var(--ui-muted);
  clip-path: polygon(0 0, 50% 63%, 100% 0, 100% 37%, 50% 100%, 0 37%);
  transform: translateY(-50%);
  transition: transform var(--ui-motion-fast) var(--ui-ease);
  pointer-events: none;
  content: '';
}

.select-wrap:has(select:open)::after {
  transform: translateY(-50%) rotate(180deg);
}

@supports (appearance: base-select) {
  select,
  select::picker(select) {
    appearance: base-select;
  }

  select {
    display: flex;
    align-items: center;
  }

  select::picker-icon {
    display: none;
  }

  select::picker(select) {
    margin-block: 4px;
    padding: 4px;
    border: 1px solid var(--ui-line);
    border-radius: 10px;
    background: #fff;
    color: var(--theme-text-color-dark);
    font-family: 'SanJiFangYuanFont';
    font-size: 14px;
    box-shadow: var(--glass-shadow);
    opacity: 0;
    translate: 0 4px;
    transition:
      opacity var(--ui-motion-enter) var(--ui-ease),
      translate var(--ui-motion-enter) var(--ui-ease),
      display var(--ui-motion-enter) allow-discrete,
      overlay var(--ui-motion-enter) allow-discrete;
  }

  select:open::picker(select) {
    opacity: 1;
    translate: 0;
  }

  @starting-style {
    select:open::picker(select) {
      opacity: 0;
      translate: 0 4px;
    }
  }

  option {
    font-family: 'SanJiFangYuanFont';
    display: flex;
    align-items: center;
    min-block-size: 34px;
    padding: 6px 10px;
    border-radius: 6px;
    transition: background-color var(--ui-motion-fast) var(--ui-ease);
  }

  option + option {
    margin-block-start: 4px;
  }

  option:hover,
  option:focus-visible {
    background-color: var(--ui-accent-tint);
  }

  option:checked {
    background-color: var(--theme-color);
    color: white;
  }
}
</style>
