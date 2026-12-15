<template>
  <div class="textarea-field">
    <label v-if="label" :for="id" class="form-control-label">{{ label }}</label>
    <textarea :id="id" v-model="model" class="form-control" v-bind="$attrs"></textarea>
  </div>
</template>

<script setup lang="ts">
import '../assets/form-controls.css'

defineOptions({ inheritAttrs: false })
defineProps<{ id?: string; label?: string }>()
const model = defineModel<string | undefined>()
</script>

<style scoped>
.textarea-field {
  min-width: 0;
}

textarea {
  display: block;
  line-height: 1.7;
  resize: vertical;
  user-select: text;
}
</style>
