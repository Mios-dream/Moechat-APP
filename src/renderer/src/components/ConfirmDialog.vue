<template>
  <BlurModal :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <div class="confirm-dialog">
      <div class="confirm-title">{{ title }}</div>
      <div class="confirm-content">{{ message }}</div>
      <div class="confirm-actions">
        <RoundedButton variant="secondary" @click="handleCancel">取消</RoundedButton>
        <RoundedButton :variant="variant" @click="handleConfirm">确认</RoundedButton>
      </div>
    </div>
  </BlurModal>
</template>

<script setup lang="ts">
import BlurModal from './BlurModal.vue'
import RoundedButton from './RoundedButton.vue'

interface Props {
  modelValue: boolean
  title?: string
  message: string
  variant?: 'primary' | 'danger'
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}

withDefaults(defineProps<Props>(), { variant: 'primary' })
const emit = defineEmits<Emits>()

const handleConfirm = (): void => {
  emit('update:modelValue', false)
  emit('confirm')
}

const handleCancel = (): void => {
  emit('update:modelValue', false)
  emit('cancel')
}
</script>

<style scoped>
.confirm-dialog {
  padding: 40px;
  width: auto;
  max-width: 420px;
}

.confirm-title {
  font-size: 20px;
  font-weight: bold;
  color: var(--ui-accent-text);
  margin-bottom: 15px;
  text-align: center;
  font-family: 'LoliFont';
}

.confirm-content {
  font-size: 16px;
  color: #656565;
  margin-bottom: 25px;
  text-align: center;
  line-height: 1.5;
}

.confirm-actions {
  display: flex;
  justify-content: space-between;
  gap: 15px;
}

.confirm-actions > button {
  flex: 1;
}
</style>
