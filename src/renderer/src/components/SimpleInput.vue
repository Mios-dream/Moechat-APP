<template>
  <div class="input-field">
    <label v-if="label" :for="id" class="form-control-label">
      {{ label }}
    </label>
    <div class="input-wrapper">
      <input
        :id="id"
        :type="type"
        :value="localValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :min="min"
        :step="step"
        :aria-invalid="hasError || !!localError ? 'true' : undefined"
        :aria-describedby="messageId"
        class="form-control"
        :class="{
          'has-error': hasError || localError,
          'with-icon': $slots.icon
        }"
        @input="handleInput"
        @compositionend="handleInput"
        @blur="handleBlur"
      />
      <div v-if="$slots.icon" class="input-icon">
        <slot name="icon"></slot>
      </div>
    </div>
    <div
      v-if="(errorMessage && hasError) || localError"
      :id="messageId"
      class="field-message field-message--error"
      role="status"
    >
      {{ errorMessage || localError }}
    </div>
    <div v-else-if="isValidating" :id="messageId" class="field-message" role="status">
      正在校验中...
    </div>
    <div v-else-if="helperText && !hasError" :id="messageId" class="field-message">
      {{ helperText }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import '../assets/form-controls.css'

interface Props {
  modelValue?: string | number
  label?: string
  placeholder?: string
  type?: string
  min?: number
  step?: number | 'any'
  id?: string
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  hasError?: boolean
  errorMessage?: string
  helperText?: string
  updateOnInput?: boolean
  validator?: (value: string) => Promise<boolean> // 添加校验函数
  validationErrorMessage?: string // 自定义校验错误信息
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  label: '',
  placeholder: '',
  type: 'text',
  id: undefined,
  disabled: false,
  readonly: false,
  hasError: false,
  errorMessage: '',
  helperText: '',
  updateOnInput: false,
  validator: undefined,
  validationErrorMessage: '输入值无效'
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number): void
  (e: 'validated', value: boolean): void // 校验结果事件
}>()

const localValue = ref(props.modelValue)
const localError = ref('')
const isValidating = ref(false)
const messageId = computed(() => {
  const hasMessage =
    isValidating.value ||
    localError.value ||
    (props.hasError ? props.errorMessage : props.helperText)
  return props.id && hasMessage ? props.id + '-message' : undefined
})

// 监听外部值变化，同步到本地值
watch(
  () => props.modelValue,
  (newValue) => {
    localValue.value = newValue
  }
)

const handleInput = (event: Event): void => {
  const target = event.target as HTMLInputElement
  localValue.value = target.value
  // 输入时清除本地错误
  localError.value = ''
  if (
    props.updateOnInput &&
    !props.validator &&
    !(event instanceof InputEvent && event.isComposing) &&
    localValue.value !== props.modelValue
  ) {
    emit('update:modelValue', localValue.value)
  }
}

const handleBlur = async (): Promise<void> => {
  // 只有当值发生变化时才触发校验和更新
  if (localValue.value !== props.modelValue) {
    // 如果有校验函数，则进行校验
    if (props.validator) {
      isValidating.value = true
      localError.value = ''
      try {
        const isValid = await props.validator(localValue.value as string)
        if (isValid) {
          emit('update:modelValue', localValue.value)
          emit('validated', true)
        } else {
          localError.value = props.validationErrorMessage
          // 验证失败但依然更新
          emit('update:modelValue', localValue.value)
          emit('validated', false)
        }
      } catch {
        localError.value = '校验失败，请重试'
        emit('validated', false)
      } finally {
        isValidating.value = false
      }
    } else {
      // 没有校验函数则直接更新
      emit('update:modelValue', localValue.value)
      emit('validated', true)
    }
  }
}
</script>

<style scoped>
.input-field {
  display: flex;
  flex-direction: column;
  width: 100%;
  position: relative;
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.input-field:has(input:required:enabled) .form-control-label::after {
  content: ' *';
  color: var(--ui-danger);
}

.form-control:read-only:not(:disabled) {
  background-color: color-mix(in srgb, var(--ui-ink) 3%, white);
}

.input-icon {
  position: absolute;
  left: 20px;
  color: var(--theme-color-dark);
  font-size: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.form-control[type='number'] {
  -moz-appearance: textfield;
}

.form-control[type='number']::-webkit-outer-spin-button,
.form-control[type='number']::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
</style>
