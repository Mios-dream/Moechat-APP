<template>
  <div class="select-field">
    <label class="form-control-label" :for="id">{{ label }}</label>
    <div class="select-wrap">
      <select :id="id" v-model="model" class="form-control" :disabled="disabled">
        <option v-for="option in options" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </div>
  </div>
</template>

<script setup lang="ts">
import '../assets/form-controls.css'

defineProps<{
  id: string
  label: string
  options: readonly { value: string; label: string }[]
  disabled?: boolean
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
  padding-inline-end: 35px;
}

.select-wrap::after {
  position: absolute;
  inset-block-start: calc(50% - 5px);
  inset-inline-end: 16px;
  width: 7px;
  height: 7px;
  border-inline-end: 2px solid var(--theme-text-color-dark);
  border-block-end: 2px solid var(--theme-text-color-dark);
  transform: rotate(45deg);
  pointer-events: none;
  content: '';
}

@supports (appearance: base-select) {
  select,
  select::picker(select) {
    appearance: base-select;
  }

  select {
    padding-inline-end: 12px;
  }

  .select-wrap::after {
    display: none;
  }

  select::picker-icon {
    color: var(--theme-text-color-dark);
  }

  select::picker(select) {
    margin-block: 4px;
    padding: 4px;
    border: 1px solid #ddd7de;
    border-radius: 10px;
    background: #fff;
    color: var(--theme-text-color-dark);
    font-size: 14px;
    box-shadow: 0 5px 18px rgb(50 32 48 / 14%);
  }

  option {
    padding: 7px 10px;
    border-radius: 6px;
  }

  option:hover,
  option:focus-visible,
  option:checked {
    background: color-mix(in srgb, var(--theme-color) 13%, #fff);
  }
}
</style>
